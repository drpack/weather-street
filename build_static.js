const fs = require('node:fs');
const path = require('node:path');

const root = __dirname;
const output = path.join(root, 'dist');
const files = [
  'index.html',
  'styles.css',
  'avatar3d.js',
  'app.js',
  'manifest.webmanifest',
  'service-worker.js',
  'odezhda_po_pogode.csv',
];
const assets = ['icon.svg', 'icon-192.png', 'icon-512.png', 'avatar-front.png', 'avatar-back.png', 'avatar-meshy-modular.glb', 'avatar-meshy-best-version.glb'];
const wardrobeAssets = ['tops-v6.glb', 'outerwear-v6.glb', 'bottoms-v6.glb', 'accessories-v6.glb'];
const wardrobeVersion = 'wardrobe-v6';

fs.mkdirSync(path.join(output, 'assets'), { recursive: true });
for (const file of files) fs.copyFileSync(path.join(root, file), path.join(output, file));
for (const file of assets) fs.copyFileSync(path.join(root, 'assets', file), path.join(output, 'assets', file));
fs.mkdirSync(path.join(output, 'assets', wardrobeVersion), { recursive: true });
const wardrobeRoot = path.join(root, 'assets', wardrobeVersion);
const wardrobeManifestPath = path.join(wardrobeRoot, 'parts.json');
const wardrobeManifest = fs.existsSync(wardrobeManifestPath)
  ? JSON.parse(fs.readFileSync(wardrobeManifestPath, 'utf8'))
  : {};
for (const file of wardrobeAssets) {
  const directPath = path.join(wardrobeRoot, file);
  const outputPath = path.join(output, 'assets', wardrobeVersion, file);
  if (fs.existsSync(directPath)) {
    fs.copyFileSync(directPath, outputPath);
    continue;
  }
  const entry = wardrobeManifest[file];
  if (!entry?.parts?.length) throw new Error(`Missing wardrobe asset and its parts manifest: ${file}`);
  const parts = entry.parts.map((part) => fs.readFileSync(path.join(wardrobeRoot, part)));
  const combined = Buffer.concat(parts);
  if (combined.length !== entry.bytes) throw new Error(`Wardrobe asset size mismatch for ${file}: ${combined.length}/${entry.bytes}`);
  fs.writeFileSync(outputPath, combined);
}
fs.mkdirSync(path.join(output, 'model'), { recursive: true });
fs.copyFileSync(path.join(root, 'model', 'index.html'), path.join(output, 'model', 'index.html'));
fs.mkdirSync(path.join(output, 'vendor', 'three'), { recursive: true });
for (const file of ['three.min.js', 'GLTFLoader.js', 'LICENSE']) {
  fs.copyFileSync(path.join(root, 'vendor', 'three', file), path.join(output, 'vendor', 'three', file));
}
fs.writeFileSync(path.join(output, '.nojekyll'), '', 'utf8');
console.log(`Built static app in ${path.relative(root, output)}.`);

