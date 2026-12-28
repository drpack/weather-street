const fs = require('node:fs');
const path = require('node:path');
require('./scripts/build-outfit-items.cjs');

const root = __dirname;
const output = path.join(root, 'dist');
const files = [
  'index.html',
  'styles.css',
  'avatar3d.js',
  'weather-tools.js',
  'landscape.js',
  'app.js',
  'push-config.js',
  'push-client.js',
  'manifest.webmanifest',
  'service-worker.js',
  'odezhda_po_pogode.csv',
  'outfit-items.json',
];
const assets = ['icon.svg', 'icon-192.png', 'icon-512.png', 'avatar-front.png', 'avatar-back.png', 'avatar-meshy-modular.glb', 'avatar-meshy-best-version.glb'];
const wardrobeVersion = 'wardrobe-v7';
const wardrobeSources = [
  ['tops-v7.glb', 'wardrobe-v4', 'tops-v4.glb'],
  ['outerwear-v7.glb', 'wardrobe-v4', 'outerwear-v4.glb'],
  ['bottoms-v7.glb', 'wardrobe-v4', 'bottoms-v4.glb'],
  ['thinJeans-v75.glb', 'wardrobe-v75', 'thinJeans.glb'],
  ['accessories-v7.glb', 'wardrobe-v6', 'accessories-v6.glb'],
  ['accessories-classic-v7.glb', 'wardrobe-v4', 'accessories-v4.glb'],
  ...['cap', 'hoodie', 'lightJacket', 'longShirt', 'shorts', 'shortShirt', 'sportsPants', 'sweatshirt', 'tee', 'thermalBottom', 'thermalTop', 'thickHat', 'thickJeans', 'thinHat', 'winterJacket'].map(kind => [`${kind}-v77.glb`, 'wardrobe-v77', `${kind}.glb`]),
  ...['shoes', 'waterproofShoes', 'boots'].map(kind => [`${kind}-v78.glb`, 'wardrobe-v78', `${kind}.glb`]),
  ...['thinGloves', 'thickGloves', 'scarf'].map(kind => [`${kind}-v81.glb`, 'wardrobe-v81', `${kind}.glb`]),
  ...['hoodie', 'longShirt', 'shorts', 'shortShirt', 'sweatshirt', 'tee', 'thermalTop', 'thickHat', 'thickJeans', 'thinHat', 'winterJacket', 'shoes', 'waterproofShoes', 'boots', 'midJacket', 'thinJeans', 'spikes'].map(kind => [`${kind}-v82.glb`, 'wardrobe-v82', `${kind}.glb`]),
  ...['thermalTop', 'longShirt', 'sweatshirt', 'hoodie', 'midJacket', 'thinJeans', 'thickJeans', 'shoes', 'waterproofShoes', 'boots', 'spikes'].map(kind => [`${kind}-v83.glb`, 'wardrobe-v83', `${kind}.glb`]),
];

fs.mkdirSync(path.join(output, 'assets'), { recursive: true });
for (const file of files) fs.copyFileSync(path.join(root, file), path.join(output, file));
for (const file of assets) fs.copyFileSync(path.join(root, 'assets', file), path.join(output, 'assets', file));
fs.mkdirSync(path.join(output, 'assets', wardrobeVersion), { recursive: true });
fs.mkdirSync(path.join(output, 'assets', 'wardrobe-v86'), { recursive: true });
for (const kind of ['midJacket', 'thickJeans']) {
  fs.copyFileSync(path.join(root, 'assets', 'wardrobe-v86', kind + '.glb'),
    path.join(output, 'assets', 'wardrobe-v86', kind + '.glb'));
}
for (const [file, sourceVersion, sourceFile] of wardrobeSources) {
  const wardrobeRoot = path.join(root, 'assets', sourceVersion);
  const wardrobeManifestPath = path.join(wardrobeRoot, 'parts.json');
  const wardrobeManifest = fs.existsSync(wardrobeManifestPath)
    ? JSON.parse(fs.readFileSync(wardrobeManifestPath, 'utf8'))
    : {};
  const directPath = path.join(wardrobeRoot, sourceFile);
  const outputPath = path.join(output, 'assets', wardrobeVersion, file);
  if (fs.existsSync(directPath)) {
    fs.copyFileSync(directPath, outputPath);
    continue;
  }
  const entry = wardrobeManifest[sourceFile];
  if (!entry?.parts?.length) throw new Error(`Missing wardrobe asset and its parts manifest: ${sourceFile}`);
  const parts = entry.parts.map((part) => fs.readFileSync(path.join(wardrobeRoot, part)));
  const combined = Buffer.concat(parts);
  if (combined.length !== entry.bytes) throw new Error(`Wardrobe asset size mismatch for ${sourceFile}: ${combined.length}/${entry.bytes}`);
  fs.writeFileSync(outputPath, combined);
}
fs.mkdirSync(path.join(output, 'model'), { recursive: true });
fs.copyFileSync(path.join(root, 'model', 'index.html'), path.join(output, 'model', 'index.html'));
fs.mkdirSync(path.join(output, 'vendor', 'three'), { recursive: true });
for (const file of ['three.min.js', 'GLTFLoader.js', 'LICENSE']) {
  fs.copyFileSync(path.join(root, 'vendor', 'three', file), path.join(output, 'vendor', 'three', file));
}
fs.writeFileSync(path.join(output, '.nojekyll'), '', 'utf8');
const apkManifest = path.join(root, 'downloads', 'apk-parts', 'manifest.json');
if (fs.existsSync(apkManifest)) {
  const manifest = JSON.parse(fs.readFileSync(apkManifest, 'utf8'));
  const { readBase, applyDelta } = require('./scripts/apk-delta.cjs');
  let apk = readBase(root);
  if (apk.length !== manifest.bytes || require('node:crypto').createHash('sha256').update(apk).digest('hex') !== manifest.sha256)
    throw new Error('APK checksum mismatch');
  const deltaDir = path.join(root, 'downloads', 'apk-delta');
  if (fs.existsSync(path.join(deltaDir, 'manifest.json'))) {
    const delta = JSON.parse(fs.readFileSync(path.join(deltaDir, 'manifest.json'), 'utf8'));
    const payload = Buffer.concat(delta.payloadParts.map(name => {
      if (!/^payload-\d{3}\.bin$/.test(name)) throw new Error('Invalid APK delta part name');
      return fs.readFileSync(path.join(deltaDir, name));
    }));
    apk = applyDelta(apk, delta, payload);
  }
  fs.mkdirSync(path.join(output, 'downloads'), { recursive: true });
  fs.writeFileSync(path.join(output, 'downloads', 'what-to-wear.apk'), apk);
  const updatePath = path.join(root, 'android-release.json');
  if (fs.existsSync(updatePath)) {
    const update = JSON.parse(fs.readFileSync(updatePath, 'utf8'));
    if (update.bytes !== apk.length || update.sha256 !== require('node:crypto').createHash('sha256').update(apk).digest('hex'))
      throw new Error('Android update manifest does not match the published APK');
    fs.copyFileSync(updatePath, path.join(output, 'android-update.json'));
  }
}
console.log(`Built static app in ${path.relative(root, output)}.`);
