// DiveFinder service worker: keeps the app itself, fonts and map tiles you've
// already looked at available without signal. Site and forecast data is saved
// by the app (see src/api.js), so it can say how old the saved copy is.

const APP_CACHE = 'divefinder-app-v1';
const TILE_CACHE = 'divefinder-tiles-v1';
const MAX_TILES = 1500;

const TILE_HOSTS = ['server.arcgisonline.com', 'tile.openstreetmap.org'];
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

// Save the page plus every script and stylesheet it loads.
async function cacheAppShell() {
  const cache = await caches.open(APP_CACHE);
  const res = await fetch('/', { cache: 'no-store' });
  if (!res.ok) return;
  const html = await res.clone().text();
  await cache.put('/', res);
  const assets = [...html.matchAll(/(?:src|href)="(\/[^"]+)"/g)].map((m) => m[1]);
  await Promise.all(
    assets.map((url) => cache.add(url).catch(() => {})),
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(cacheAppShell().catch(() => {}).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith('divefinder-') && k !== APP_CACHE && k !== TILE_CACHE)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

async function trimTiles() {
  const cache = await caches.open(TILE_CACHE);
  const keys = await cache.keys();
  const extra = keys.length - MAX_TILES;
  for (let i = 0; i < extra; i++) await cache.delete(keys[i]);
}

async function cacheFirst(request, cacheName, { trim = false, allowOpaque = false } = {}) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok || (allowOpaque && res.type === 'opaque')) {
    await cache.put(request, res.clone());
    if (trim) trimTiles();
  }
  return res;
}

// Try for the newest version, fall back to the saved one if there's no signal
// or it takes too long (weak signal on a boat). Pages are all saved as '/',
// since the app has a single page.
async function networkFirst(request, cacheKey = request, timeoutMs = 5000) {
  const cache = await caches.open(APP_CACHE);
  const network = fetch(request).then((res) => {
    if (res.ok) cache.put(cacheKey, res.clone());
    return res;
  });
  network.catch(() => {}); // avoid an unhandled error if we already answered from the cache
  const timeout = new Promise((resolve) => setTimeout(resolve, timeoutMs));
  try {
    const first = await Promise.race([network, timeout]);
    if (first) return first;
    const saved = await cache.match(cacheKey);
    return saved || (await network);
  } catch {
    return (await cache.match(cacheKey)) || Response.error();
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  if (url.origin === self.location.origin) {
    if (url.pathname.startsWith('/api/')) return; // handled by the app
    if (request.mode === 'navigate') {
      event.respondWith(networkFirst(request, '/'));
    } else if (url.pathname.startsWith('/assets/')) {
      // Built files have a content hash in their name, so a saved copy is always right.
      event.respondWith(cacheFirst(request, APP_CACHE));
    } else {
      event.respondWith(networkFirst(request));
    }
    return;
  }

  if (FONT_HOSTS.includes(url.hostname)) {
    event.respondWith(cacheFirst(request, APP_CACHE, { allowOpaque: true }));
  } else if (TILE_HOSTS.includes(url.hostname)) {
    event.respondWith(cacheFirst(request, TILE_CACHE, { trim: true }));
  }
});
