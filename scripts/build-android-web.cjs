const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
execFileSync(process.execPath, ['build_static.js'], { cwd: root, stdio: 'inherit' });
const out = path.join(root, 'android-web');
fs.mkdirSync(out, { recursive: true });
function copy(file) {
  const destination = path.join(out, file);
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.copyFileSync(path.join(root, 'dist', file), destination);
}
for (const file of ['index.html', 'styles.css', 'app.js', 'avatar3d.js', 'weather-tools.js', 'landscape.js', 'outfit-items.json',
  'manifest.webmanifest', 'odezhda_po_pogode.csv', 'vendor/three/three.min.js', 'vendor/three/GLTFLoader.js',
  'assets/icon.svg', 'assets/icon-192.png', 'assets/icon-512.png', 'assets/avatar-front.png',
  'assets/avatar-back.png', 'assets/avatar-meshy-best-version.glb',
  ...['tops-v7', 'outerwear-v7', 'bottoms-v7', 'thinJeans-v75', 'accessories-v7', 'accessories-classic-v7']
    .map(name => 'assets/wardrobe-v7/' + name + '.glb')]) copy(file);
const updated = ['cap', 'hoodie', 'lightJacket', 'longShirt', 'shorts', 'shortShirt', 'sportsPants',
  'sweatshirt', 'tee', 'thermalBottom', 'thermalTop', 'thickHat', 'thickJeans', 'thinHat', 'winterJacket',
  'shoes', 'waterproofShoes', 'boots', 'thinGloves', 'thickGloves', 'scarf', 'midJacket', 'thinJeans', 'spikes'];
const v83 = new Set(['thermalTop', 'longShirt', 'sweatshirt', 'hoodie', 'midJacket', 'thinJeans', 'thickJeans', 'shoes', 'waterproofShoes', 'boots', 'spikes']);
const v82 = new Set(['shorts', 'shortShirt', 'tee', 'thickHat', 'thinHat', 'winterJacket']);
for (const kind of updated) {
  if (['midJacket', 'thickJeans'].includes(kind)) copy('assets/wardrobe-v86/' + kind + '.glb');
  else {
    const version = v83.has(kind) ? 83 : v82.has(kind) ? 82 :
      ['thinGloves', 'thickGloves', 'scarf'].includes(kind) ? 81 : 77;
    copy('assets/wardrobe-v7/' + kind + '-v' + version + '.glb');
  }
}
require('esbuild').buildSync({ entryPoints: [path.join(root, 'android-bridge.js')],
  bundle: true, format: 'iife', platform: 'browser', outfile: path.join(out, 'android-bridge.js') });
const index = path.join(out, 'index.html');
fs.writeFileSync(index, fs.readFileSync(index, 'utf8')
  .replace(/<a id="androidDownload"[^>]*>.*?<\/a>/, '')
  .replace('</head>', '<script src="./android-bridge.js" defer></script></head>'));
