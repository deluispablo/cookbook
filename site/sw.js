// Offline support: every page, recipe and data file is cached at install and refreshed on each visit.
// Network first, so edits show as soon as there is a connection; the cache answers when there is none.
const CACHE = 'cookbook-v4';
const SHELL = ['./', 'index.html', 'style.css', 'app.js', 'parse.js', 'units.js', 'packs.js', 'nutrition.js', 'week.js',
  'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
  '../recipes/README.md', '../data/ingredients.csv', '../data/purchases.csv', '../data/fx.csv'];

self.addEventListener('install', e => e.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  await cache.addAll(SHELL);
  // every recipe listed in the index, English and Spanish
  const index = await (await fetch('../recipes/README.md')).text();
  const files = [...index.matchAll(/\]\(([^)]+\.md)\)/g)].map(m => '../recipes/' + m[1]);
  await Promise.all([...new Set(files)].map(f => cache.add(f).catch(() => {})));  // one missing file must not block the rest
  await self.skipWaiting();
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const local = new URL(req.url).origin === location.origin;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (!local) {  // icon font from the CDN: cache first, it never changes
      const hit = await cache.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) cache.put(req, res.clone());
      return res;
    }
    try {
      const res = await fetch(req, { cache: 'no-cache' });  // revalidate, so a new version shows on the next load
      if (res.ok) cache.put(req, res.clone());
      return res;
    } catch (err) {
      const hit = await cache.match(req, { ignoreSearch: true });
      if (hit) return hit;
      throw err;
    }
  })());
});
