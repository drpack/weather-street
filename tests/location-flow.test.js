const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('app.js', 'utf8');
const flow = source.slice(source.indexOf('let locationRequestPending'), source.indexOf('function showCityForm('));
async function run(status, automatic, locateError) {
  const calls = { requests: 0, fixes: 0, weather: [], messages: [], forms: [] };
  const native = {
    getStatus: async () => status,
    requestAccess: async () => { calls.requests++; return { granted: true, servicesEnabled: true }; },
    locate: async () => {
      calls.fixes++;
      if (locateError) throw { code: locateError };
      return { coords: { latitude: 55, longitude: 37 } };
    }
  };
  const context = { window: { WeatherStreetNative: { location: native } }, navigator: {},
    ui: { locate: {}, locateLabel: {} }, setTimeout, clearTimeout,
    showStatus: message => calls.messages.push(message),
    showCityForm: (...args) => calls.forms.push(args),
    loadWeather: (...args) => calls.weather.push(args) };
  vm.createContext(context); vm.runInContext(flow, context);
  await context.requestLocation(automatic);
  return calls;
}
(async () => {
  let c = await run({ granted: true, servicesEnabled: true }, true);
  assert.equal(c.requests, 0); assert.equal(c.fixes, 1); assert.equal(c.weather.length, 1);
  c = await run({ granted: false, servicesEnabled: true }, true);
  assert.equal(c.requests, 0); assert.equal(c.fixes, 0); assert.equal(c.forms.length, 1);
  c = await run({ granted: false, servicesEnabled: true }, false);
  assert.equal(c.requests, 1); assert.equal(c.weather.length, 1);
  c = await run({ granted: true, servicesEnabled: false }, true);
  assert.equal(c.fixes, 0); assert.match(c.messages[0], /выключена/);
  c = await run({ granted: true, servicesEnabled: true }, true, 'LOCATION_TIMEOUT');
  assert.equal(c.weather.length, 0); assert.match(c.messages.at(-1), /вовремя/);
  console.log('Location flow checks passed.');
})().catch(error => { console.error(error); process.exitCode = 1; });
