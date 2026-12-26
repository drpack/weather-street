const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync('avatar3d.js', 'utf8');
const sets = source.slice(source.indexOf('    const updatedKinds'), source.indexOf('    const requestedWearables'));
const loader = source.slice(source.indexOf('    function loadUpdatedWearable('), source.indexOf('    function colorCotton('));
const urls = [];
const context = vm.createContext({
  loadClothingAsset(url) { urls.push(url); },
});
vm.runInContext(sets + '\nconst requestedWearables = new Set();\n' + loader +
  '\nfor (const kind of updatedKinds) loadUpdatedWearable(kind);', context);
assert.equal(urls.length, 24);
for (const url of urls) {
  const file = path.join('dist', url.split('?')[0]);
  assert(fs.existsSync(file), 'Missing built garment: ' + file);
}
assert(fs.existsSync('dist/assets/avatar-meshy-best-version.glb'));
assert(source.includes('if (state.baseLoaded)'));
assert(source.includes('activeAssetLoads < 3'));
console.log('Avatar loading checks passed for all ' + urls.length + ' unchanged garment assets.');
