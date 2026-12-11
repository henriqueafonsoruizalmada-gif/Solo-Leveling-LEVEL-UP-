// Retire the library worker for visitors who installed the previous Logos.
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    const oldCaches = names.filter(name => /^athenaeum-v\d+$/.test(name) ||
      name.startsWith('level-up-static-') || name === 'level-up-card-clips-v1');
    await Promise.all(oldCaches.map(name => caches.delete(name)));
    await self.clients.claim();
    await self.registration.unregister();
  })());
});
