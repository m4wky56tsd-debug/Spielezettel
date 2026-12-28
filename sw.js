// Offline-Speicher. Bei Änderungen an der App die Nummer erhöhen.
const CACHE = 'spiele-notizblock-v13';
const FILES = ['./', 'index.html', 'app.css', 'i18n.js', 'logic.js', 'sound.js', 'app.js',
  'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));

self.addEventListener('activate', e => e.waitUntil(
  caches.keys()
    .then(keys => Promise.all(keys.filter(k => k === 'spielezettel-v1' /* alte App */ || (k.startsWith('spiele-notizblock-') && k !== CACHE)).map(k => caches.delete(k))))
    .then(() => self.clients.claim())));

// Alle Dateien stammen aus demselben Versions-Speicher, damit sie zusammenpassen.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async c => (await c.match(e.request, { ignoreSearch: true })) || fetch(e.request)));
});
