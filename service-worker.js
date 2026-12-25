const CACHE_NAME = 'weather-street-v108-weather-landscape';
const APP_FILES = [
  './',
  './index.html',
  './styles.css?v=108',
  './avatar3d.js?v=108',
  './weather-tools.js?v=108',
  './landscape.js?v=108',
  './vendor/three/three.min.js',
  './vendor/three/GLTFLoader.js',
  './app.js?v=108',
  './manifest.webmanifest',
  './assets/icon.svg',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/avatar-front.png',
  './assets/avatar-back.png',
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
  const isAppShell = event.request.mode === 'navigate' || /\.(html|js|css|csv|webmanifest)$/i.test(url.pathname);
  const request = isAppShell ? new Request(event.request, { cache: 'no-store' }) : event.request;
  const responsePromise = (async () => {
    try {
      const response = await fetch(request);
      return response;
    } catch {
      return (await caches.match(event.request)) || Response.error();
    }
  })();
  // Let the browser consume large models while the cache is written.
  const cachePromise = responsePromise.then(async response => {
    if (response.ok) {
      const copy = response.clone();
      const cache = await caches.open(CACHE_NAME);
      await cache.put(event.request, copy);
    }
  }).catch(() => {});
  event.waitUntil(cachePromise);
  event.respondWith(responsePromise);
});

