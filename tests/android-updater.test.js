const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('app.js', 'utf8');
const start = source.indexOf('function initAndroidUpdater()');
const end = source.indexOf('function addAndroidNotificationSettings(', start);
assert(start >= 0 && end > start);
class Element {
  constructor(tag) { this.tag = tag; this.children = []; this.events = {}; this.dataset = {}; this.open = false; }
  append(...items) { for (const item of items) { item.parent = this; this.children.push(item); } }
  replaceChildren(...items) { this.children = []; this.append(...items); }
  prepend(item) { item.remove(); item.parent = this; this.children.unshift(item); }
  remove() { if (this.parent) { this.parent.children = this.parent.children.filter(x => x !== this); this.parent = null; } }
  setAttribute() {}
  addEventListener(name, fn) { this.events[name] = fn; }
  showModal() { this.open = true; }
  close() { this.open = false; }
  async click() { if (this.events.click) await this.events.click(); }
}
async function run(available) {
  const links = new Element('links'), body = new Element('body'), events = {};
  let downloaded = 0, installed = 0, finishDownload, onProgress;
  const updater = {
    check: async () => ({ available, versionName: '2.0', releaseNotes: ['Исправлен прогноз.', 'Добавлена сводка.'] }),
    addListener: async (_, callback) => { onProgress = callback; return {}; },
    downloadUpdate: () => { downloaded++; return new Promise(resolve => { finishDownload = resolve; }); },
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
    const notes = dialog.children[2], action = dialog.children[5].children[0];
    assert.equal(notes.hidden, false);
    assert.equal(notes.children[1].children[0].textContent, 'Исправлен прогноз.');
    assert.equal(action.dataset.mode, 'download');
    const pending = action.click();
    assert.equal(action.hidden, true);
    assert(!dialog.children[5].children.includes(action));
    assert.equal(notes.hidden, true);
    assert.equal(dialog.children[3].hidden, false);
    onProgress({ downloaded: 50, total: 100 });
    assert.equal(dialog.children[3].value, 50);
    assert.equal(dialog.children[4].textContent, '50%');
    await action.click(); assert.equal(downloaded, 1);
    finishDownload(); await pending;
    assert.equal(downloaded, 1); assert.equal(installed, 1); assert.equal(dialog.open, false);
  }
}
(async () => { await run(false); await run(true); console.log('Android updater UI checks passed.'); })()
  .catch(error => { console.error(error); process.exitCode = 1; });
