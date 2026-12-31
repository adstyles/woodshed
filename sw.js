// Offline support. Bump the version when any file changes.
// The tuner is served from the same address, so only ever touch caches that start with "woodshed-".
const CACHE = 'woodshed-v5';
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'dom.js', 'store.js', 'scales.js', 'scalesview.js', 'neck.js', 'quiz.js', 'quizview.js', 'strum.js', 'strumview.js', 'songs.js', 'songsview.js', 'audio.js', 'player.js',
  'manifest.webmanifest', 'fonts/geist.woff2', 'icons/clean-icon-192.png', 'icons/clean-icon-512.png', 'icons/clean-icon-maskable-512.png',
  'vendor/alphatab/alphaTab.min.js', 'vendor/alphatab/font/Bravura.woff2', 'vendor/alphatab/soundfont/sonivox.sf3'];
const fill = () => caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))));

self.addEventListener('install', (e) => e.waitUntil(fill().then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('woodshed-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const hit = await caches.match(e.request, { cacheName: CACHE, ignoreSearch: true });
    if (hit) return hit;
    // The tuner clears every cache on this address when it updates, so put ours back.
    if (e.request.mode === 'navigate') e.waitUntil(fill().catch(() => {}));
    return fetch(e.request);
  })());
});
