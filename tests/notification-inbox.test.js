const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const app = fs.readFileSync('app.js', 'utf8');
const start = app.indexOf('function initAndroidNotificationInbox()');
const end = app.indexOf('function initAndroidUpdater()', start);
class Element {
  constructor() { this.children = []; this.events = {}; this.open = false; }
  append(...items) { this.children.push(...items); }
  replaceChildren(...items) { this.children = items; }
  addEventListener(name, fn) { this.events[name] = fn; }
  showModal() { this.open = true; }
  close() { this.open = false; this.events.close?.(); }
}
(async () => {
  const body = new Element();
  let opened, pending = { items: [{ type: 'outfit', message: 'Комплект W5 → W6',
    detail: 'Можно снять: Снуд.' }], time: 1800000000000 };
  const inbox = {
    addListener: async (_, callback) => { opened = callback; },
    takeOpened: async () => { const result = pending ? { summary: pending } : {}; pending = null; return result; }
  };
  const context = { document: { body, createElement: () => new Element() },
    window: { WeatherStreetNative: { inbox }, addEventListener() {} }, Intl, Date };
  vm.runInNewContext(app.slice(start, end) + '\ninitAndroidNotificationInbox();', context);
  await new Promise(resolve => setImmediate(resolve));
  const dialog = body.children[0];
  assert(dialog.open);
  assert.equal(dialog.children[2].children[0].children[2].textContent, 'Можно снять: Снуд.');
  dialog.close();
  pending = { items: [{ type: 'rain', message: 'Дождь', detail: 'Ветер 10 км/ч' }] };
  opened(); await new Promise(resolve => setImmediate(resolve));
  assert(dialog.open);
  assert.equal(dialog.children[2].children[0].children[0].textContent, 'Дождь');
  console.log('Notification inbox checks passed.');
})().catch(error => { console.error(error); process.exitCode = 1; });
