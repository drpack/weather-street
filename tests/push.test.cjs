const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { encryptPushSubscription } = require('../push-client.js');
const { decrypt, allowedEndpoint, send } = require('../scripts/send-test-push.cjs');
function pair() {
  const { privateKey, publicKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const pub = publicKey.export({ format: 'jwk' });
  return { private: privateKey.export({ format: 'jwk' }),
    public: Buffer.concat([Buffer.from([4]), Buffer.from(pub.x, 'base64url'), Buffer.from(pub.y, 'base64url')]).toString('base64url') };
}
(async () => {
  const vapid = pair(), encryption = pair();
  const keys = { vapid: vapid.private, encryption: encryption.private };
  const subscription = { endpoint: 'https://fcm.googleapis.com/fcm/send/test', keys: { auth: 'example', p256dh: 'example' } };
  const code = await encryptPushSubscription(subscription, encryption.public, crypto.webcrypto);
  assert.deepEqual(decrypt(code, keys), subscription);
  assert(!Buffer.from(code, 'base64url').toString().includes(subscription.endpoint));
  assert.equal(allowedEndpoint('https://fcm.googleapis.com.evil.example/test'), false);
  assert.equal(allowedEndpoint('http://fcm.googleapis.com/test'), false);
  const originalFetch = global.fetch;
  global.fetch = async (url, options) => {
    assert.equal(url.origin, 'https://fcm.googleapis.com');
    const token = options.headers.Authorization.match(/t=([^,]+)/)[1];
    const [header, payload, signature] = token.split('.');
    assert.equal(JSON.parse(Buffer.from(payload, 'base64url')).aud, url.origin);
    const publicKey = crypto.createPublicKey({ key: vapid.private, format: 'jwk' });
    assert(crypto.verify('sha256', Buffer.from(header + '.' + payload),
      { key: publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(signature, 'base64url')));
    return { ok: true, status: 201 };
  };
  try { await send(code, keys); } finally { global.fetch = originalFetch; }
  console.log('Push encryption and signing tests passed.');
})().catch(error => { console.error(error); process.exitCode = 1; });
