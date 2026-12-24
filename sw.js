/* Twinkle Twine: keeps the game on the phone, so it also plays without internet.
   FILES and VERSION are written by tools/offline-files.js. Run it after changing any file. */
const VERSION = 'twinkle-twine-v2';
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/style.css', 'js/art.js', 'js/game.js',
  'js/gift.js', 'js/levels.js', 'js/rules.js', 'js/sound.js', 'icons/icon-180.png', 'icons/icon-192.png',
  'icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  // 'reload': store fresh copies from the server, never old ones the browser kept
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

// Tidy Nest lives on the same address and shares this storage, so only our own old copies may go.
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('twinkle-twine-') && k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

async function saved(request) {
  const c = await caches.open(VERSION), page = request.mode === 'navigate';
  return (await c.match(request, { ignoreSearch: true })) || (page && ((await c.match('./')) || (await c.match('index.html')))) || Response.error();
}

// Network first, so updates arrive; the saved copy when there is no internet. Every file that arrives
// is saved again, which also repairs the copy if something else cleared it.
// 'no-cache' asks the server whether a file changed instead of trusting an old copy the browser kept.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(new Request(e.request.url, { cache: 'no-cache' })).then((res) => {
      if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(VERSION).then((c) => c.put(e.request, copy)).catch(() => {})); }
      return res;
    }).catch(() => saved(e.request))
  );
});
