const CACHE_NAME = 'weather-street-v12-separate-base-body';
const APP_FILES = [
  './',
  './index.html',
  './styles.css',
  './avatar3d.js',
  './vendor/three/three.min.js',
  './vendor/three/GLTFLoader.js',
  './app.js',
  './manifest.webmanifest',
  './assets/icon.svg',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/avatar-front.png',
  './assets/avatar-back.png',
  './assets/avatar-meshy-modular.glb',
  './assets/avatar-meshy-base.glb',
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

