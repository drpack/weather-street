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
const framing = source.slice(source.indexOf('function fitCamera()'), source.indexOf('function updateFramingBounds()'));
const context = {
  THREE, baseBounds, framingBounds: baseBounds, viewportAspect: 1,
  state: { root: { position: new THREE.Vector3() } },
  camera: new THREE.OrthographicCamera(-1, 1, 1, -1, 0.05, 100),
};
vm.runInNewContext(`${framing}\nthis.fitCamera = fitCamera;`, context);
for (const aspect of [9 / 20, 393 / 873, 0.32, 1, 16 / 9]) {
  context.viewportAspect = aspect;
  context.fitCamera();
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
