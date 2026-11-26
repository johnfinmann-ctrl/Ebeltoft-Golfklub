// EGC Service Worker v2.0.0
// Versionsstyret cache – opdateres automatisk ved ny deploy
const CACHE_VERSION = 'egc-v2.0.0';
const STATIC_CACHE = `${CACHE_VERSION}-static`;
const DYNAMIC_CACHE = `${CACHE_VERSION}-dynamic`;

// Filer der caches ved installation (offline shell)
const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/lang/da.json',
  '/lang/en.json',
  '/lang/de.json',
  '/icons/icon-192.png',
  '/icons/icon-512.png'
];

// ── Installation ──────────────────────────────────────────────────────────────
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(STATIC_CACHE)
      .then(cache => cache.addAll(PRECACHE_URLS.map(url => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

// ── Aktivering (ryd gamle caches) ─────────────────────────────────────────────
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key => key !== STATIC_CACHE && key !== DYNAMIC_CACHE)
          .map(key => caches.delete(key))
      )
    ).then(() => {
      self.clients.claim();
      // Notificér alle åbne vinduer om ny version
      self.clients.matchAll({ type: 'window' }).then(clients =>
        clients.forEach(c => c.postMessage({ type: 'SW_UPDATED', version: CACHE_VERSION }))
      );
    })
  );
});

// ── Fetch-strategi ────────────────────────────────────────────────────────────
self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);

  // Ignorer ikke-GET og cross-origin API-kald
  if (request.method !== 'GET') return;
  if (url.hostname !== self.location.hostname &&
      !url.hostname.endsWith('.gstatic.com') &&
      !url.hostname.endsWith('.googleapis.com')) {
    // Gennemsigtigt for vejr-API og Workers – ingen cache
    return;
  }

  // Google Fonts – stale-while-revalidate
  if (url.hostname.includes('fonts.g')) {
    event.respondWith(staleWhileRevalidate(request, DYNAMIC_CACHE));
    return;
  }

  // App-shell (HTML + JS + JSON) – network-first med fallback til cache
  if (url.hostname === self.location.hostname) {
    event.respondWith(networkFirstWithOfflineFallback(request));
    return;
  }
});

// ── Hjælpefunktioner ──────────────────────────────────────────────────────────
async function networkFirstWithOfflineFallback(request) {
  try {
    const response = await fetch(request, { signal: AbortSignal.timeout(5000) });
    if (response.ok) {
      const cache = await caches.open(STATIC_CACHE);
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cached = await caches.match(request);
    if (cached) return cached;
    // Offline fallback til index.html
    return caches.match('/index.html') || caches.match('/');
  }
}

async function staleWhileRevalidate(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  const fetchPromise = fetch(request).then(response => {
    if (response.ok) cache.put(request, response.clone());
    return response;
  }).catch(() => null);
  return cached || fetchPromise;
}

// ── Push-beskeder (fremtidig brug) ───────────────────────────────────────────
self.addEventListener('push', event => {
  if (!event.data) return;
  const data = event.data.json();
  event.waitUntil(
    self.registration.showNotification(data.title || 'Ebeltoft Golf Club', {
      body: data.body || '',
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png'
    })
  );
});
