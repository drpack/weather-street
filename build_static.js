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
const assets = ['icon.svg', 'icon-192.png', 'icon-512.png', 'avatar-front.png', 'avatar-back.png', 'avatar-meshy-modular.glb', 'avatar-meshy-best-version.glb', 'avatar-meshy-arms-down.glb'];

fs.mkdirSync(path.join(output, 'assets'), { recursive: true });
for (const file of files) fs.copyFileSync(path.join(root, file), path.join(output, file));
for (const file of assets) fs.copyFileSync(path.join(root, 'assets', file), path.join(output, 'assets', file));
fs.mkdirSync(path.join(output, 'model'), { recursive: true });
fs.copyFileSync(path.join(root, 'model', 'index.html'), path.join(output, 'model', 'index.html'));
fs.mkdirSync(path.join(output, 'model', 'arms-down'), { recursive: true });
fs.copyFileSync(path.join(root, 'model', 'arms-down', 'index.html'), path.join(output, 'model', 'arms-down', 'index.html'));
fs.mkdirSync(path.join(output, 'vendor', 'three'), { recursive: true });
for (const file of ['three.min.js', 'GLTFLoader.js', 'LICENSE']) {
  fs.copyFileSync(path.join(root, 'vendor', 'three', file), path.join(output, 'vendor', 'three', file));
}
fs.writeFileSync(path.join(output, '.nojekyll'), '', 'utf8');
console.log(`Built static app in ${path.relative(root, output)}.`);

