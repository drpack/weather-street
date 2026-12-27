const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const THREE = require('../vendor/three/three.min.js');

// Exercise the production framing function against the actual reference mesh.
const glb = fs.readFileSync('assets/avatar-meshy-best-version.glb');
const jsonLength = glb.readUInt32LE(12);
const gltf = JSON.parse(glb.subarray(20, 20 + jsonLength));
const accessor = gltf.accessors[gltf.meshes[0].primitives[0].attributes.POSITION];
const view = gltf.bufferViews[accessor.bufferView];
const offset = 20 + jsonLength + 8 + (view.byteOffset || 0) + (accessor.byteOffset || 0);
const stride = view.byteStride || 12;
const points = Array.from({ length: accessor.count }, (_, i) => new THREE.Vector3(
  ...[0, 1, 2].map(k => glb.readFloatLE(offset + i * stride + k * 4))));
const baseBounds = new THREE.Box3().setFromPoints(points);
const source = fs.readFileSync('avatar3d.js', 'utf8');
const framing = source.slice(source.indexOf('function fitCamera()'), source.indexOf('function addWearable('));
const context = {
  THREE, baseBounds, framingBounds: null, viewportAspect: 1,
  state: { root: { position: new THREE.Vector3() } },
  camera: new THREE.OrthographicCamera(-1, 1, 1, -1, 0.05, 100),
};
vm.runInNewContext(`${framing}\nthis.fitCamera = fitCamera; this.updateFramingBounds = updateFramingBounds;`, context);
context.updateFramingBounds();
// Test the actual hat bounds, including their glTF node transforms.
for (const path of ['assets/wardrobe-v82/thinHat.glb', 'assets/wardrobe-v82/thickHat.glb', 'assets/wardrobe-v77/cap.glb']) {
  const data = fs.readFileSync(path), length = data.readUInt32LE(12);
  const model = JSON.parse(data.subarray(20, 20 + length));
  function visit(index, parent) {
    const node = model.nodes[index];
    const matrix = node.matrix ? new THREE.Matrix4().fromArray(node.matrix) : new THREE.Matrix4().compose(
      new THREE.Vector3(...(node.translation || [0, 0, 0])), new THREE.Quaternion(...(node.rotation || [0, 0, 0, 1])),
      new THREE.Vector3(...(node.scale || [1, 1, 1])));
    matrix.premultiply(parent);
    if (node.mesh !== undefined) for (const primitive of model.meshes[node.mesh].primitives) {
      const position = model.accessors[primitive.attributes.POSITION];
      for (const x of [position.min[0], position.max[0]]) for (const y of [position.min[1], position.max[1]])
        for (const z of [position.min[2], position.max[2]]) points.push(new THREE.Vector3(x, y, z).applyMatrix4(matrix));
    }
    for (const child of node.children || []) visit(child, matrix);
  }
  for (const node of model.scenes[model.scene || 0].nodes) visit(node, new THREE.Matrix4());
}
const applyItems = source.slice(source.indexOf('function applyItems('), source.indexOf('function updateUnderwearCover('));
assert.ok(!applyItems.includes('updateFramingBounds') && !applyItems.includes('fitCamera'), 'Clothing must not reframe the camera');
for (const aspect of [9 / 20, 393 / 873, 0.32, 1, 16 / 9]) {
  context.viewportAspect = aspect;
  context.fitCamera();
  const scale = context.camera.top, position = context.camera.position.clone();
  context.updateFramingBounds();
  assert.equal(context.camera.top, scale, 'Camera scale changed');
  assert.ok(context.camera.position.equals(position), 'Camera position changed');
  context.camera.updateMatrixWorld(true);
  for (let angle = 0; angle < 360; angle += 10) {
    const rotation = new THREE.Matrix4().makeRotationY(angle * Math.PI / 180);
    const point = new THREE.Vector3();
    for (const vertex of points) {
      point.copy(vertex).applyMatrix4(rotation).project(context.camera);
      assert.ok(Math.abs(point.x) < 1 && Math.abs(point.y) < 1, `Clipped at ${aspect}, ${angle}°`);
    }
  }
}
console.log('Avatar framing passed for five viewports and 36 angles.');
