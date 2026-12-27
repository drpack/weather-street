// Reuse unchanged ZIP entry payloads from the published base APK.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const hash = data => crypto.createHash('sha256').update(data).digest('hex');
function entries(data) {
  let end = data.length - 22;
  for (; end >= Math.max(0, data.length - 65557); end--) {
    if (data.readUInt32LE(end) === 0x06054b50 && end + 22 + data.readUInt16LE(end + 20) === data.length) break;
  }
  if (end < 0 || data.readUInt32LE(end) !== 0x06054b50) throw new Error('ZIP directory missing');
  let pos = data.readUInt32LE(end + 16);
  const count = data.readUInt16LE(end + 10), result = new Map();
  for (let i = 0; i < count; i++) {
    if (data.readUInt32LE(pos) !== 0x02014b50) throw new Error('Invalid ZIP entry');
    const size = data.readUInt32LE(pos + 20), nameLen = data.readUInt16LE(pos + 28);
    const extra = data.readUInt16LE(pos + 30), comment = data.readUInt16LE(pos + 32);
    const local = data.readUInt32LE(pos + 42), name = data.toString('utf8', pos + 46, pos + 46 + nameLen);
    if (data.readUInt32LE(local) !== 0x04034b50) throw new Error('Invalid local ZIP header');
    const offset = local + 30 + data.readUInt16LE(local + 26) + data.readUInt16LE(local + 28);
    result.set(name, { offset, size });
    pos += 46 + nameLen + extra + comment;
  }
  return result;
}
function makeDelta(base, target) {
  const old = entries(base), next = entries(target), matches = [];
  for (const [name, entry] of next) {
    const previous = old.get(name);
    if (!previous || !entry.size || previous.size !== entry.size) continue;
    if (base.subarray(previous.offset, previous.offset + previous.size)
      .equals(target.subarray(entry.offset, entry.offset + entry.size)))
      matches.push({ to: entry.offset, from: previous.offset, size: entry.size });
  }
  matches.sort((a, b) => a.to - b.to);
  const ops = [], literals = [];
  let cursor = 0, literalOffset = 0;
  function literal(end) {
    if (end === cursor) return;
    const piece = target.subarray(cursor, end);
    ops.push(['literal', literalOffset, piece.length]); literals.push(piece);
    literalOffset += piece.length; cursor = end;
  }
  for (const m of matches) {
    if (m.to < cursor) throw new Error('Overlapping ZIP entries');
    literal(m.to); ops.push(['base', m.from, m.size]); cursor += m.size;
  }
  literal(target.length);
  return { manifest: { baseSha256: hash(base), bytes: target.length, sha256: hash(target), ops },
    data: Buffer.concat(literals) };
}
function applyDelta(base, manifest, data) {
  if (hash(base) !== manifest.baseSha256) throw new Error('APK base checksum mismatch');
  const chunks = manifest.ops.map(([kind, offset, size]) => {
    if (!['base', 'literal'].includes(kind)) throw new Error('Invalid delta operation');
    const source = kind === 'base' ? base : data;
    if (offset < 0 || size < 0 || offset + size > source.length) throw new Error('Invalid delta range');
    return source.subarray(offset, offset + size);
  });
  const apk = Buffer.concat(chunks);
  if (apk.length !== manifest.bytes || hash(apk) !== manifest.sha256) throw new Error('APK delta checksum mismatch');
  return apk;
}
function readBase(root) {
  const dir = path.join(root, 'downloads', 'apk-parts');
  const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
  const base = Buffer.concat(manifest.parts.map(name => {
    if (!/^apk-\d{3}\.part$/.test(name)) throw new Error('Invalid APK part name');
    return fs.readFileSync(path.join(dir, name));
  }));
  if (base.length !== manifest.bytes || hash(base) !== manifest.sha256) throw new Error('Invalid base APK');
  return base;
}
module.exports = { makeDelta, applyDelta, readBase };
if (require.main === module) {
  const root = path.resolve(__dirname, '..'), target = fs.readFileSync(process.argv[2]);
  const base = readBase(root), delta = makeDelta(base, target);
  if (!applyDelta(base, delta.manifest, delta.data).equals(target)) throw new Error('Delta verification failed');
  const out = path.join(root, 'downloads', 'apk-delta');
  fs.mkdirSync(out, { recursive: true });
  delta.manifest.payloadParts = [];
  const partSize = 512 * 1024;
  for (let offset = 0, index = 0; offset < delta.data.length; offset += partSize, index++) {
    const name = 'payload-' + String(index).padStart(3, '0') + '.bin';
    fs.writeFileSync(path.join(out, name), delta.data.subarray(offset, offset + partSize));
    delta.manifest.payloadParts.push(name);
  }
  fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(delta.manifest) + '\n');
  console.log('Verified APK delta:', delta.data.length, 'literal bytes;', delta.manifest.ops.length, 'operations.');
}
