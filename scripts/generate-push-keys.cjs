const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const directory = path.join(root, '.push-private');
const privateFile = path.join(directory, 'keys.json');
if (fs.existsSync(privateFile)) throw new Error('Keys already exist. Keep them to preserve subscriptions.');
function pair() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const jwk = privateKey.export({ format: 'jwk' });
  const pub = publicKey.export({ format: 'jwk' });
  return { private: jwk, public: Buffer.concat([Buffer.from([4]), Buffer.from(pub.x, 'base64url'), Buffer.from(pub.y, 'base64url')]).toString('base64url') };
}
const vapid = pair(), encryption = pair();
fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
fs.writeFileSync(privateFile, JSON.stringify({ vapid: vapid.private, encryption: encryption.private }), { mode: 0o600, flag: 'wx' });
fs.writeFileSync(path.join(root, 'push-config.js'), 'window.WeatherStreetPushConfig = ' +
  JSON.stringify({ vapidPublicKey: vapid.public, encryptionPublicKey: encryption.public }) + ';\n');
console.log('Public configuration created. Private keys remain in .push-private/keys.json.');
