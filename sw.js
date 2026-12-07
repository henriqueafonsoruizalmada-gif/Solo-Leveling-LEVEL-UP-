const CACHE = "level-up-static-v41";
const ROOT = new URL("./", self.location.href);
const INDEX = new URL("./index.html", ROOT);
const COMBAT_CLIP_CACHE = "level-up-card-clips-v1";
const CLIP_PATHS = ["cards", "enemies", "idle"].map(group => new URL(`./assets/cinematic/${group}/`, ROOT).pathname);
const isCombatClip = url => url.pathname.endsWith(".mp4") && CLIP_PATHS.some(path => url.pathname.startsWith(path));
const FILES = [
  "./index.html", "./styles.css?v=4.8", "./app.js?v=4.7", "./battle.js?v=4.8",
  ...["troll-slash-30.mp4", "troll-strike-30.mp4"].map(file => `./assets/cinematic/${file}?v=2`),
  ...["ruins", "forest", "village", "valley", "cave", "mountain", "kingdom", "abyss",
      "legacy-wolf", "legacy-sentinel", "legacy-knight", "legacy-guardian"].flatMap(id =>
        ["player", "enemy"].map(side => `./assets/cinematic/duels/${id}-${side}.webp?v=1`)),
  ...["nocthar", "ruins", "forest", "village", "valley", "cave", "mountain", "kingdom", "abyss"].map(id => `./assets/world/${id}.webp`),
  ...["troll-player", "troll-enemy"].map(id => `./assets/cinematic/${id}.webp?v=1`),
  ...["forest", "village", "valley", "cave", "mountain", "kingdom", "abyss",
      "legacy-wolf", "legacy-sentinel", "legacy-knight", "legacy-guardian"].map(id => `./assets/cinematic/encounters/${id}.webp?v=1`),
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
      const destination = await caches.open(COMBAT_CLIP_CACHE);
      for (const request of await source.keys()) {
        if (!isCombatClip(new URL(request.url))) continue;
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
  const combatClip = isCombatClip(url) && !request.headers.has("range");
  event.respondWith(caches.open(combatClip ? COMBAT_CLIP_CACHE : CACHE).then(async cache => {
    // The HTML and its versioned assets are installed together.
    const cached = await cache.match(isAppNavigation ? INDEX : request);
    if (cached) return cached;
    let response;
    try {
      response = await fetch(request);
    } catch (error) {
      // Keep previously downloaded attack clips playable offline until the new editions are fetched.
      if (combatClip && ["?v=2", "?v=3"].includes(url.search)) {
        const previous = new URL(url);
        previous.search = url.search === "?v=3" ? "?v=2" : "?v=1";
        const fallback = await cache.match(previous);
        if (fallback) return fallback;
      }
      throw error;
    }
    if (combatClip && response.status === 200) {
      // Combat clips are cached on first use, keeping the initial install small.
      await cache.put(request, response.clone()).catch(() => {});
    }
    return response;
  }));
});
