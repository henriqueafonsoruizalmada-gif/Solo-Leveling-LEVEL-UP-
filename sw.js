const CACHE = 'athenaeum-v22';
const root = new URL(self.registration.scope);
const files = ['./', './index.html', './book.png', './manifest.json', './art/logos-192.png', './art/logos-512.png', './library.css', './library.js', './catalog/index.json', './catalog/titles.json', './catalog/authors.json',
  './art/capa-logic.webp',
  './art/capa-history.webp'
]
  .map(path => new URL(path, root).href);

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE)
    .then(cache => cache.addAll(files.map(url => new Request(url, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name =>
      name === 'athenaeum-v1' || name === 'athenaeum-v2' || name === 'athenaeum-v3' || name === 'athenaeum-v4' || name === 'athenaeum-v5' || name === 'athenaeum-v6' || name === 'athenaeum-v7' || name === 'athenaeum-v8' || name === 'athenaeum-v9' || name === 'athenaeum-v10' || name === 'athenaeum-v11' || name === 'athenaeum-v12' || name === 'athenaeum-v13' || name === 'athenaeum-v14' || name === 'athenaeum-v15' || name === 'athenaeum-v16' || name === 'athenaeum-v17' || name === 'athenaeum-v18' || name === 'athenaeum-v19' || name === 'athenaeum-v20' || name === 'athenaeum-v21' || name.startsWith('level-up-static-') || name === 'level-up-card-clips-v1'
    ).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  const isAppPage = request.mode === 'navigate' &&
    (url.pathname === root.pathname || url.pathname === new URL('index.html', root).pathname);
  const cacheKey = isAppPage ? files[1] : url.href;
  if (request.method !== 'GET' || url.origin !== root.origin) return;
  if (url.pathname.startsWith(new URL('reader-translation/', root).pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match(request);
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok) {
        try { await cache.put(request, response.clone()); } catch {}
      }
      return response;
    })());
    return;
  }
  if (!files.includes(cacheKey)) return;
  event.respondWith(fetch(request).catch(async () => {
    const cache = await caches.open(CACHE);
    return (await cache.match(cacheKey)) || Response.error();
  }));
});
