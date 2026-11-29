const CACHE_PREFIX = 'sagarmitra-shell-';
const CACHE_NAME = CACHE_PREFIX + '__BUILD_VERSION__';
const APP_FILES = __APP_FILES__;

async function audioRange(response, header) {
  const audio = await response.blob();
  const match = /^bytes=(\d*)-(\d*)$/.exec(header);
  if (!match || (!match[1] && !match[2])) {
    return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${audio.size}` } });
  }
  const start = match[1] ? Number(match[1]) : Math.max(0, audio.size - Number(match[2]));
  const end = Math.min(audio.size - 1, match[1] && match[2] ? Number(match[2]) : audio.size - 1);
  if (start >= audio.size || start > end) {
    return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${audio.size}` } });
  }
  return new Response(audio.slice(start, end + 1), {
    status: 206,
    headers: {
      'Accept-Ranges': 'bytes',
      'Content-Type': 'audio/mpeg',
      'Content-Length': String(end - start + 1),
      'Content-Range': `bytes ${start}-${end}/${audio.size}`,
    },
  });
}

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
      const cached = await cache.match(url.pathname, { ignoreVary: true });
      if (!cached) return fetch(request);
      const range = request.headers.get('Range');
      return range && url.pathname.endsWith('.mp3') ? audioRange(cached, range) : cached;
    })());
  }
});
