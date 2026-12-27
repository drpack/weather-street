const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('app.js', 'utf8');
const start = source.indexOf('function initAndroidUpdater()');
const end = source.indexOf('function addAndroidNotificationSettings(', start);
assert(start >= 0 && end > start);
class Element {
  constructor(tag) { this.tag = tag; this.children = []; this.events = {}; this.dataset = {}; this.open = false; }
  append(...items) { this.children.push(...items); }
  setAttribute() {}
  addEventListener(name, fn) { this.events[name] = fn; }
  showModal() { this.open = true; }
  close() { this.open = false; }
  async click() { if (this.events.click) await this.events.click(); }
}
async function run(available) {
  const links = new Element('links'), body = new Element('body'), events = {};
  let downloaded = 0, installed = 0;
  const updater = {
    check: async () => ({ available, versionName: '2.0' }),
    addListener: async () => ({}),
    downloadUpdate: async () => { downloaded++; },
    installUpdate: async () => { installed++; return { permissionRequired: false }; }
  };
  const document = { body, createElement: tag => new Element(tag), querySelector: () => links,
    addEventListener: (name, fn) => { events[name] = fn; } };
  const context = { document, window: { WeatherStreetNative: { updater }, addEventListener() {} }, Date };
  vm.createContext(context); vm.runInContext(source.slice(start, end) + '\ninitAndroidUpdater();', context);
  await new Promise(resolve => setImmediate(resolve));
  const dialog = body.children[0];
  assert.equal(dialog.open, available);
  if (available) {
    const action = dialog.children[3].children[0];
    assert.equal(action.dataset.mode, 'download');
    await action.click();
    assert.equal(downloaded, 1); assert.equal(installed, 1); assert.equal(dialog.open, false);
  }
}
(async () => { await run(false); await run(true); console.log('Android updater UI checks passed.'); })()
  .catch(error => { console.error(error); process.exitCode = 1; });
