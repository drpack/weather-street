const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const THREE = require('../vendor/three/three.min.js');
const bytes = fs.readFileSync('dist/assets/wardrobe-v7/thermalTop-v83.glb');
const jsonLength = bytes.readUInt32LE(12);
const document = JSON.parse(bytes.subarray(20, 20 + jsonLength));
const binary = bytes.subarray(28 + jsonLength);
function attribute(id) {
  const a = document.accessors[id], view = document.bufferViews[a.bufferView];
  const width = a.type === 'VEC3' ? 3 : 1;
  const size = a.componentType === 5123 ? 2 : 4;
  const start = (view.byteOffset || 0) + (a.byteOffset || 0), stride = view.byteStride || width * size;
  const values = [];
  for (let i = 0; i < a.count; i++) for (let k = 0; k < width; k++) {
    const offset = start + i * stride + k * size;
    values.push(a.componentType === 5126 ? binary.readFloatLE(offset) :
      size === 2 ? binary.readUInt16LE(offset) : binary.readUInt32LE(offset));
  }
  return { values, width };
}
const primitive = document.meshes[0].primitives[0];
const positions = attribute(primitive.attributes.POSITION).values;
const indices = attribute(primitive.indices).values;
const full = new THREE.BufferGeometry();
full.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
full.setIndex(indices);
const mesh = new THREE.Mesh(full);
const source = fs.readFileSync('avatar3d.js', 'utf8');
const start = source.indexOf('function thermalSleevesOnly(');
const end = source.indexOf('function applyItems(', start);
const context = vm.createContext({ THREE, thermalGeometry: new WeakMap() });
vm.runInContext(source.slice(start, end), context);
context.thermalSleevesOnly(mesh, true);
const sleeves = mesh.geometry, p = sleeves.attributes.position, ix = sleeves.index;
assert(ix.count > 300 && ix.count < full.index.count);
let left = 0, right = 0;
for (let i = 0; i < ix.count; i += 3) {
  const a = ix.getX(i), b = ix.getX(i + 1), c = ix.getX(i + 2);
  const x = (p.getX(a) + p.getX(b) + p.getX(c)) / 3;
  const y = (p.getY(a) + p.getY(b) + p.getY(c)) / 3;
  assert(y < 1.42);
  if (y < 1.30) assert(Math.abs(x) > 0.17, 'torso must remain hidden');
  if (x < 0) left++; else right++;
}
assert(left > 100 && right > 100);
context.thermalSleevesOnly(mesh, false);
assert.equal(mesh.geometry, full);
if (process.argv[2] === '--export') {
  const raw = Buffer.alloc(ix.count * 4);
  for (let i = 0; i < ix.count; i++) raw.writeUInt32LE(ix.getX(i), i * 4);
  const offset = Math.ceil(binary.length / 4) * 4;
  document.bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: raw.length, target: 34963 });
  document.accessors.push({ bufferView: document.bufferViews.length - 1, componentType: 5125, count: ix.count, type: 'SCALAR' });
  primitive.indices = document.accessors.length - 1;
  document.buffers[0].byteLength = offset + raw.length;
  const json = Buffer.from(JSON.stringify(document));
  const padded = Buffer.alloc(Math.ceil(json.length / 4) * 4, 0x20); json.copy(padded);
  const bin = Buffer.concat([binary, Buffer.alloc(offset - binary.length), raw]);
  const header = Buffer.alloc(20);
  header.writeUInt32LE(0x46546c67, 0); header.writeUInt32LE(2, 4);
  header.writeUInt32LE(28 + padded.length + bin.length, 8);
  header.writeUInt32LE(padded.length, 12); header.writeUInt32LE(0x4e4f534a, 16);
  const binHeader = Buffer.alloc(8); binHeader.writeUInt32LE(bin.length); binHeader.writeUInt32LE(0x004e4942, 4);
  fs.writeFileSync('tmp/thermal-sleeves.glb', Buffer.concat([header, padded, binHeader, bin]));
}
console.log('Thermal sleeve geometry passed for both arms.');
