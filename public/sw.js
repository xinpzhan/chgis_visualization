const SHELL_VERSION = '__SW_SHELL_VERSION__';
const DATA_VERSION = '__SW_DATA_VERSION__';

const SHELL_CACHE = `chgis-shell-${SHELL_VERSION}`;
const STATIC_CACHE = `chgis-static-${SHELL_VERSION}`;
const TILES_CACHE = `chgis-tiles-${DATA_VERSION}`;
const DATA_CACHE = `chgis-data-${DATA_VERSION}`;
const ARCGIS_CACHE = 'chgis-arcgis-v1';

const EXPECTED_CACHES = new Set([
  SHELL_CACHE,
  STATIC_CACHE,
  TILES_CACHE,
  DATA_CACHE,
  ARCGIS_CACHE,
]);

const ARCGIS_HOSTS = new Set([
  'server.arcgisonline.com',
  'services.arcgisonline.com',
]);

const ARCGIS_MAX_ENTRIES = 400;
const NAV_TIMEOUT_MS = 3000;

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('chgis-') && !EXPECTED_CACHES.has(key))
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

async function trimCache(cacheName, maxEntries) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  const excess = keys.length - maxEntries;
  if (excess <= 0) return;
  for (let i = 0; i < excess; i++) {
    await cache.delete(keys[i]);
  }
}

async function networkFirstNavigation(request) {
  const cache = await caches.open(SHELL_CACHE);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), NAV_TIMEOUT_MS);

  try {
    const response = await fetch(request, { signal: controller.signal });
    clearTimeout(timer);
    if (response && response.ok) {
      await cache.put(request, response.clone());
    }
    return response;
  } catch {
    clearTimeout(timer);
    const cachedExact = await cache.match(request);
    if (cachedExact) return cachedExact;
    const cachedScope = await cache.match(self.registration.scope);
    if (cachedScope) return cachedScope;
    return Response.error();
  }
}

async function cacheFirst(request, cacheName, options) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;

  const response = await fetch(request);
  const requireCors = options?.requireCors === true;
  const maxEntries = options?.maxEntries;

  const cacheable = response && response.ok && (!requireCors || response.type === 'cors');
  if (cacheable) {
    await cache.put(request, response.clone());
    if (typeof maxEntries === 'number') {
      trimCache(cacheName, maxEntries).catch(() => {});
    }
  }
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirstNavigation(request));
    return;
  }

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  if (ARCGIS_HOSTS.has(url.hostname)) {
    event.respondWith(
      cacheFirst(request, ARCGIS_CACHE, {
        requireCors: true,
        maxEntries: ARCGIS_MAX_ENTRIES,
      })
    );
    return;
  }

  if (url.origin !== self.location.origin) return;

  const scopePath = new URL(self.registration.scope).pathname;
  if (!url.pathname.startsWith(scopePath)) return;

  const relPath = url.pathname.slice(scopePath.length);
  if (relPath.startsWith('assets/') || relPath.startsWith('fonts/')) {
    event.respondWith(cacheFirst(request, STATIC_CACHE));
  } else if (relPath.startsWith('tiles/relief/')) {
    event.respondWith(cacheFirst(request, TILES_CACHE));
  } else if (relPath.startsWith('data/') && relPath.endsWith('.json')) {
    event.respondWith(cacheFirst(request, DATA_CACHE));
  }
});
