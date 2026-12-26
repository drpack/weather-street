const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const handlers = {};
const stores = new Map();
const keyOf = request => typeof request === 'string' ? request : request.url;
const caches = {
  async open(name) {
    if (!stores.has(name)) stores.set(name, new Map());
    const store = stores.get(name);
    return {
      async match(request) { return store.get(keyOf(request))?.clone(); },
      async put(request, response) { store.set(keyOf(request), response.clone()); },
      async keys() { return [...store.keys()].map(url => new Request(url)); },
    };
  },
  async match(request) {
    for (const store of stores.values()) if (store.has(keyOf(request))) return store.get(keyOf(request)).clone();
  },
  async keys() { return [...stores.keys()]; },
  async delete(name) { return stores.delete(name); },
};
let network = 0;
const self = { location: { origin: 'https://example.test' }, registration: { scope: 'https://example.test/' }, clients: { async claim() {} },
  addEventListener(name, fn) { handlers[name] = fn; } };
vm.runInNewContext(fs.readFileSync('service-worker.js', 'utf8'), {
  self, caches, URL, Request, Response,
  async fetch() { network++; return new Response('network'); },
});
async function request(url) {
  const waits = [];
  let response;
  handlers.fetch({ request: new Request(url), waitUntil(p) { waits.push(p); }, respondWith(p) { response = p; } });
  const body = await (await response).text();
  await Promise.all(waits);
  return body;
}
(async () => {
  const url = 'https://example.test/assets/avatar.glb?v=3';
  const old = await caches.open('weather-street-v114-air-explanations');
  await old.put(url, new Response('legacy'));
  await caches.open('another-app');
  let activation;
  handlers.activate({ waitUntil(p) { activation = p; } });
  await activation;
  assert(stores.has('another-app'));
  assert.equal(await request(url), 'legacy');
  assert.equal(await request(url), 'legacy');
  assert.equal(network, 0);
  assert.equal(await request('https://example.test/assets/tee.glb?v=1'), 'network');
  assert.equal(await request('https://example.test/assets/tee.glb?v=1'), 'network');
  assert.equal(network, 1);
  console.log('Model cache checks passed for legacy, fresh and repeated requests.');
})().catch(error => { console.error(error); process.exitCode = 1; });
