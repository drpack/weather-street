// Only the encrypted subscription code is displayed for the test sender.
function decodePushKey(value) {
  const base = value.replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(base + '='.repeat((4 - base.length % 4) % 4)), c => c.charCodeAt(0));
}
function encodePushBytes(value) {
  return btoa(String.fromCharCode(...new Uint8Array(value))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
async function encryptPushSubscription(subscription, publicKey, cryptoImpl = globalThis.crypto) {
  const subtle = cryptoImpl.subtle;
  const recipient = await subtle.importKey('raw', decodePushKey(publicKey), { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const ephemeral = await subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const shared = await subtle.deriveBits({ name: 'ECDH', public: recipient }, ephemeral.privateKey, 256);
  const digest = await subtle.digest('SHA-256', shared);
  const key = await subtle.importKey('raw', digest, 'AES-GCM', false, ['encrypt']);
  const iv = cryptoImpl.getRandomValues(new Uint8Array(12));
  const plaintext = new TextEncoder().encode(JSON.stringify(subscription));
  const ct = await subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext);
  const epk = await subtle.exportKey('raw', ephemeral.publicKey);
  const envelope = { v: 1, epk: encodePushBytes(epk), iv: encodePushBytes(iv), ct: encodePushBytes(ct) };
  return encodePushBytes(new TextEncoder().encode(JSON.stringify(envelope)));
}
if (typeof module !== 'undefined' && module.exports) module.exports = { encryptPushSubscription };
if (typeof document !== 'undefined') {
  const button = document.getElementById('pushTestBtn');
  const status = document.getElementById('pushStatus');
  const panel = document.getElementById('pushPanel');
  const code = document.getElementById('pushCode');
  const copy = document.getElementById('pushCopy');
  button.addEventListener('click', async () => {
    panel.hidden = true;
    if (!window.isSecureContext || !('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) {
      status.textContent = 'Этот браузер не поддерживает push здесь. Откройте сайт по HTTPS в поддерживаемом браузере.';
      return;
    }
    button.disabled = true;
    try {
      const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
      if (permission !== 'granted') throw new Error('Разрешите уведомления в настройках сайта и попробуйте снова.');
      const config = window.WeatherStreetPushConfig;
      if (!config) throw new Error('Не найдена конфигурация push.');
      const registration = await navigator.serviceWorker.register('./service-worker.js?v=123', { updateViaCache: 'none' });
      await navigator.serviceWorker.ready;
      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true, applicationServerKey: decodePushKey(config.vapidPublicKey)
      });
      code.value = await encryptPushSubscription(subscription.toJSON(), config.encryptionPublicKey);
      panel.hidden = false;
      status.textContent = 'Подписка готова. Скопируйте зашифрованный код и пришлите его в чат для отправки теста.';
    } catch (error) {
      status.textContent = 'Не удалось подготовить push: ' + (error.message || 'неизвестная ошибка');
    } finally { button.disabled = false; }
  });
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(code.value);
      status.textContent = 'Код скопирован. Пришлите его в чат.';
    } catch {
      code.focus(); code.select();
      status.textContent = 'Код выделен. Скопируйте его вручную.';
    }
  });
}
