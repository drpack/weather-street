const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const input = process.argv[2];
if (!input) throw new Error('Pass the signed APK path');
const data = fs.readFileSync(input);
const folder = path.resolve(__dirname, '../downloads/apk-parts');
fs.mkdirSync(folder, { recursive: true });
const size = 3 * 1024 * 1024, parts = [];
for (let offset = 0, index = 0; offset < data.length; offset += size, index++) {
  const name = 'apk-' + String(index).padStart(3, '0') + '.part';
  fs.writeFileSync(path.join(folder, name), data.subarray(offset, offset + size));
  parts.push(name);
}
fs.writeFileSync(path.join(folder, 'manifest.json'), JSON.stringify({
  bytes: data.length, sha256: crypto.createHash('sha256').update(data).digest('hex'), parts
}, null, 2) + '\n');
console.log('Prepared ' + parts.length + ' APK parts.');
