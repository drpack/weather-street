// Export the same clothing labels used by the avatar for Android's background alerts.
const fs = require('node:fs');
const vm = require('node:vm');
const app = fs.readFileSync('app.js', 'utf8');
const section = (start, end) => {
  const a = app.indexOf(start), b = app.indexOf(end, a);
  if (a < 0 || b < a) throw new Error('Missing wardrobe function: ' + start);
  return app.slice(a, b);
};
const context = vm.createContext({ state: { outfits: new Map(), avatarItems: [] },
  renderAvatarWardrobe(items) { context.state.avatarItems = items; } });
vm.runInContext([
  section('function avatarItemKind(', 'function updateAvatarVisual('),
  section('function parseSemicolonCsv(', 'async function loadClothingTable('),
  section('function allWardrobeItems(', 'function renderWeatherWardrobe('),
  section('function renderWeatherWardrobe(', 'function getRule('),
].join('\n'), context);
const rows = context.parseSemicolonCsv(fs.readFileSync('odezhda_po_pogode.csv', 'utf8'))
  .filter(row => row.тип_строки === 'Комплект');
for (const row of rows) context.state.outfits.set(Number(row.температура_после_поправок_С), row);
const byTemperature = {}, byCode = {};
for (const row of rows) {
  const temperature = Number(row.температура_после_поправок_С);
  byTemperature[temperature] = {};
  for (const mode of ['walk', 'car', 'pool']) {
    const column = mode === 'walk' ? 'пешком' : 'авто';
    const baseCode = row['комплект_' + column + '_код'];
    const code = mode === 'pool' ? baseCode.replace(/^C/, 'P') : baseCode;
    context.state.avatarItems = [];
    context.renderWeatherWardrobe(row['комплект_' + column + '_полный'], temperature,
      { mode, wet: false, snow: false, ice: false,
        symbolCode: 'cloudy', walkCode: mode === 'walk' ? code : '' });
    const labels = Array.from(context.state.avatarItems, item => item.label);
    if (!labels.length) throw new Error('Empty outfit ' + code);
    byTemperature[temperature][mode] = { code, labels };
    if (!byCode[code]) byCode[code] = labels;
  }
}
fs.writeFileSync('outfit-items.json', JSON.stringify({ byTemperature, byCode }) + '\n');
