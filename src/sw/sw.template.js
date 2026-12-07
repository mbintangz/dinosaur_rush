/* Service worker Dinosaur Rush (Sprint 7 T4): main offline.
 * Daftar file disuntik pas build (tools/precache-plugin.ts). /office/ (redirect ke repo virtual-office) nggak pernah disentuh.
 * Navigasi: network dulu (2 dtk) → kalau gagal, index.html dari cache. Aset lain: cache dulu.
 * Versi baru: SW baru nunggu, halaman nampilin toast; tap → pesan 'skipWaiting' → reload. */
const PRECACHE = __PRECACHE__;
const CACHE = 'dr-' + PRECACHE.id;
const NAV_TIMEOUT_MS = 2000;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE.urls.map((u) => new Request(u, { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('dr-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (e) => {
  if (e.data === 'skipWaiting') self.skipWaiting();
});

function inScope(url) {
  const scope = self.registration.scope;
  if (url.origin !== self.location.origin || !url.href.startsWith(scope)) return false;
  const rel = url.pathname.slice(new URL(scope).pathname.length);
  return !(rel === 'office' || rel.startsWith('office/'));
}

async function navigate(req) {
  const cache = await caches.open(CACHE);
  try {
    const res = await Promise.race([fetch(req), new Promise((_, bad) => setTimeout(() => bad(new Error('timeout')), NAV_TIMEOUT_MS))]);
    return res;
  } catch {
    return (await cache.match(req, { ignoreSearch: true, ignoreVary: true })) || (await cache.match('./')) || (await cache.match('./index.html')) || Response.error();
  }
}

async function asset(req) {
  const hit = await caches.match(req, { ignoreSearch: true, ignoreVary: true });
  return hit || fetch(req);
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (!inScope(url)) return;
  e.respondWith(req.mode === 'navigate' ? navigate(req) : asset(req));
});
