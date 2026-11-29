/* ═══════════════════════════════════════════════
   EGC 2.0.2 — Service Worker
   Cache version: egc-v2.0.2
   ═══════════════════════════════════════════════ */

const CACHE = 'egc-v2.0.2';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './lang/da.json',
  './lang/en.json',
  './lang/de.json',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(ASSETS.map(u => new Request(u, {cache:'reload'}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    ).then(() => {
      self.clients.claim();
      self.clients.matchAll().then(cs =>
        cs.forEach(c => c.postMessage({ type: 'SW_UPDATED', version: '2.0.2' }))
      );
    })
  );
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  // Don't cache external APIs
  if (url.hostname !== location.hostname) return;
  e.respondWith(
    caches.match(e.request).then(cached => {
      const fresh = fetch(e.request).then(resp => {
        if (resp && resp.status === 200 && resp.type !== 'opaque') {
          const clone = resp.clone();
          caches.open(CACHE).then(c => c.put(e.request, clone));
        }
        return resp;
      }).catch(() => cached || new Response('Offline', { status: 503 }));
      return cached || fresh;
    })
  );
});
