// Guarda la app en el móvil: la lista funciona sin internet; el fondo del mapa no.
// Si cambias algún archivo, sube el número de versión.
const VERSION = 'ferratas-3';
const LEAFLET = 'https://unpkg.com/leaflet@1.9.4/dist/';
const ARCHIVOS = ['./', 'index.html', 'estilos.css', 'datos.js', 'dormir.js', 'app.js', 'manifest.webmanifest', 'icono-192.png', 'icono-512.png', LEAFLET + 'leaflet.js', LEAFLET + 'leaflet.css'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(ARCHIVOS.map(a => new Request(a, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('ferratas-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || (u.origin !== location.origin && !u.href.startsWith(LEAFLET))) return;
  e.respondWith(caches.open(VERSION).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
