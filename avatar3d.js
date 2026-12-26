(() => {
  const THREE = window.THREE;

  function create(canvas, fallback, options = {}) {
    if (!THREE?.GLTFLoader) throw new Error('Three.js and GLTFLoader are not available.');

    const stage = canvas.parentElement;
    const scene = new THREE.Scene();
    // Orthographic framing keeps the character the same size throughout a turn.
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.05, 100);
    let viewportAspect = 1;
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setClearColor(0x000000, 0);
    renderer.localClippingEnabled = true;
    scene.add(new THREE.HemisphereLight(0xffffff, 0x777777, 1.8));
    const key = new THREE.DirectionalLight(0xffffff, 2.1);
    key.position.set(-2.8, 3.8, 3.8);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xffffff, 0.7);
    fill.position.set(3.2, 1.8, 2.4);
    scene.add(fill);

    const loader = new THREE.GLTFLoader();
    const loadStatus = document.createElement('div');
    loadStatus.className = 'avatar-load-status';
    loadStatus.setAttribute('role', 'status');
    stage.appendChild(loadStatus);
    let statusKey = '';
    function showLoadStatus(key, message, retry) {
      statusKey = key;
      loadStatus.replaceChildren(document.createTextNode(message));
      if (retry) {
        const button = document.createElement('button');
        button.type = 'button'; button.textContent = 'Повторить';
        button.addEventListener('click', retry, { once: true });
        loadStatus.appendChild(button);
      }
      loadStatus.hidden = false;
    }
    function clearLoadStatus(key) {
      if (statusKey === key) { loadStatus.hidden = true; statusKey = ''; }
    }
    function loadWithRetry(url, key, label, onLoad, onFailure) {
      const attempt = (number) => loader.load(url, (gltf) => {
        clearLoadStatus(key); onLoad(gltf);
      }, undefined, () => {
        if (number < 3) {
          showLoadStatus(key, `${label} не загрузилась. Повтор ${number + 1} из 3…`);
          setTimeout(() => attempt(number + 1), number * 1500);
        } else {
          onFailure?.();
          showLoadStatus(key, `${label} не загрузилась. `, () => {
            showLoadStatus(key, `Загружаю: ${label}…`);
            attempt(1);
          });
        }
      });
      attempt(1);
    }
    const wearables = new Map();
    const thermalGeometry = new WeakMap();
    const updatedKinds = new Set(['cap', 'hoodie', 'lightJacket', 'longShirt', 'shorts', 'shortShirt', 'sportsPants', 'sweatshirt', 'tee', 'thermalBottom', 'thermalTop', 'thickHat', 'thickJeans', 'thinHat', 'winterJacket', 'shoes', 'waterproofShoes', 'boots', 'thinGloves', 'thickGloves', 'scarf', 'midJacket', 'thinJeans', 'spikes']);
    const fitted82 = new Set(['hoodie', 'longShirt', 'shorts', 'shortShirt', 'sweatshirt', 'tee', 'thermalTop', 'thickHat', 'thickJeans', 'thinHat', 'winterJacket', 'shoes', 'waterproofShoes', 'boots', 'midJacket', 'thinJeans', 'spikes']);
    const fitted83 = new Set(['thermalTop', 'longShirt', 'sweatshirt', 'hoodie', 'midJacket', 'thinJeans', 'thickJeans', 'shoes', 'waterproofShoes', 'boots', 'spikes']);
    const shoeKinds = new Set(['shoes', 'waterproofShoes', 'boots']);
    const accessoryKinds = new Set(['thinGloves', 'thickGloves', 'scarf']);
    const requestedWearables = new Set();
    const requestedWardrobes = new Set();
    const assetQueue = [];
    let activeAssetLoads = 0;
    function drainAssetQueue() {
      while (activeAssetLoads < 3 && assetQueue.length) {
        const start = assetQueue.shift();
        activeAssetLoads++;
        start();
      }
    }
    function loadClothingAsset(url, key, label, onLoad, onFailure) {
      assetQueue.push(() => {
        let finished = false;
        const finish = () => {
          if (finished) return;
          finished = true;
          activeAssetLoads--;
          drainAssetQueue();
        };
        loadWithRetry(url, key, label, gltf => {
          try { onLoad(gltf); } finally { finish(); }
        }, () => {
          try { onFailure?.(); } finally { finish(); }
        });
      });
      drainAssetQueue();
    }
    const clippedWearables = new WeakMap();
    const fittedSockGeometry = new WeakMap();
    const avatarFootMaterials = new Set();
    let hideCoveredFeet = false;
    const tuckedShirts = new WeakMap();
      const state = { root: new THREE.Group(), bones: {}, rotation: 0, startX: 0, startRotation: 0, dragging: false, baseLoaded: false, wardrobeLoads: 0, underwearWorn: false, underwearMaterials: [], underwearBlend: null, footMeshes: [] };
    let baseBounds = null;
    let framingBounds = null;
    const aliases = { shirt: 'longShirt', pants: 'sportsPants', jacket: 'midJacket' };
    const wearableKinds = ['thermalBottom', 'thermalTop', 'waterproofShoes', 'shortShirt', 'longShirt', 'sweatshirt', 'lightJacket', 'midJacket', 'winterJacket', 'thinJeans', 'thickJeans', 'sportsPants', 'shortSocks', 'longSocks', 'thinGloves', 'thickGloves', 'thinHat', 'thickHat', 'underwear', 'shorts', 'shoes', 'boots', 'tee', 'jeans', 'hoodie', 'cap', 'scarf', 'spikes'];

    let lastWidth = 0, lastHeight = 0;
    function resize() {
      const width = Math.max(1, stage.clientWidth);
      const height = Math.max(1, stage.clientHeight);
      if (width === lastWidth && height === lastHeight) return;
      lastWidth = width;
      lastHeight = height;
      viewportAspect = width / height;
      renderer.setSize(width, height, false);
      fitCamera();
      if (state.baseLoaded) renderer.render(scene, camera);
    }

    function fitCamera() {
      if (!baseBounds) return;
      const bounds = framingBounds || baseBounds;
      const size = bounds.getSize(new THREE.Vector3());
      const center = bounds.getCenter(new THREE.Vector3());
      // Fit the swept width for every yaw angle. The vertical scale stays
      // constant while dragging, with a small margin for idle motion.
      const pivot = state.root.position;
      const radius = Math.max(...[bounds.min.x, bounds.max.x].flatMap(x =>
        [bounds.min.z, bounds.max.z].map(z => Math.hypot(x - pivot.x, z - pivot.z))));
      center.x = pivot.x;
      center.z = pivot.z;
      const halfHeight = Math.max(size.y / (2 * 0.96), radius / (viewportAspect * 0.96));
      const halfWidth = halfHeight * viewportAspect;
      camera.left = -halfWidth;
      camera.right = halfWidth;
      camera.top = halfHeight;
      camera.bottom = -halfHeight;
      camera.updateProjectionMatrix();
      camera.position.set(center.x, center.y, center.z + 10);
      camera.lookAt(center);
    }

    function updateFramingBounds() {
      if (!baseBounds) return;
      framingBounds = baseBounds.clone();
      state.root.updateMatrixWorld(true);
      const toRoot = new THREE.Matrix4().copy(state.root.matrixWorld).invert();
      const transform = new THREE.Matrix4();
      const box = new THREE.Box3();
      for (const objects of wearables.values()) for (const object of objects) {
        if (!object.visible) continue;
        object.traverseVisible(part => {
          if (!part.isMesh || !part.geometry) return;
          if (!part.geometry.boundingBox) part.geometry.computeBoundingBox();
          if (!part.geometry.boundingBox) return;
          transform.multiplyMatrices(toRoot, part.matrixWorld);
          box.copy(part.geometry.boundingBox).applyMatrix4(transform);
          framingBounds.union(box);
        });
      }
      fitCamera();
    }

    function addWearable(kind, object) {
      if (!wearables.has(kind)) wearables.set(kind, new Set());
      wearables.get(kind).add(object);
    }

    function getWearableKind(name) {
      const normalized = String(name || '').replace(/[^a-z0-9]/gi, '');
      const match = normalized.match(/^Avatar(?:Top|Bottom|Footwear|Slot)(.+)$/i);
      if (!match) return null;
      const suffix = match[1].toLowerCase();
      return wearableKinds.find((kind) => suffix.startsWith(kind.toLowerCase())) || null;
    }

    function isDuplicateBodyOrHair(name) {
      const normalized = String(name || '').replace(/[^a-z0-9]/gi, '');
      return /^Avatar(?:Body|Hair)/i.test(normalized);
    }

    function hasWearableAncestor(object) {
      let parent = object.parent;
      while (parent) {
        if (getWearableKind(parent.name)) return true;
        parent = parent.parent;
      }
      return false;
    }

    function loadUpdatedWearable(kind) {
      if (!updatedKinds.has(kind) || requestedWearables.has(kind)) return;
      requestedWearables.add(kind);
      const version = fitted83.has(kind) ? 83 : fitted82.has(kind) ? 82 : accessoryKinds.has(kind) ? 81 : shoeKinds.has(kind) ? 78 : 77;
      const url = ['midJacket', 'thickJeans'].includes(kind)
        ? `./assets/wardrobe-v86/${kind}.glb?v=91`
        : `./assets/wardrobe-v7/${kind}-v${version}.glb?v=91`;
      loadClothingAsset(url, kind, 'Одежда', (gltf) => {
        requestedWearables.add(kind);
        if (['shorts', 'sportsPants', 'shortShirt', 'thickJeans', 'thickGloves'].includes(kind)) {
          try { colorCotton(gltf.scene, kind); }
          catch (error) { console.warn('Could not recolor garment texture', error); }
        }
        gltf.scene.visible = false;
        addWearable(kind, gltf.scene);
        state.root.add(gltf.scene);
        applyItems(state.active || []);
      }, () => { requestedWearables.delete(kind); });
    }

    function colorCotton(root, kind) {
      const textures = new Map();
      root.traverse(part => {
        if (!part.isMesh || !part.material) return;
        const tint = original => {
          const material = original.clone();
          const map = original.map;
          if (map?.image?.width && map?.image?.height) {
            if (!textures.has(map)) {
              const canvas = document.createElement('canvas');
              canvas.width = map.image.width; canvas.height = map.image.height;
              const ctx = canvas.getContext('2d');
              ctx.drawImage(map.image, 0, 0);
              const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
              const data = pixels.data;
              for (let i = 0; i < data.length; i += 4) {
                const l = data[i] * 0.2126 + data[i + 1] * 0.7152 + data[i + 2] * 0.0722;
                if (kind === 'shorts') {
                  data[i] = 34 + l * 0.48; data[i + 1] = 43 + l * 0.53; data[i + 2] = 28 + l * 0.40;
                } else if (kind === 'shortShirt') {
                  data[i] = 12 + l * 0.28; data[i + 1] = 30 + l * 0.38; data[i + 2] = 35 + l * 0.40;
                } else if (kind === 'thickJeans') {
                  data[i] = 9 + l * 0.66; data[i + 1] = 18 + l * 0.70; data[i + 2] = 29 + l * 0.77;
                } else if (kind === 'thickGloves') {
                  const x = (i / 4) % canvas.width, y = Math.floor(i / 4 / canvas.width);
                  const knit = 0.80 + 0.23 * Math.cos(x * Math.PI / 12 + 0.8 * Math.sin(y * Math.PI / 8));
                  data[i] *= knit; data[i + 1] *= knit; data[i + 2] *= knit;
                } else {
                  data[i] = 17 + l * 0.43; data[i + 1] = 21 + l * 0.45; data[i + 2] = 26 + l * 0.48;
                }
              }
              ctx.putImageData(pixels, 0, 0);
              const colored = new THREE.CanvasTexture(canvas);
              colored.flipY = map.flipY; colored.encoding = map.encoding;
              colored.wrapS = map.wrapS; colored.wrapT = map.wrapT;
              colored.repeat.copy(map.repeat); colored.offset.copy(map.offset);
              textures.set(map, colored);
            }
            material.map = textures.get(map);
            material.color?.setHex(0xffffff);
          } else if (kind === 'shorts') {
            material.color?.setHex(0x606b4c);
          }
          material.roughness = 0.92; material.metalness = 0;
          return material;
        };
        part.material = Array.isArray(part.material) ? part.material.map(tint) : tint(part.material);
      });
    }

    function clipBottomUnderTop(object, height, floor = null) {
      let entry = clippedWearables.get(object);
      if (!entry) {
        const materials = [];
        object.traverse(part => {
          if (!part.isMesh || !part.material) return;
          const clone = material => {
            const copy = material.clone();
            materials.push(copy);
            return copy;
          };
          part.material = Array.isArray(part.material) ? part.material.map(clone) : clone(part.material);
        });
        entry = { materials, height: undefined };
        clippedWearables.set(object, entry);
      }
      if (entry.height === height && entry.floor === floor) return;
      entry.height = height;
      entry.floor = floor;
      const planes = [];
      if (height != null) planes.push(new THREE.Plane(new THREE.Vector3(0, -1, 0), height));
      if (floor != null) planes.push(new THREE.Plane(new THREE.Vector3(0, 1, 0), -floor));
      for (const material of entry.materials) {
        material.clippingPlanes = planes.length ? planes : null;
        material.needsUpdate = true;
      }
    }

    // Keep the entire sock visible inside the open parts of a shoe. The
    // original foot is slightly wider than the fitted footwear, so draw a
    // narrower copy under the shoe and blend back to the original at the ankle.
    function fitSockInsideFootwear(object, footwear) {
      state.root.updateWorldMatrix(true, true);
      const rootInverse = new THREE.Matrix4().copy(state.root.matrixWorld).invert();
      object.traverse(part => {
        if (!part.isMesh || !part.geometry?.attributes?.position || part.isSkinnedMesh) return;
        let entry = fittedSockGeometry.get(part);
        if (!entry) {
          entry = { original: part.geometry, fitted: new Map() };
          fittedSockGeometry.set(part, entry);
        }
        if (!footwear) {
          part.geometry = entry.original;
          return;
        }
        if (!entry.fitted.has(footwear)) {
          const geometry = entry.original.clone();
          const positions = geometry.attributes.position;
          const toRoot = new THREE.Matrix4().multiplyMatrices(rootInverse, part.matrixWorld);
          const toLocal = toRoot.clone().invert();
          const point = new THREE.Vector3();
          const upper = footwear === 'boots' ? 0.24 : 0.16;
          for (let i = 0; i < positions.count; i++) {
            point.fromBufferAttribute(positions, i).applyMatrix4(toRoot);
            const t = THREE.MathUtils.clamp((point.y - 0.055) / (upper - 0.055), 0, 1);
            const weight = 1 - t * t * (3 - 2 * t);
            const centerX = point.x < 0 ? -0.105 : 0.105;
            point.x = centerX + (point.x - centerX) * (1 - 0.20 * weight);
            point.z = 0.02 + (point.z - 0.02) * (1 - 0.15 * weight);
            point.y += 0.012 * weight * (1 - THREE.MathUtils.clamp((point.y + 0.012) / 0.05, 0, 1));
            point.applyMatrix4(toLocal);
            positions.setXYZ(i, point.x, point.y, point.z);
          }
          positions.needsUpdate = true;
          geometry.computeBoundingBox();
          geometry.computeBoundingSphere();
          entry.fitted.set(footwear, geometry);
        }
        part.geometry = entry.fitted.get(footwear);
      });
    }

    function setCoveredFeetHidden(hidden) {
      if (hideCoveredFeet === hidden) return;
      hideCoveredFeet = hidden;
      const planes = hidden ? [new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.105)] : null;
      for (const material of avatarFootMaterials) {
        material.clippingPlanes = planes;
        material.needsUpdate = true;
      }
    }

    function tuckShirtAtWaist(object, tucked) {
      let materials = tuckedShirts.get(object);
      if (!materials) {
        materials = [];
        object.traverse(part => {
          if (!part.isMesh || !part.material) return;
          const clone = material => {
            const copy = material.clone();
            materials.push(copy);
            return copy;
          };
          part.material = Array.isArray(part.material) ? part.material.map(clone) : clone(part.material);
        });
        tuckedShirts.set(object, materials);
      }
      const planes = tucked ? [new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.095)] : null;
      for (const material of materials) {
        material.clippingPlanes = planes;
        material.needsUpdate = true;
      }
    }

    // The fitted thermal top and tee share a torso surface. Keep only the
    // thermal sleeves under short sleeves, using connected components below
    // the armpits to distinguish arms from the torso on the fitted mesh.
    function thermalSleevesOnly(object, sleevesOnly) {
      object.traverse(part => {
        if (!part.isMesh || !part.geometry?.attributes?.position) return;
        let entry = thermalGeometry.get(part);
        if (!entry) {
          entry = { full: part.geometry, sleeves: null };
          thermalGeometry.set(part, entry);
        }
        if (!sleevesOnly) { part.geometry = entry.full; return; }
        if (!entry.sleeves) {
          const source = entry.full, pos = source.attributes.position;
          const index = source.index;
          if (!index) return;
          const keys = [], parents = new Map();
          for (let i = 0; i < pos.count; i++) {
            keys.push([pos.getX(i), pos.getY(i), pos.getZ(i)].map(v => Math.round(v * 100000)).join(','));
          }
          function root(key) {
            if (!parents.has(key)) parents.set(key, key);
            let r = key;
            while (parents.get(r) !== r) r = parents.get(r);
            while (parents.get(key) !== key) { const next = parents.get(key); parents.set(key, r); key = next; }
            return r;
          }
          function join(a, b) { parents.set(root(a), root(b)); }
          for (let i = 0; i < index.count; i += 3) {
            const a = index.getX(i), b = index.getX(i + 1), c = index.getX(i + 2);
            if (Math.max(pos.getY(a), pos.getY(b), pos.getY(c)) >= 1.32) continue;
            join(keys[a], keys[b]); join(keys[b], keys[c]);
          }
          const components = new Map();
          for (let i = 0; i < pos.count; i++) {
            if (!parents.has(keys[i])) continue;
            const r = root(keys[i]), value = components.get(r) || { x: 0, count: 0 };
            value.x += pos.getX(i); value.count++; components.set(r, value);
          }
          const arms = new Set([...components].filter(([, c]) => c.count > 30 && Math.abs(c.x / c.count) > 0.16).map(([r]) => r));
          const kept = [];
          for (let i = 0; i < index.count; i += 3) {
            const a = index.getX(i), b = index.getX(i + 1), c = index.getX(i + 2);
            const y = (pos.getY(a) + pos.getY(b) + pos.getY(c)) / 3;
            const x = (pos.getX(a) + pos.getX(b) + pos.getX(c)) / 3;
            const armBelow = [a, b, c].some(v => parents.has(keys[v]) && arms.has(root(keys[v])));
            const sleeveBoundary = 0.175 + Math.max(0, y - 1.32) * 0.4;
            if (y < 1.32 ? armBelow : y < 1.42 && Math.abs(x) > sleeveBoundary) kept.push(a, b, c);
          }
          const sleeves = new THREE.BufferGeometry();
          for (const [name, attribute] of Object.entries(source.attributes)) sleeves.setAttribute(name, attribute);
          sleeves.setIndex(kept);
          entry.sleeves = sleeves;
        }
        part.geometry = entry.sleeves;
      });
    }

    function applyItems(items) {
      if (!state.root) return;
      const list = Array.isArray(items) ? items : [];
      for (const objects of wearables.values()) for (const object of objects) object.visible = false;
      for (const item of list) {
        if (!item.worn) continue;
        const kind = aliases[item.kind] || item.kind;
        if (state.baseLoaded) {
          loadUpdatedWearable(kind);
          if (!updatedKinds.has(kind) && kind !== 'underwear') loadWardrobe(kind);
        }
        for (const object of wearables.get(kind) || []) object.visible = true;
      }
      // These independently fitted meshes occupy the same surface. Show the
      // outermost loaded layer so an inner shirt cannot poke through a coat.
      const topLayers = ['thermalTop', 'tee', 'shortShirt', 'longShirt', 'sweatshirt', 'hoodie', 'lightJacket', 'midJacket', 'winterJacket'];
      const outerTop = [...topLayers].reverse().find(kind => [...(wearables.get(kind) || [])].some(object => object.visible));
      if (outerTop) for (const kind of topLayers) {
        if (kind !== outerTop) for (const object of wearables.get(kind) || []) object.visible = false;
      }
      const thermalRequested = list.some(item => item.worn && item.kind === 'thermalTop');
      const showThermalSleeves = thermalRequested && ['tee', 'shortShirt'].includes(outerTop);
      for (const object of wearables.get('thermalTop') || []) {
        thermalSleevesOnly(object, showThermalSleeves);
        if (showThermalSleeves) object.visible = true;
      }
      const topHem = { thermalTop: 1.04, tee: 1.04, shortShirt: 1.025, longShirt: 1.02,
        sweatshirt: 1.025, hoodie: 1.03, lightJacket: 1.01, midJacket: 1.01, winterJacket: 0.65 };
      const tuckShortShirt = outerTop === 'shortShirt' && list.some(item => item.worn && item.kind === 'shorts');
      for (const object of wearables.get('shortShirt') || []) tuckShirtAtWaist(object, tuckShortShirt);
      for (const kind of ['thermalBottom', 'sportsPants', 'jeans', 'thinJeans', 'thickJeans', 'shorts']) {
        const height = tuckShortShirt && kind === 'shorts' ? null : topHem[outerTop] ?? null;
        for (const object of wearables.get(kind) || []) clipBottomUnderTop(object, height);
      }
      const hasOuterBottom = ['jeans', 'thinJeans', 'thickJeans', 'sportsPants', 'shorts'].some((kind) =>
        list.some((item) => item.worn && (aliases[item.kind] || item.kind) === kind));
      if (hasOuterBottom) {
        // The skin-tone overlay sits on the avatar's built-in underwear while
        // trousers cover it. Keep thermal bottoms available as a real layer.
        for (const object of wearables.get('thermalBottom') || []) object.visible = false;
        const hasJeans = ['jeans', 'thinJeans', 'thickJeans', 'shorts'].some(kind =>
          list.some(item => item.worn && (aliases[item.kind] || item.kind) === kind));
        if (hasJeans) for (const object of wearables.get('sportsPants') || []) object.visible = false;
      }
      const hasNonThickBottom = ['jeans', 'thinJeans', 'shorts'].some((kind) =>
        list.some((item) => item.worn && (aliases[item.kind] || item.kind) === kind));
      if (hasNonThickBottom) {
        for (const object of wearables.get('sportsPants') || []) object.visible = false;
      }
      // Socks remain inside the shoe openings and below the trouser cuff.
      const hasLongPants = ['jeans', 'thinJeans', 'thickJeans', 'sportsPants', 'thermalBottom'].some(kind =>
        [...(wearables.get(kind) || [])].some(object => object.visible));
      const isVisible = kind => [...(wearables.get(kind) || [])].some(object => object.visible);
      const footwear = ['boots', 'waterproofShoes', 'shoes'].find(isVisible) || null;
      setCoveredFeetHidden(Boolean(footwear && (isVisible('shortSocks') || isVisible('longSocks'))));
      const sockCeiling = hasLongPants ? 0.112 : null;
      for (const kind of ['shortSocks', 'longSocks']) {
        for (const object of wearables.get(kind) || []) {
          fitSockInsideFootwear(object, footwear);
          clipBottomUnderTop(object, sockCeiling);
        }
      }
      // Trousers fall over the boot shafts. Retain the foot and enough shaft
      // to overlap the hem, while concealing the shaft inside the trousers.
      for (const object of wearables.get('boots') || []) {
        clipBottomUnderTop(object, hasLongPants ? 0.14 : null);
      }
      // Keep the boxer switch independent from every other clothing slot.
      // With the briefs hidden, blend only the small center seam under shorts.
      // The briefs are painted into the base avatar texture. Cover that UV
      // area whenever the underwear slot is off, including below shorts or
      // trousers. Garments remain in front because they sit farther out from
      // the body surface.
      updateUnderwearCover(!state.underwearWorn, false);
      updateFramingBounds();
    }

    function updateUnderwearCover(showSkinColor, blendUnderShorts = false) {
      for (const entry of state.underwearMaterials) entry.mesh.material = showSkinColor ? entry.skinMaterial : entry.original;
      if (state.underwearBlend) state.underwearBlend.visible = blendUnderShorts;
    }

    function makeSkinColorUnderwearOverlay(bodyMesh) {
      const baseMap = Array.isArray(bodyMesh.material) ? bodyMesh.material[0]?.map : bodyMesh.material?.map;
      const image = baseMap?.image;
      const geometry = bodyMesh.geometry;
      const position = geometry.attributes.position;
      const uv = geometry.attributes.uv;
      const index = geometry.index;
      if (!baseMap || !image || !position || !uv || !index) return;
      const sourceWidth = image.width || image.naturalWidth;
      const sourceHeight = image.height || image.naturalHeight;
      if (!sourceWidth || !sourceHeight) return;
      // The base character texture is very large. A 1024px transparent overlay
      // is plenty for a flat skin-tone patch and keeps mobile memory use low.
      const scale = Math.min(1, 1024 / Math.max(sourceWidth, sourceHeight));
      const width = Math.max(1, Math.round(sourceWidth * scale));
      const height = Math.max(1, Math.round(sourceHeight * scale));
      const sourceCanvas = document.createElement('canvas');
      sourceCanvas.width = width;
      sourceCanvas.height = height;
      const sourceContext = sourceCanvas.getContext('2d', { willReadFrequently: true });
      sourceContext.drawImage(image, 0, 0, width, height);
      const sourcePixels = sourceContext.getImageData(0, 0, width, height).data;
      const masks = [document.createElement('canvas'), document.createElement('canvas')];
      for (const canvasMask of masks) { canvasMask.width = width; canvasMask.height = height; }
      for (let triangle = 0; triangle < index.count; triangle += 3) {
        const ids = [index.getX(triangle), index.getX(triangle + 1), index.getX(triangle + 2)];
        const ys = ids.map((id) => position.getY(id));
        const xs = ids.map((id) => position.getX(id));
        const centerY = (ys[0] + ys[1] + ys[2]) / 3;
        const centerX = (xs[0] + xs[1] + xs[2]) / 3;
        if (centerY < 0.70 || centerY > 1.20 || Math.abs(centerX) > 0.23) continue;
        for (let flip = 0; flip < masks.length; flip++) {
          const ctx = masks[flip].getContext('2d');
          ctx.beginPath();
          ids.forEach((id, i) => {
            const u = uv.getX(id) * width;
            const v = uv.getY(id);
            const y = (flip === 0 ? 1 - v : v) * height;
            if (i === 0) ctx.moveTo(u, y); else ctx.lineTo(u, y);
          });
          ctx.closePath();
          ctx.fillStyle = '#fff';
          ctx.fill();
        }
      }
      const maskData = masks.map((canvasMask) => canvasMask.getContext('2d').getImageData(0, 0, width, height).data);
      const isBoxerFabric = (r, g, b) => r < 118 && g < 125 && b < 140 && Math.max(r, g, b) - Math.min(r, g, b) < 52;
      const darkCounts = maskData.map((mask) => {
        let count = 0;
        for (let p = 0; p < width * height; p++) {
          const i = p * 4;
          if (mask[i + 3] && isBoxerFabric(sourcePixels[i], sourcePixels[i + 1], sourcePixels[i + 2])) count++;
        }
        return count;
      });
      const selectedFlip = darkCounts[1] > darkCounts[0];
      const selectedMask = maskData[selectedFlip ? 1 : 0];
      let rSum = 0, gSum = 0, bSum = 0, skinSamples = 0;
      for (let p = 0; p < width * height; p++) {
        const i = p * 4;
        const r = sourcePixels[i], g = sourcePixels[i + 1], b = sourcePixels[i + 2];
        if (selectedMask[i + 3] && r > 105 && r < 220 && g > 55 && g < 185 && b > 35 && b < 160 && r > g && g >= b && !isBoxerFabric(r, g, b)) {
          rSum += r; gSum += g; bSum += b; skinSamples++;
        }
      }
      if (!darkCounts.some(Boolean)) return;
      const skin = skinSamples ? [rSum / skinSamples, gSum / skinSamples, bSum / skinSamples] : [160, 111, 92];
      // Recolor the original texture in place on a cloned material. This keeps
      // the body surface and its lighting identical in both switch states.
      const maxSize = 4096;
      const textureScale = Math.min(1, maxSize / Math.max(sourceWidth, sourceHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(sourceWidth * textureScale);
      canvas.height = Math.round(sourceHeight * textureScale);
      const context = canvas.getContext('2d', { willReadFrequently: true });
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
      const ink = document.createElement('canvas');
      ink.width = width; ink.height = height;
      const inkContext = ink.getContext('2d');
      const inkPixels = inkContext.createImageData(width, height);
      for (let i = 0; i < sourcePixels.length; i += 4) {
        const r = sourcePixels[i], g = sourcePixels[i + 1], b = sourcePixels[i + 2];
        if (selectedMask[i + 3] && (isBoxerFabric(r, g, b) ||
            ((r + g + b) / 3 < 178 && Math.max(r, g, b) - Math.min(r, g, b) < 38))) {
          inkPixels.data[i + 3] = 255;
        }
      }
      inkContext.putImageData(inkPixels, 0, 0);
      const softened = document.createElement('canvas');
      softened.width = width; softened.height = height;
      const softContext = softened.getContext('2d', { willReadFrequently: true });
      softContext.filter = 'blur(1.2px)';
      for (const [dx, dy] of [[0,0],[-3,0],[3,0],[0,-3],[0,3],[-2,-2],[-2,2],[2,-2],[2,2]]) {
        softContext.drawImage(ink, dx, dy);
      }
      const coverage = softContext.getImageData(0, 0, width, height).data;
      for (let y = 0; y < canvas.height; y++) {
        const maskY = Math.min(height - 1, Math.floor(y * height / canvas.height));
        for (let x = 0; x < canvas.width; x++) {
          const maskX = Math.min(width - 1, Math.floor(x * width / canvas.width));
          const m = (maskY * width + maskX) * 4;
          const opacity = coverage[m + 3] / 255;
          if (!opacity) continue;
          const i = (y * canvas.width + x) * 4;
          const r = pixels.data[i], g = pixels.data[i + 1], b = pixels.data[i + 2];
          const shade = Math.max(-3, Math.min(3, (r + g + b) / 3 - 65)) * 0.55;
          for (let c = 0; c < 3; c++) {
            pixels.data[i + c] = Math.round(pixels.data[i + c] * (1 - opacity) + (skin[c] + shade) * opacity);
          }
        }
      }
      context.putImageData(pixels, 0, 0);
      const skinMap = new THREE.CanvasTexture(canvas);
      skinMap.encoding = baseMap.encoding;
      skinMap.flipY = baseMap.flipY;
      skinMap.wrapS = baseMap.wrapS; skinMap.wrapT = baseMap.wrapT;
      skinMap.repeat.copy(baseMap.repeat); skinMap.offset.copy(baseMap.offset);
      skinMap.rotation = baseMap.rotation;
      const original = bodyMesh.material;
      const recolor = (material) => {
        if (material.map !== baseMap) return material;
        const clone = material.clone();
        clone.map = skinMap;
        clone.needsUpdate = true;
        return clone;
      };
      const skinMaterial = Array.isArray(original) ? original.map(recolor) : recolor(original);
      state.underwearMaterials.push({ mesh: bodyMesh, original, skinMaterial });
      updateUnderwearCover(!state.underwearWorn);
    }

    function separateAvatarFeet(bodyMesh) {
      const geometry = bodyMesh.geometry;
      const position = geometry.attributes.position;
      const index = geometry.index;
      if (!position || !index) return;
      const sourceAttributes = Object.entries(geometry.attributes);
      const bodyData = Object.fromEntries(sourceAttributes.map(([name]) => [name, []]));
      const footData = Object.fromEntries(sourceAttributes.map(([name]) => [name, []]));
      const bodyGroups = [];
      const footGroups = [];
      const readVertex = (id) => Object.fromEntries(sourceAttributes.map(([name, attribute]) => {
        const values = [];
        for (let component = 0; component < attribute.itemSize; component++) {
          const getter = ['getX', 'getY', 'getZ', 'getW'][component];
          values.push(typeof attribute[getter] === 'function' ? attribute[getter](id) : 0);
        }
        return [name, values];
      }));
      const interpolate = (a, b, t) => Object.fromEntries(sourceAttributes.map(([name]) => [
        name, a[name].map((value, component) => value + (b[name][component] - value) * t),
      ]));
      const appendPolygon = (polygon, target, groups, materialIndex) => {
        if (polygon.length < 3) return;
        const start = target.position.length / 3;
        for (let fan = 1; fan < polygon.length - 1; fan++) {
          for (const vertex of [polygon[0], polygon[fan], polygon[fan + 1]]) {
            for (const [name] of sourceAttributes) target[name].push(...vertex[name]);
          }
        }
        const count = target.position.length / 3 - start;
        if (count) groups.push({ start, count, materialIndex });
      };
      const clipPolygon = (polygon, keepBelow) => {
        if (!polygon.length) return [];
        const result = [];
        let previous = polygon[polygon.length - 1];
        let previousInside = keepBelow ? previous.position[1] <= 0.17 : previous.position[1] >= 0.17;
        for (const current of polygon) {
          const currentInside = keepBelow ? current.position[1] <= 0.17 : current.position[1] >= 0.17;
          if (currentInside !== previousInside) {
            const t = (0.17 - previous.position[1]) / (current.position[1] - previous.position[1]);
            result.push(interpolate(previous, current, t));
          }
          if (currentInside) result.push(current);
          previous = current;
          previousInside = currentInside;
        }
        return result;
      };
      const materialForTriangle = (triangleOffset) => {
        const group = geometry.groups.find((entry) => triangleOffset >= entry.start && triangleOffset < entry.start + entry.count);
        return group?.materialIndex || 0;
      };
      for (let triangle = 0; triangle < index.count; triangle += 3) {
        const ids = [index.getX(triangle), index.getX(triangle + 1), index.getX(triangle + 2)];
        // Cut the body at the ankle plane rather than assigning whole triangles
        // by their center. This leaves a clean edge above fitted footwear.
        const polygon = ids.map(readVertex);
        const materialIndex = materialForTriangle(triangle);
        appendPolygon(clipPolygon(polygon, true), footData, footGroups, materialIndex);
        appendPolygon(clipPolygon(polygon, false), bodyData, bodyGroups, materialIndex);
      }
      if (!footData.position.length || !bodyData.position.length) return;
      const buildGeometry = (data, groups) => {
        const result = new THREE.BufferGeometry();
        for (const [name, attribute] of sourceAttributes) {
          const ArrayType = attribute.array.constructor;
          result.setAttribute(name, new THREE.BufferAttribute(new ArrayType(data[name]), attribute.itemSize, attribute.normalized));
        }
        for (const group of groups) result.addGroup(group.start, group.count, group.materialIndex);
        result.computeBoundingBox();
        result.computeBoundingSphere();
        return result;
      };
      const footMesh = bodyMesh.clone();
      footMesh.geometry = buildGeometry(footData, footGroups);
      footMesh.name = `${bodyMesh.name || 'AvatarBody'}.feetForFootwear`;
      footMesh.visible = false;
      bodyMesh.parent.add(footMesh);
      bodyMesh.geometry = buildGeometry(bodyData, bodyGroups);
      state.footMeshes.push(footMesh);
    }

    scene.add(state.root);

    showLoadStatus('avatar', 'Загружаю персонажа…');
    loadWithRetry(options.modelUrl || './assets/avatar-meshy-best-version.glb?v=3', 'avatar', 'Модель персонажа', (gltf) => {
      // Keep the accepted Meshy reference as the visible base. It is a single
      // intact mesh in boxer briefs, so the character and likeness stay exact.
      state.root.add(gltf.scene);
      baseBounds = new THREE.Box3().setFromObject(gltf.scene);
      state.root.rotation.y = state.rotation;
      state.baseLoaded = true;
      const bodyMeshes = [];
      gltf.scene.traverse((object) => { if (object.isMesh && object.geometry?.attributes?.uv) bodyMeshes.push(object); });
      for (const object of bodyMeshes) {
        // The overlay needs the source indexed geometry. Foot separation
        // expands it into a non-indexed mesh, which previously made the
        // underwear overlay return without creating anything.
        makeSkinColorUnderwearOverlay(object);
        for (const material of (Array.isArray(object.material) ? object.material : [object.material])) {
          if (material) avatarFootMaterials.add(material);
        }
      }
      for (const entry of state.underwearMaterials) {
        for (const material of (Array.isArray(entry.skinMaterial) ? entry.skinMaterial : [entry.skinMaterial])) {
          if (material) avatarFootMaterials.add(material);
        }
      }
      canvas.hidden = false;
      fallback.hidden = true;
      fitCamera();
      resize();
      applyItems(state.active || []);
    }, () => {
      canvas.hidden = true;
      fallback.hidden = false;
    });

    const wardrobeSources = options.wardrobeUrls || (options.wardrobeUrl ? [{ url: options.wardrobeUrl }] : [
      { url: './assets/wardrobe-v7/tops-v7.glb?v=91', allowedKinds: ['thermalTop', 'tee', 'shortShirt', 'longShirt', 'sweatshirt', 'hoodie'] },
      { url: './assets/wardrobe-v7/outerwear-v7.glb?v=91', allowedKinds: ['lightJacket', 'midJacket', 'winterJacket'] },
      { url: './assets/wardrobe-v7/bottoms-v7.glb?v=91', allowedKinds: ['jeans', 'thickJeans', 'thermalBottom', 'sportsPants', 'shorts'] },
      { url: './assets/wardrobe-v7/thinJeans-v75.glb?v=91', forcedKind: 'thinJeans' },
      { url: './assets/wardrobe-v7/accessories-v7.glb?v=91', allowedKinds: ['shortSocks', 'longSocks', 'shoes', 'waterproofShoes', 'thinGloves', 'thickGloves', 'thinHat', 'thickHat', 'cap', 'scarf', 'spikes'] },
      { url: './assets/wardrobe-v7/accessories-classic-v7.glb?v=91', allowedKinds: ['boots'] },
    ]);
    function loadWardrobe(kindNeeded) {
    wardrobeSources.filter(source => source.forcedKind === kindNeeded ||
      (!source.forcedKind && (!source.allowedKinds || source.allowedKinds.includes(kindNeeded))))
      .forEach(({ url: wardrobeUrl, allowedKinds, forcedKind, positionY }) => {
      if (requestedWardrobes.has(wardrobeUrl)) return;
      requestedWardrobes.add(wardrobeUrl);
      loadClothingAsset(wardrobeUrl, wardrobeUrl, 'Каталог одежды', (gltf) => {
      requestedWardrobes.add(wardrobeUrl);
      const wardrobeRoot = gltf.scene;
      if (forcedKind) {
        if (updatedKinds.has(forcedKind)) return;
        wardrobeRoot.position.y = positionY || 0;
        wardrobeRoot.visible = false;
        addWearable(forcedKind, wardrobeRoot);
      } else {
      wardrobeRoot.traverse((object) => {
        // GLTFLoader can represent a named glTF node as a Group with a mesh
        // below it. Match the node before filtering for meshes so a wardrobe
        // slot hides the complete garment in either representation.
        const kind = getWearableKind(object.name);
        if (kind) {
          object.visible = false;
          if (updatedKinds.has(kind)) return;
          if (allowedKinds && !allowedKinds.includes(kind)) return;
          if (kind === 'shortSocks' || kind === 'longSocks') {
            const sockColor = kind === 'shortSocks' ? 0x387e79 : 0x254466;
            object.traverse((part) => {
              if (!part.isMesh || !part.material) return;
              const recolor = (material) => {
                const next = material.clone();
                next.map = null;
                next.color?.setHex(sockColor);
                next.roughness = 0.88;
                next.needsUpdate = true;
                return next;
              };
              part.material = Array.isArray(part.material) ? part.material.map(recolor) : recolor(part.material);
            });
          }
          addWearable(kind, object);
        } else if (isDuplicateBodyOrHair(object.name)) {
          // The exact best-version mesh supplies the body, glasses, and hair.
          object.visible = false;
        } else if (object.isMesh) {
          // Keep meshes under a wearable parent visible when that slot is
          // enabled. The old blanket hide left several garment child meshes
          // invisible even after their parent slot was turned on.
          if (!hasWearableAncestor(object)) object.visible = false;
        }
        if (object.isBone && object.name.includes('mixamorig:')) {
          const shortName = object.name.split(':').pop();
          if (['Head', 'Spine', 'Spine1', 'Spine2'].includes(shortName)) state.bones[shortName] = { bone: object, base: object.rotation.clone() };
        }
      });
      }
      state.root.add(wardrobeRoot);
      state.wardrobeLoads++;
      applyItems(state.active || []);
    }, () => { requestedWardrobes.delete(wardrobeUrl); });
    });
    }

    const clock = new THREE.Clock();
    let frameId = 0, stageVisible = true;
    function frame() {
      frameId = 0;
      if (!stageVisible || document.hidden) return;
      frameId = requestAnimationFrame(frame);
      clock.getDelta();
      if (state.root) {
        const time = performance.now() * 0.001;
        state.root.rotation.y = state.rotation + Math.sin(time * 0.37) * 0.008;
        state.root.rotation.z = Math.sin(time * 0.72) * 0.003;
        state.root.position.y = Math.sin(time * 1.4) * 0.003;
      }
      renderer.render(scene, camera);
    }
    resize();
    frame();
    function resumeRendering() {
      if (!frameId && stageVisible && !document.hidden) frameId = requestAnimationFrame(frame);
    }
    if ('IntersectionObserver' in window) new IntersectionObserver(entries => {
      stageVisible = entries[0].isIntersecting;
      if (stageVisible) resumeRendering();
    }).observe(stage);
    document.addEventListener('visibilitychange', resumeRendering);
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(stage);
    else window.addEventListener('resize', resize);

    canvas.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      state.dragging = true;
      state.startX = event.clientX;
      state.startRotation = state.rotation;
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener('pointermove', (event) => {
      if (!state.dragging) return;
      state.rotation = state.startRotation + (event.clientX - state.startX) * 0.012;
    });
    const endDrag = () => { state.dragging = false; };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);
    canvas.addEventListener('lostpointercapture', endDrag);

    return {
      setItems(items) { state.active = items; applyItems(items); },
      setUnderwearState(worn) { state.underwearWorn = Boolean(worn); applyItems(state.active || []); },
    };
  }

  window.WeatherStreetAvatar = { create };
})();

