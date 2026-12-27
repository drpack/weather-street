const CACHE_NAME = 'weather-street-v123-web-push';
const MODEL_CACHE = 'weather-street-models-v1';
const isVersionedModel = url => url.pathname.toLowerCase().endsWith('.glb') && url.searchParams.has('v');
const APP_FILES = [
  './',
  './index.html',
  './styles.css?v=117',
  './avatar3d.js?v=122',
  './weather-tools.js?v=118',
  './landscape.js?v=108',
  './vendor/three/three.min.js',
  './vendor/three/GLTFLoader.js',
  './app.js?v=123',
  './push-config.js?v=123',
  './push-client.js?v=123',
  './manifest.webmanifest?v=117',
  './assets/icon.svg?v=116',
  './assets/icon-192.png?v=116',
  './assets/icon-512.png?v=116',
  './assets/avatar-front.png',
  './assets/avatar-back.png',
  './odezhda_po_pogode.csv',
].map((resource) => new URL(resource, self.registration.scope));

self.addEventListener('push', event => {
  event.waitUntil(self.registration.showNotification('Что надеть?', {
    body: 'Тестовое уведомление работает.',
    icon: new URL('./assets/icon-192.png?v=116', self.registration.scope).href,
    badge: new URL('./assets/icon-192.png?v=116', self.registration.scope).href,
    tag: 'weather-street-test',
    data: { url: self.registration.scope }
  }));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const existing = windows.find(client => client.url.startsWith(self.registration.scope));
    if (existing) return existing.focus();
    return self.clients.openWindow(self.registration.scope);
  })());
});

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const models = await caches.open(MODEL_CACHE);
    for (const key of await caches.keys()) {
      if (!key.startsWith('weather-street-') || key === CACHE_NAME || key === MODEL_CACHE) continue;
      const old = await caches.open(key);
      const modelRequests = (await old.keys()).filter(request => isVersionedModel(new URL(request.url)));
      // Older releases stored models with the app shell. Keep those entries
      // until they have been copied to the persistent model cache on use.
      const migrated = await Promise.all(modelRequests.map(request => models.match(request)));
      if (migrated.every(Boolean)) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  if (isVersionedModel(url)) {
    let alreadyStored = false;
    const responsePromise = (async () => {
      try {
        const cache = await caches.open(MODEL_CACHE);
        const hit = await cache.match(event.request);
        if (hit) { alreadyStored = true; return hit; }
        const legacy = await caches.match(event.request);
        if (legacy) return legacy;
      } catch {
        // Storage can be unavailable or full. The network remains usable.
      }
      return fetch(event.request);
    })();
    event.waitUntil(responsePromise.then(async response => {
      if (!response.ok || alreadyStored) return;
      const copy = response.clone();
      const cache = await caches.open(MODEL_CACHE);
      await cache.put(event.request, copy);
    }).catch(() => {}));
    event.respondWith(responsePromise);
    return;
  }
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

