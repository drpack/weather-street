const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
function keys() {
  if (process.env.WEB_PUSH_PRIVATE_KEYS) return JSON.parse(process.env.WEB_PUSH_PRIVATE_KEYS);
  return JSON.parse(fs.readFileSync(path.join(root, '.push-private', 'keys.json'), 'utf8'));
}
function decrypt(code, privateKeys) {
  const envelope = JSON.parse(Buffer.from(code.trim(), 'base64url').toString('utf8'));
  if (envelope.v !== 1) throw new Error('Unsupported subscription code');
  const ecdh = crypto.createECDH('prime256v1');
  ecdh.setPrivateKey(Buffer.from(privateKeys.encryption.d, 'base64url'));
  const shared = ecdh.computeSecret(Buffer.from(envelope.epk, 'base64url'));
  const key = crypto.createHash('sha256').update(shared).digest();
  const ciphertext = Buffer.from(envelope.ct, 'base64url');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(envelope.iv, 'base64url'));
  decipher.setAuthTag(ciphertext.subarray(-16));
  return JSON.parse(Buffer.concat([decipher.update(ciphertext.subarray(0, -16)), decipher.final()]).toString('utf8'));
}
function allowedEndpoint(value) {
  const url = new URL(value);
  const hosts = ['fcm.googleapis.com', 'updates.push.services.mozilla.com', 'web.push.apple.com',
    'notify.windows.com', 'push.microsoft.com'];
  return url.protocol === 'https:' && !url.username && !url.password && !url.port &&
    hosts.some(host => url.hostname === host || url.hostname.endsWith('.' + host));
}
async function send(code, privateKeys) {
  const subscription = decrypt(code, privateKeys);
  if (!allowedEndpoint(subscription.endpoint)) throw new Error('Unrecognized push service endpoint');
  const endpoint = new URL(subscription.endpoint);
  const signingKey = crypto.createPrivateKey({ key: privateKeys.vapid, format: 'jwk' });
  const publicKey = crypto.createPublicKey(signingKey).export({ format: 'jwk' });
  const publicBytes = Buffer.concat([Buffer.from([4]), Buffer.from(publicKey.x, 'base64url'), Buffer.from(publicKey.y, 'base64url')]).toString('base64url');
  const header = Buffer.from(JSON.stringify({ typ: 'JWT', alg: 'ES256' })).toString('base64url');
  const payload = Buffer.from(JSON.stringify({ aud: endpoint.origin, exp: Math.floor(Date.now() / 1000) + 3600,
    sub: 'https://github.com/drpack/weather-street' })).toString('base64url');
  const signature = crypto.sign('sha256', Buffer.from(header + '.' + payload), { key: signingKey, dsaEncoding: 'ieee-p1363' }).toString('base64url');
  // An empty push triggers the fixed test message in the service worker.
  const response = await fetch(endpoint, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(20000),
    headers: { Authorization: 'vapid t=' + header + '.' + payload + '.' + signature + ', k=' + publicBytes,
      TTL: '3600', Urgency: 'high' } });
  if (!response.ok) throw new Error('Push service returned HTTP ' + response.status);
  console.log('Push service accepted the test notification (HTTP ' + response.status + ').');
}
module.exports = { decrypt, allowedEndpoint, send };
if (require.main === module) {
  const code = process.env.PUSH_SUBSCRIPTION_CODE || process.argv[2] ||
    (fs.existsSync(path.join(root, '.push-private', 'subscription-code.txt'))
      ? fs.readFileSync(path.join(root, '.push-private', 'subscription-code.txt'), 'utf8') : '');
  if (!code) { console.error('Provide PUSH_SUBSCRIPTION_CODE or .push-private/subscription-code.txt.'); process.exitCode = 1; }
  else send(code, keys()).catch(error => { console.error('Test push failed:', error.message); process.exitCode = 1; });
}
