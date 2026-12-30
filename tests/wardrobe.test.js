const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const app = fs.readFileSync('app.js', 'utf8');
const section = (start, end) => app.slice(app.indexOf(start), app.indexOf(end, app.indexOf(start)));
const context = vm.createContext({
  WeatherTools: require('../weather-tools'),
  state: { outfits: new Map(), avatarItems: [] },
  renderAvatarWardrobe(items) { context.state.avatarItems = items; },
});
vm.runInContext([
  section('function avatarItemKind(', 'function updateAvatarVisual('),
  section('function parseSemicolonCsv(', 'async function loadClothingTable('),
  section('function allWardrobeItems(', 'function renderWeatherWardrobe('),
  section('function renderWeatherWardrobe(', 'function getRule('),
  section('function optionalWeatherNumber(', 'function openMeteoSymbol('),
].join('\n'), context);
const detect = (current, hourly = {}) => context.detectOutdoorConditions({ time: '2026-12-25T10:15', ...current }, hourly);
assert.equal(detect({ weather_code: 66, temperature_2m: -1 }).iceRisk, 'high');
assert.equal(detect({ weather_code: 48, temperature_2m: -2 }).iceRisk, 'possible');
const snowfall = detect({ weather_code: 73, temperature_2m: -5, snowfall: 0.3, soil_temperature_0cm: -3 });
assert(snowfall.snow && snowfall.snowing && !snowfall.wet && !snowfall.ice);
assert(detect({ weather_code: 71, temperature_2m: 0, snowfall: 0.2, soil_temperature_0cm: 0 }).ice);
const dryCold = detect({ weather_code: 0, temperature_2m: -12, soil_temperature_0cm: -8 });
assert(!dryCold.ice && !dryCold.wet && !dryCold.snow);
const refreeze = detect({ weather_code: 0, temperature_2m: -2, soil_temperature_0cm: -1 }, {
  time: ['2026-12-25T07:00', '2026-12-25T11:00'], rain: [0.5, 5], snowfall: [0, 0], temperature_2m: [2, -3],
});
assert.equal(refreeze.iceRisk, 'possible');
const futureRain = detect({ weather_code: 0, temperature_2m: -2, soil_temperature_0cm: -1 }, {
  time: ['2026-12-25T11:00'], rain: [5], temperature_2m: [-3],
});
assert(!futureRain.ice);
assert.equal(detect({ weather_code: 0, temperature_2m: 1, soil_temperature_0cm: null }).iceRisk, 'unknown');
assert(detect({ weather_code: 61, temperature_2m: 8, rain: 0.2, soil_temperature_0cm: 7 }).wet);
assert(detect({ weather_code: 0, temperature_2m: 1, snow_depth: 0.05 }).snowOnGround);
const rows = context.parseSemicolonCsv(fs.readFileSync('odezhda_po_pogode.csv', 'utf8'))
  .filter(row => row.тип_строки === 'Комплект');
const catalog = Array.from(context.allWardrobeItems(), item => item.kind);
assert.deepEqual(catalog.slice(-9), [
  'thinGloves', 'thickGloves', 'lightJacket', 'midJacket', 'winterJacket',
  'spikes', 'shoes', 'waterproofShoes', 'boots',
]);
for (let count = 1; count <= catalog.length; count += 1) {
  const leftCount = Math.ceil(count / 2);
  for (let index = 0; index < count; index += 1) {
    const position = context.wardrobeSlotPosition(index, count);
    assert.equal(position.column, index < leftCount ? 'left' : 'right');
    assert.equal(position.row, index < leftCount ? index + 1 : index - leftCount + 1);
  }
}
const before = (a, b) => assert(catalog.indexOf(a) >= 0 && catalog.indexOf(a) < catalog.indexOf(b), a + ' must precede ' + b);
for (const [a, b] of [
  ['shortSocks', 'shoes'], ['longSocks', 'waterproofShoes'], ['spikes', 'boots'],
  ['underwear', 'thermalBottom'], ['thermalBottom', 'sportsPants'], ['sportsPants', 'thickJeans'],
  ['thickJeans', 'thermalTop'], ['thermalTop', 'tee'], ['tee', 'longShirt'],
  ['longShirt', 'sweatshirt'], ['sweatshirt', 'hoodie'], ['hoodie', 'winterJacket'],
  ['scarf', 'cap'], ['cap', 'shoes'], ['winterJacket', 'boots'], ['midJacket', 'waterproofShoes'],
]) before(a, b);
for (const glove of ['thinGloves', 'thickGloves']) {
  before('cap', glove);
  for (const outer of ['shoes', 'waterproofShoes', 'boots', 'lightJacket', 'midJacket', 'winterJacket']) before(glove, outer);
}
for (const jacket of ['lightJacket', 'midJacket', 'winterJacket']) {
  for (const footwear of ['spikes', 'shoes', 'waterproofShoes', 'boots']) before(jacket, footwear);
}
for (const row of rows) context.state.outfits.set(Number(row.температура_после_поправок_С), row);
assert.equal(rows.length, 77);
for (const row of rows) {
  const temp = Number(row.температура_после_поправок_С);
  for (const mode of ['пешком', 'авто']) {
    context.state.avatarItems = [];
    context.renderWeatherWardrobe(row['комплект_' + mode + '_полный'], temp,
      { wet: false, snow: false, ice: false, symbolCode: 'cloudy' });
    const kinds = Array.from(context.state.avatarItems, item => item.kind);
    assert(kinds.every((kind, index) => index === 0 || catalog.indexOf(kinds[index - 1]) < catalog.indexOf(kind)),
      temp + ' ' + mode + ' is out of layer order');
    assert(kinds.length >= 3, temp + ' ' + mode + ' has too few items');
    for (const group of [
      ['thinJeans', 'thickJeans', 'shorts'],
      ['lightJacket', 'midJacket', 'winterJacket'],
      ['shortSocks', 'longSocks'], ['shoes', 'waterproofShoes', 'boots'],
    ]) assert(kinds.filter(kind => group.includes(kind)).length <= 1, temp + ' ' + mode + ': ' + kinds);
  }
  const code = row.комплект_пешком_код;
  context.state.avatarItems = [];
  context.renderWeatherWardrobe(row.комплект_пешком_полный, Number(row.температура_после_поправок_С),
    { wet: false, snow: false, ice: false, symbolCode: 'cloudy', walkCode: code });
  if (/^W[1-5]$/.test(code)) {
    const kinds = context.state.avatarItems.map(item => item.kind);
    assert(kinds.includes('scarf'), code + ' needs a scarf');
    assert(kinds.some(kind => ['thinHat', 'thickHat', 'cap'].includes(kind)), code + ' needs a hat');
    assert(kinds.some(kind => ['thinGloves', 'thickGloves'].includes(kind)), code + ' needs gloves');
    if (code === 'W5') assert(kinds.includes('thinHat') && kinds.includes('thinGloves'), 'W5 needs thin accessories');
  }
}
context.state.avatarItems = [];
context.renderWeatherWardrobe(rows[40].комплект_пешком_полный, 7,
  { wet: true, snow: false, ice: true, symbolCode: 'rain' });
const wet = Array.from(context.state.avatarItems, item => item.kind);
assert(wet.includes('waterproofShoes') && wet.includes('longSocks') && wet.includes('spikes'));
assert(!wet.includes('shoes') && !wet.includes('shortSocks'));
for (const row of rows) for (const mode of ['car', 'pool']) {
  for (const ice of [false, true]) {
    context.state.avatarItems = [];
    context.renderWeatherWardrobe(row.комплект_авто_полный, Number(row.температура_после_поправок_С),
      { mode, ice, wet: false, snow: false, symbolCode: 'cloudy' });
    const kinds = new Set(context.state.avatarItems.map(item => item.kind));
    assert(!kinds.has('spikes'), mode + ' must not have spikes');
    if (mode === 'pool') {
      assert(!['thinJeans', 'thickJeans', 'jeans'].some(kind => kinds.has(kind)));
      if (kinds.has('shorts')) assert(!kinds.has('sportsPants') && !kinds.has('thermalBottom'));
    }
  }
}
for (const [description, expected] of [
  ['Тонкие джинсы; футболка.', ['sportsPants']],
  ['Спортивные штаны → толстые джинсы; футболка.', ['sportsPants']],
  ['Термобельё → спортивные штаны; футболка.', ['thermalBottom', 'sportsPants']],
  ['Термобельё → спортивные штаны → шорты; футболка.', ['shorts']],
]) {
  context.state.avatarItems = [];
  context.renderWeatherWardrobe(description, 0, { mode: 'pool' });
  assert.deepEqual(Array.from(context.state.avatarItems, x => x.kind).filter(x =>
    ['thermalBottom', 'sportsPants', 'shorts', 'thinJeans', 'thickJeans'].includes(x)).sort(), expected.sort());
}
function kindsAt(temp, mode = 'пешком', symbolCode = 'cloudy') {
  context.state.avatarItems = [];
  const row = context.state.outfits.get(temp);
  context.renderWeatherWardrobe(row['комплект_' + mode + '_полный'], temp,
    { wet: false, snow: false, ice: false, symbolCode });
  return Array.from(context.state.avatarItems, item => item.kind);
}
assert(!kindsAt(-33, 'авто').includes('sportsPants'));
assert(kindsAt(2).includes('midJacket') && !kindsAt(2).includes('lightJacket'));
assert(kindsAt(3).includes('lightJacket') && !kindsAt(3).includes('midJacket'));
assert(kindsAt(17).includes('thinJeans') && !kindsAt(17).includes('shorts'));
assert(kindsAt(18).includes('shorts') && !kindsAt(18).includes('thinJeans'));
assert(kindsAt(27, 'пешком', 'clearsky_day').includes('cap'));
assert(!kindsAt(27, 'пешком', 'cloudy').includes('cap'));
let maxVisible = 0;
for (const row of rows) for (const mode of ['пешком', 'авто']) {
  for (const wet of [false, true]) for (const snow of [false, true]) for (const ice of [false, true]) {
    for (const symbolCode of ['cloudy', 'clearsky_day']) {
      context.state.avatarItems = [];
      context.renderWeatherWardrobe(row['комплект_' + mode + '_полный'], Number(row.температура_после_поправок_С),
        { wet, snow, ice, symbolCode, mode: mode === 'пешком' ? 'walk' : 'car' });
      const selected = new Set(context.state.avatarItems.map(item => item.kind));
      const jeans = ['thinJeans', 'thickJeans', 'jeans'].some(kind => selected.has(kind));
      const inner = ['thermalBottom', 'sportsPants', 'shorts'].some(kind => selected.has(kind));
      assert.equal(selected.has('underwear'), mode === 'пешком' || (jeans && !inner),
        `${row.температура_после_поправок_С} ${mode}: underwear for ${[...selected]}`);
      maxVisible = Math.max(maxVisible, context.state.avatarItems.length);
    }
  }
}
assert(Math.ceil(maxVisible / 2) <= 8, 'More than eight slots per column need a layout review');
for (const [description, temp, expected] of [
  ['Зимняя куртка; бальзам.', -20, true],
  ['Бальзам — если губы сохнут.', -10, true],
  ['При −6…−4 °C бальзам.', 0, false],
  ['Футболка; шорты.', 25, false],
]) {
  context.state.avatarItems = [];
  context.renderWeatherWardrobe(description, temp, { mode: 'walk' });
  assert.equal(context.state.avatarItems.some(item => item.kind === 'lipBalm'), expected, description);
}
vm.runInContext(section('function updateAvatarVisual(', 'function renderAvatarWardrobe('), context);
let renderedKinds, underwearWorn;
context.state.avatarItems = [{ kind: 'tee' }, { kind: 'lipBalm', worn: true }];
context.state.avatarRenderer = { setItems(items) { renderedKinds = Array.from(items, item => item.kind); },
  setUnderwearState(worn) { underwearWorn = worn; } };
context.updateAvatarVisual();
assert.deepEqual(renderedKinds, ['tee'], 'Lip balm must never be sent to the 3D renderer');
assert.equal(underwearWorn, false, 'An absent underwear slot must cover the built-in boxers');
for (const worn of [true, false]) {
  context.state.avatarItems = [{ kind: 'underwear', worn }];
  context.updateAvatarVisual();
  assert.equal(underwearWorn, worn, 'The underwear switch controls the cover');
}
for (const [description, expected] of [
  ['Тонкие джинсы; футболка.', true],
  ['Термобельё → толстые джинсы; футболка.', false],
  ['Термобельё; футболка.', false],
  ['Спортивные штаны; футболка.', false],
  ['Спортивные штаны → толстые джинсы; футболка.', false],
  ['Шорты; футболка.', false],
]) {
  context.state.avatarItems = [];
  context.renderWeatherWardrobe(description, 0, { mode: 'car' });
  assert.equal(context.state.avatarItems.some(item => item.kind === 'underwear'), expected, description);
}
function underwearAt(temp, mode) {
  const row = context.state.outfits.get(temp);
  context.state.avatarItems = [];
  context.renderWeatherWardrobe(row[`комплект_${mode === 'walk' ? 'пешком' : 'авто'}_полный`], temp,
    { mode, wet: false, snow: false, ice: false, symbolCode: 'cloudy' });
  return context.state.avatarItems.some(item => item.kind === 'underwear');
}
for (const [temp, expected] of [[-25, false], [-14, false], [-9, true], [-6, false], [-3, true], [20, true], [21, false], [43, false]]) {
  assert.equal(underwearAt(temp, 'car'), expected, `car at ${temp}`);
  assert.equal(underwearAt(temp, 'walk'), true, `walk at ${temp}`);
}
console.log('Wardrobe checks passed for all 154 table entries.');
