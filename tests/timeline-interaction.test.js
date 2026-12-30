const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const app = fs.readFileSync('app.js', 'utf8');
const start = app.indexOf('let timelineFrame =');
const end = app.indexOf("ui.refresh.addEventListener(", start);
assert(start >= 0 && end > start);
function control() {
  return { events: {}, attributes: {}, addEventListener(name, fn) { this.events[name] = fn; },
    setAttribute(name, value) { this.attributes[name] = value; } };
}
const range = Object.assign(control(), { min: '-24', max: '72', value: '0',
  getBoundingClientRect: () => ({ left: 0, width: 116 }), setPointerCapture() {} });
const now = control(), classes = new Set(), calls = [];
let frame, timer;
const context = {
  ui: { timelineRange: range, timelineNow: now },
  document: { documentElement: { classList: { add: x => classes.add(x), remove: x => classes.delete(x) } } },
  requestAnimationFrame: fn => { frame = fn; return 1; }, cancelAnimationFrame: () => { frame = null; },
  setTimeout: fn => { timer = fn; return 1; }, clearTimeout: () => { timer = null; },
  selectWeatherHour: n => calls.push(n),
};
vm.runInNewContext(app.slice(start, end), context);
const down = x => range.events.pointerdown({ isPrimary: true, button: 0, pointerId: 1, pointerType: 'touch',
  clientX: x, preventDefault() {} });
const move = x => range.events.pointermove({ pointerId: 1, clientX: x });
down(95); move(110); assert.equal(range.value, '0'); assert.equal(frame, undefined);
down(35); move(39); assert.equal(range.value, '0');
move(55); assert.equal(range.value, '20'); assert(classes.has('timeline-interacting'));
frame(); assert.deepEqual(calls, [20]);
range.events.pointerup({ pointerId: 1 }); assert(!classes.has('timeline-interacting'));
now.events.click(); assert.equal(now.textContent, 'Подтвердить'); assert.deepEqual(calls, [20]);
timer(); assert.equal(now.textContent, 'Сейчас');
now.events.click(); now.events.click(); assert.deepEqual(calls, [20, 0]);
console.log('Timeline drag and confirmation checks passed.');
