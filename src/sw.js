const CACHE_PREFIX = 'sagarmitra-shell-';
const CACHE_NAME = CACHE_PREFIX + '__BUILD_VERSION__';
const APP_FILES = __APP_FILES__;

self.addEventListener('install', (event) => {
  const requests = APP_FILES.map((path) => new Request(path, { cache: 'reload' }));
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(requests)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  if (request.mode === 'navigate' && (url.pathname === '/' || url.pathname === '/index.html')) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const response = await fetch(request);
        return response.status < 500 ? response : (await cache.match('/')) ?? response;
      } catch {
        return (await cache.match('/')) ?? Response.error();
      }
    })());
  } else if (APP_FILES.includes(url.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      return (await cache.match(url.pathname, { ignoreVary: true })) ?? fetch(request);
    })());
  }
});
