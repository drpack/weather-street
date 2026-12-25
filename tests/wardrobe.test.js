const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const app = fs.readFileSync('app.js', 'utf8');
const section = (start, end) => app.slice(app.indexOf(start), app.indexOf(end, app.indexOf(start)));
const context = vm.createContext({
  state: { outfits: new Map(), avatarItems: [] },
  renderAvatarWardrobe(items) { context.state.avatarItems = items; },
});
vm.runInContext([
  section('function avatarItemKind(', 'function updateAvatarVisual('),
  section('function parseSemicolonCsv(', 'async function loadClothingTable('),
  section('function allWardrobeItems(', 'function renderWeatherWardrobe('),
  section('function renderWeatherWardrobe(', 'function getRule('),
].join('\n'), context);
const rows = context.parseSemicolonCsv(fs.readFileSync('odezhda_po_pogode.csv', 'utf8'))
  .filter(row => row.тип_строки === 'Комплект');
const catalog = Array.from(context.allWardrobeItems(), item => item.kind);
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
  ['scarf', 'cap'], ['cap', 'shoes'], ['boots', 'winterJacket'], ['waterproofShoes', 'midJacket'],
]) before(a, b);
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
}
context.state.avatarItems = [];
context.renderWeatherWardrobe(rows[40].комплект_пешком_полный, 7,
  { wet: true, snow: false, ice: true, symbolCode: 'rain' });
const wet = Array.from(context.state.avatarItems, item => item.kind);
assert(wet.includes('waterproofShoes') && wet.includes('longSocks') && wet.includes('spikes'));
assert(!wet.includes('shoes') && !wet.includes('shortSocks'));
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
console.log('Wardrobe checks passed for all 154 table entries.');
