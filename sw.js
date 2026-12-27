// Keeps the site working without internet after the first visit.
// Python and the fonts never change, so they come from the cache first; everything else tries the network first.
const CACHE = 'kodpath-1';
const FIXED = /\/(vendor|fonts)\//;

const SHELL = ['./', 'css/style.css', 'icon.svg', 'manifest.webmanifest',
  ...['app', 'editor', 'errors', 'lessons', 'python', 'worker'].map((f) => `js/${f}.js`),
  ...['tiro-bangla-bengali-400', 'tiro-bangla-latin-400', 'hind-siliguri-bengali-400', 'hind-siliguri-latin-400',
    'hind-siliguri-bengali-600', 'hind-siliguri-latin-600', 'jetbrains-mono-latin-400'].map((f) => `fonts/${f}-normal.woff2`)];

self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL))); });
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
  await clients.claim();
})()));

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const saved = await cache.match(e.request, { ignoreSearch: true });
    if (saved && FIXED.test(e.request.url)) return saved;
    try {
      const fresh = await fetch(e.request);
      if (fresh.ok) cache.put(e.request, fresh.clone());
      return fresh;
    } catch (err) {
      if (saved) return saved;
      throw err;
    }
  })());
});
