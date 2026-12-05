/* Only cache the self-contained game and its installation assets. */
const CACHE = 'brumelande-shell-v1';
const base = new URL('./', self.location.href);
const url = path => new URL(path, base).href;
const game = url('index.html');
const assets = new Set([url('manifest.webmanifest'), url('icons/brumelande-192.png'), url('icons/brumelande-512.png')]);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll([game, ...assets].map(src => new Request(src, {cache:'reload'})));
    // A single, self-contained HTML page has no split-version script dependencies.
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (/^brumelande-shell-v\d+$/.test(key) && key !== CACHE) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

async function navigate(request) {
  let response;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);
  try {
    response = await fetch(request, {signal:controller.signal});
    if (response.status === 200) {
      // Only a valid same-origin HTML response may replace the offline copy.
      if (!response.redirected && (response.headers.get('content-type') || '').toLowerCase().includes('text/html')) {
        try {
          const cache = await caches.open(CACHE);
          await cache.put(game, response.clone());
        } catch { /* Online play must still work when storage is full. */ }
      }
      return response;
    }
  } catch { /* Missing network: use the last valid copy. */ }
  finally {clearTimeout(timeout);}
  return await caches.match(game, {cacheName:CACHE}) || response || Response.error();
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const target = new URL(request.url);
  if (target.origin !== base.origin) return;
  const stable = target.origin + target.pathname;
  if (request.mode === 'navigate' && (stable === base.href || stable === game)) {
    event.respondWith(navigate(request));
  } else if (assets.has(stable)) {
    event.respondWith((async () => await caches.match(stable,{cacheName:CACHE}) || fetch(request))());
  }
});
