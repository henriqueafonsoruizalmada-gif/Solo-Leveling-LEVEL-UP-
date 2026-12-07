const CACHE = "level-up-static-v30";
const ROOT = new URL("./", self.location.href);
const INDEX = new URL("./index.html", ROOT);
const CARD_CACHE = "level-up-card-clips-v1";
const CARD_PATH = new URL("./assets/cinematic/cards/", ROOT).pathname;
const isCardClip = url => url.pathname.startsWith(CARD_PATH) && url.pathname.endsWith(".mp4");
const FILES = [
  "./index.html", "./styles.css?v=3.6", "./app.js?v=3.6", "./battle.js?v=4.1",
  ...["troll-player.webp", "troll-enemy.webp", "troll-slash-30.mp4", "troll-strike-30.mp4"].map(file => `./assets/cinematic/${file}?v=1`),
  ...["nocthar", "ruins", "forest", "village", "valley", "cave", "mountain", "kingdom", "abyss"].map(id => `./assets/world/${id}.webp`),
  "./manifest.webmanifest", "./icon.svg", "./icon-192.png", "./icon-512.png",
  ...["mage", "mage-full", "wolf", "sentinel", "knight", "guardian", "ruins", "sword", "leather",
      "frost", "cloak", "eclipse", "shield", "solar", "heal",
      "runic", "storm", "iceblade", "obsidianblade", "crimson", "royal", "crescent", "abyss",
      "chainmail", "plate", "dragonscale", "icearmor", "hunter", "aurora", "obsidianarmor",
      "lightning", "spectral", "iceprison", "shadowstep", "barrier", "gravity", "meteors"].map(id => `./assets/arena/${id}.webp`)
];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache =>
    cache.addAll(FILES.map(path => new Request(new URL(path, ROOT), { cache: "reload" })))
  ).then(() => self.skipWaiting()));
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    const previous = names.filter(name => name.startsWith("level-up-static-") && name !== CACHE);
    if (previous.includes("level-up-static-v29")) {
      // Existing offline downloads were stored in the preceding static cache.
      const source = await caches.open("level-up-static-v29");
      const destination = await caches.open(CARD_CACHE);
      for (const request of await source.keys()) {
        if (!isCardClip(new URL(request.url))) continue;
        const response = await source.match(request);
        if (response) await destination.put(request, response).catch(() => {});
      }
    }
    await Promise.all(previous.map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== ROOT.origin || !url.pathname.startsWith(ROOT.pathname)) return;

  const isAppNavigation = request.mode === "navigate" &&
    (url.pathname === ROOT.pathname || url.pathname === INDEX.pathname);
  const cardClip = isCardClip(url) && !request.headers.has("range");
  event.respondWith(caches.open(cardClip ? CARD_CACHE : CACHE).then(async cache => {
    // The HTML and its versioned assets are installed together.
    const cached = await cache.match(isAppNavigation ? INDEX : request);
    if (cached) return cached;
    const response = await fetch(request);
    if (cardClip && response.status === 200) {
      // Card clips are cached on first use, keeping the initial install small.
      await cache.put(request, response.clone()).catch(() => {});
    }
    return response;
  }));
});
