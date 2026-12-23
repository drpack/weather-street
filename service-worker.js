const CACHE_NAME = 'weather-street-v24-mesh-best-base';
const APP_FILES = [
  './',
  './index.html',
  './styles.css?v=23',
  './avatar3d.js?v=23',
  './vendor/three/three.min.js',
  './vendor/three/GLTFLoader.js',
  './app.js?v=22',
  './manifest.webmanifest',
  './assets/icon.svg',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/avatar-front.png',
  './assets/avatar-back.png',
  './assets/avatar-meshy-modular.glb?v=19',
  './odezhda_po_pogode.csv',
].map((resource) => new URL(resource, self.registration.scope));

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  event.respondWith(fetch(event.request).then((response) => {
    if (response.ok) {
      const copy = response.clone();
      caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
    }
    return response;
  }).catch(async () => (await caches.match(event.request)) || Response.error()));
});

