(() => {
  const THREE = window.THREE;

  function create(canvas, fallback, options = {}) {
    if (!THREE?.GLTFLoader) throw new Error('Three.js and GLTFLoader are not available.');

    const stage = canvas.parentElement;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 100);
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setClearColor(0x000000, 0);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x777777, 1.8));
    const key = new THREE.DirectionalLight(0xffffff, 2.1);
    key.position.set(-2.8, 3.8, 3.8);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xffffff, 0.7);
    fill.position.set(3.2, 1.8, 2.4);
    scene.add(fill);

    const loader = new THREE.GLTFLoader();
    const wearables = new Map();
      const state = { root: new THREE.Group(), bones: {}, rotation: 0, startX: 0, startRotation: 0, dragging: false, baseLoaded: false, wardrobeLoads: 0, underwearWorn: false, underwearMaterials: [], underwearBlend: null, footMeshes: [] };
    let baseBounds = null;
    const aliases = { shirt: 'longShirt', pants: 'sportsPants', jacket: 'midJacket' };
    const wearableKinds = ['thermalBottom', 'thermalTop', 'waterproofShoes', 'shortShirt', 'longShirt', 'sweatshirt', 'lightJacket', 'midJacket', 'winterJacket', 'thinJeans', 'thickJeans', 'sportsPants', 'shortSocks', 'longSocks', 'thinGloves', 'thickGloves', 'thinHat', 'thickHat', 'underwear', 'shorts', 'shoes', 'boots', 'tee', 'jeans', 'hoodie', 'cap', 'scarf', 'spikes'];

    function resize() {
      const width = Math.max(1, stage.clientWidth);
      const height = Math.max(1, stage.clientHeight);
      camera.aspect = width / height;
      camera.fov = 32;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
      fitCamera();
    }

    function fitCamera() {
      if (!baseBounds) return;
      const size = baseBounds.getSize(new THREE.Vector3());
      const center = baseBounds.getCenter(new THREE.Vector3());
      const verticalDistance = size.y * 0.52 / Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
      const horizontalDistance = size.x * 0.65 / (Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)) * camera.aspect);
      const distance = Math.max(1, verticalDistance, horizontalDistance);
      camera.position.set(center.x, center.y, center.z + distance);
      camera.lookAt(center);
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

    function applyItems(items) {
      if (!state.root) return;
      const list = Array.isArray(items) ? items : [];
      for (const objects of wearables.values()) for (const object of objects) object.visible = false;
      for (const item of list) {
        if (!item.worn) continue;
        const kind = aliases[item.kind] || item.kind;
        for (const object of wearables.get(kind) || []) object.visible = true;
      }
      const hasOuterBottom = ['jeans', 'thinJeans', 'thickJeans', 'sportsPants', 'shorts'].some((kind) =>
        list.some((item) => item.worn && (aliases[item.kind] || item.kind) === kind));
      if (hasOuterBottom) {
        // The skin-tone overlay sits on the avatar's built-in underwear while
        // trousers cover it. Keep thermal bottoms available as a real layer.
        for (const object of wearables.get('underwear') || []) object.visible = false;
      }
      const hasNonThickBottom = ['jeans', 'thinJeans', 'shorts'].some((kind) =>
        list.some((item) => item.worn && (aliases[item.kind] || item.kind) === kind));
      if (hasNonThickBottom) {
        for (const object of wearables.get('sportsPants') || []) object.visible = false;
      }
      const hasFootwear = ['shoes', 'waterproofShoes', 'boots'].some((kind) =>
        list.some((item) => item.worn && (aliases[item.kind] || item.kind) === kind));
      for (const feet of state.footMeshes) feet.visible = !hasFootwear;
      // Keep the boxer switch independent from every other clothing slot.
      // With the briefs hidden, blend only the small center seam under shorts.
      const showSkinTone = !hasOuterBottom && !state.underwearWorn;
      const blendUnderShorts = hasOuterBottom && !state.underwearWorn;
      updateUnderwearCover(showSkinTone, blendUnderShorts);
    }

    function updateUnderwearCover(showSkinColor, blendUnderShorts = false) {
      for (const entry of state.underwearMaterials) entry.mesh.visible = showSkinColor;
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
      // Expand the detected cloth pixels a couple of texels. That also covers
      // dark seam lines and avoids a visible fabric outline after recolouring.
      const fabricPixels = new Uint8Array(width * height);
      for (let p = 0; p < width * height; p++) {
        const i = p * 4;
        if (selectedMask[i + 3] && isBoxerFabric(sourcePixels[i], sourcePixels[i + 1], sourcePixels[i + 2])) fabricPixels[p] = 1;
      }
      const coverPixels = new Uint8Array(fabricPixels);
      for (let p = 0; p < fabricPixels.length; p++) {
        if (!fabricPixels[p]) continue;
        const x = p % width;
        const y = Math.floor(p / width);
        for (let dy = -2; dy <= 2; dy++) {
          const ny = y + dy;
          if (ny < 0 || ny >= height) continue;
          for (let dx = -2; dx <= 2; dx++) {
            const nx = x + dx;
            if (nx < 0 || nx >= width) continue;
            const next = ny * width + nx;
            if (selectedMask[next * 4 + 3]) coverPixels[next] = 1;
          }
        }
      }
      const coverMaskCanvas = document.createElement('canvas');
      coverMaskCanvas.width = width;
      coverMaskCanvas.height = height;
      const coverMaskContext = coverMaskCanvas.getContext('2d');
      const coverMaskImage = coverMaskContext.createImageData(width, height);
      for (let p = 0; p < coverPixels.length; p++) {
        if (coverPixels[p]) coverMaskImage.data[p * 4 + 3] = 255;
      }
      coverMaskContext.putImageData(coverMaskImage, 0, 0);

      const skinCanvas = document.createElement('canvas');
      skinCanvas.width = width;
      skinCanvas.height = height;
      const skinContext = skinCanvas.getContext('2d');
      const skinImage = skinContext.createImageData(width, height);
      skinImage.data.set(sourcePixels);
      for (let p = 0; p < width * height; p++) {
        const i = p * 4;
        if (coverPixels[p]) {
          skinImage.data[i] = Math.round(skin[0]);
          skinImage.data[i + 1] = Math.round(skin[1]);
          skinImage.data[i + 2] = Math.round(skin[2]);
        }
      }
      skinContext.putImageData(skinImage, 0, 0);
      const texture = new THREE.CanvasTexture(skinCanvas);
      texture.flipY = baseMap.flipY;
      texture.encoding = baseMap.encoding;
      texture.wrapS = baseMap.wrapS;
      texture.wrapT = baseMap.wrapT;
      texture.repeat.copy(baseMap.repeat);
      texture.offset.copy(baseMap.offset);
      texture.center.copy(baseMap.center);
      texture.rotation = baseMap.rotation;
      texture.needsUpdate = true;

      // Draw a skin-coloured overlay only over faces whose UVs land on the
      // boxer fabric. This leaves the approved avatar's material and all face,
      // hair and skin texture detail intact, and removes the cloth normal-map
      // seams that remained visible when only the colour pixels were changed.
      const overlayPositions = [];
      const overlayNormals = [];
      const overlayUvs = [];
      const seamPositions = [];
      const seamNormals = [];
      const seamUvs = [];
      const normalAttribute = geometry.attributes.normal;
      const samples = [
        [1 / 3, 1 / 3, 1 / 3], [0.6, 0.2, 0.2], [0.2, 0.6, 0.2], [0.2, 0.2, 0.6],
        [0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5],
      ];
      const isFabricUv = (u, v) => {
        const x = Math.max(0, Math.min(width - 1, Math.floor(u * width)));
        const y = Math.max(0, Math.min(height - 1, Math.floor((selectedFlip ? v : 1 - v) * height)));
        const i = (y * width + x) * 4;
        return selectedMask[i + 3] && isBoxerFabric(sourcePixels[i], sourcePixels[i + 1], sourcePixels[i + 2]);
      };
      for (let triangle = 0; triangle < index.count; triangle += 3) {
        const ids = [index.getX(triangle), index.getX(triangle + 1), index.getX(triangle + 2)];
        const ys = ids.map((id) => position.getY(id));
        const xs = ids.map((id) => position.getX(id));
        const centerY = (ys[0] + ys[1] + ys[2]) / 3;
        const centerX = (xs[0] + xs[1] + xs[2]) / 3;
        if (centerY < 0.70 || centerY > 1.20 || Math.abs(centerX) > 0.23) continue;
        let fabricHits = 0;
        for (const weights of samples) {
          const u = ids.reduce((sum, id, i) => sum + uv.getX(id) * weights[i], 0);
          const v = ids.reduce((sum, id, i) => sum + uv.getY(id) * weights[i], 0);
          if (isFabricUv(u, v)) fabricHits++;
        }
        if (fabricHits < 2) continue;
        for (const id of ids) {
          const nx = normalAttribute ? normalAttribute.getX(id) : 0;
          const ny = normalAttribute ? normalAttribute.getY(id) : 0;
          const nz = normalAttribute ? normalAttribute.getZ(id) : 1;
          const x = position.getX(id), y = position.getY(id), z = position.getZ(id);
          const px = x + nx * 0.0008, py = y + ny * 0.0008, pz = z + nz * 0.0008;
          overlayPositions.push(px, py, pz);
          overlayNormals.push(nx, ny, nz);
          overlayUvs.push(uv.getX(id), uv.getY(id));
          // A separate tiny underlay masks only the small center fabric spot
          // that can peek through the shorts seam. It stays behind the shorts
          // under normal depth testing and never recolours the full boxer area.
          if (centerY >= 0.85 && centerY <= 0.95 && Math.abs(centerX) <= 0.07) {
            seamPositions.push(px, py, pz);
            seamNormals.push(nx, ny, nz);
            seamUvs.push(uv.getX(id), uv.getY(id));
          }
        }
      }
      if (!overlayPositions.length) return;
      const overlayGeometry = new THREE.BufferGeometry();
      overlayGeometry.setAttribute('position', new THREE.Float32BufferAttribute(overlayPositions, 3));
      overlayGeometry.setAttribute('normal', new THREE.Float32BufferAttribute(overlayNormals, 3));
      overlayGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(overlayUvs, 2));
      const overlayMaterial = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.88, metalness: 0, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
      const skinOverlay = new THREE.Mesh(overlayGeometry, overlayMaterial);
      skinOverlay.renderOrder = 8;
      skinOverlay.visible = false;
      bodyMesh.parent.add(skinOverlay);
      state.underwearMaterials.push({ mesh: skinOverlay });
      if (seamPositions.length) {
        const seamGeometry = new THREE.BufferGeometry();
        seamGeometry.setAttribute('position', new THREE.Float32BufferAttribute(seamPositions, 3));
        seamGeometry.setAttribute('normal', new THREE.Float32BufferAttribute(seamNormals, 3));
        seamGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(seamUvs, 2));
        const seamOverlay = new THREE.Mesh(seamGeometry, overlayMaterial);
        seamOverlay.renderOrder = 8;
        seamOverlay.visible = false;
        bodyMesh.parent.add(seamOverlay);
        state.underwearBlend = seamOverlay;
      }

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

    loader.load(options.modelUrl || './assets/avatar-meshy-best-version.glb?v=3', (gltf) => {
      // Keep the accepted Meshy reference as the visible base. It is a single
      // intact mesh in boxer briefs, so the character and likeness stay exact.
      state.root.add(gltf.scene);
      baseBounds = new THREE.Box3().setFromObject(gltf.scene);
      state.root.rotation.y = state.rotation;
      state.baseLoaded = true;
      const bodyMeshes = [];
      gltf.scene.traverse((object) => { if (object.isMesh && object.geometry?.attributes?.uv) bodyMeshes.push(object); });
      for (const object of bodyMeshes) {
        separateAvatarFeet(object);
        makeSkinColorUnderwearOverlay(object);
      }
      canvas.hidden = false;
      fallback.hidden = true;
      resize();
      applyItems(state.active || []);
    }, undefined, () => {
      canvas.hidden = true;
      fallback.hidden = false;
    });

    const wardrobeSources = options.wardrobeUrls || (options.wardrobeUrl ? [{ url: options.wardrobeUrl }] : [
      { url: './assets/wardrobe-v7/tops-v7.glb?v=70' },
      { url: './assets/wardrobe-v7/outerwear-v7.glb?v=70', allowedKinds: ['midJacket', 'winterJacket'] },
      { url: './assets/wardrobe-v7/bottoms-v7.glb?v=70' },
      { url: './assets/wardrobe-v7/accessories-v7.glb?v=70', allowedKinds: ['shortSocks', 'longSocks', 'shoes', 'waterproofShoes', 'thinGloves', 'thickGloves', 'thinHat', 'thickHat', 'cap', 'scarf', 'spikes'] },
      { url: './assets/wardrobe-v7/accessories-classic-v7.glb?v=70', allowedKinds: ['boots'] },
      { url: './assets/wardrobe-v7/rain-shell-v7.glb?v=70', forcedKind: 'lightJacket', positionY: 1.0 },
    ]);
    wardrobeSources.forEach(({ url: wardrobeUrl, allowedKinds, forcedKind, positionY }) => loader.load(wardrobeUrl, (gltf) => {
      const wardrobeRoot = gltf.scene;
      if (forcedKind) {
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
          if (allowedKinds && !allowedKinds.includes(kind)) return;
          if (kind === 'shortSocks' || kind === 'longSocks') {
            const sockColor = kind === 'shortSocks' ? 0xf0f1ed : 0x254466;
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
    }, undefined, () => {}));

    const clock = new THREE.Clock();
    function frame() {
      requestAnimationFrame(frame);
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
