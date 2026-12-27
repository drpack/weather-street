const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const apk = process.argv[2];
if (!apk) throw new Error('Pass the signed release APK path');
const gradle = fs.readFileSync(path.join(root, 'android/app/build.gradle'), 'utf8');
const code = Number(gradle.match(/versionCode\s+(\d+)/)?.[1]);
const version = gradle.match(/versionName\s+"([^"]+)"/)?.[1];
if (!code || !version) throw new Error('Missing Android version');
const data = fs.readFileSync(apk);
const manifest = { schemaVersion: 1, versionCode: code, versionName: version, bytes: data.length,
  sha256: crypto.createHash('sha256').update(data).digest('hex') };
fs.writeFileSync(path.join(root, 'android-update.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log('Android update manifest:', version, code, manifest.sha256);
