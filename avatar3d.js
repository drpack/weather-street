(() => {
  const THREE = window.THREE;

  function create(canvas, fallback, options = {}) {
    if (!THREE?.GLTFLoader) throw new Error('Three.js and GLTFLoader are not available.');

    const stage = canvas.parentElement;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(29, 1, 0.1, 40);
    camera.position.set(0, 1.02, 4.25);
    camera.lookAt(0, 0.98, 0);
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setClearColor(0x000000, 0);
    scene.add(new THREE.HemisphereLight(0xe4f0ff, 0x3c3028, 1.45));
    const key = new THREE.DirectionalLight(0xffead9, 2.0);
    key.position.set(-2.8, 3.8, 3.8);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xb9d7ff, 0.8);
    fill.position.set(3.2, 1.8, 2.4);
    scene.add(fill);

    const loader = new THREE.GLTFLoader();
    const wearables = new Map();
    const state = { root: new THREE.Group(), bones: {}, jacketUnderlayMaterials: [], footwearUnderlayMaterials: [], rotation: 0, active: null, startY: 0, startRotation: 0, dragging: false, baseLoaded: false, wardrobeLoaded: false };
    const aliases = { shirt: 'longShirt', pants: 'sportsPants', jacket: 'midJacket' };
    const wearableKinds = ['thermalBottom', 'thermalTop', 'waterproofShoes', 'shortShirt', 'longShirt', 'sweatshirt', 'lightJacket', 'midJacket', 'winterJacket', 'thinJeans', 'thickJeans', 'sportsPants', 'shortSocks', 'longSocks', 'thinGloves', 'thickGloves', 'thinHat', 'thickHat', 'underwear', 'shorts', 'shoes', 'boots', 'tee', 'jeans', 'hoodie', 'cap', 'scarf', 'spikes'];
    const debugAvatar = new URLSearchParams(window.location.search).get('debugAvatar') === '1';

    function updateDebugState() {
      if (!debugAvatar) return;
      canvas.dataset.baseLoaded = String(state.baseLoaded);
      canvas.dataset.wardrobeLoaded = String(state.wardrobeLoaded);
      canvas.dataset.wearableKinds = [...wearables.keys()].join(',');
      canvas.dataset.visibleWearableKinds = [...wearables.entries()]
        .filter(([, objects]) => [...objects].some((object) => object.visible))
        .map(([kind]) => kind).join(',');
    }

    function resize() {
      const width = Math.max(1, stage.clientWidth);
      const height = Math.max(1, stage.clientHeight);
      camera.aspect = width / height;
      camera.fov = width < 410 ? 28 : 30;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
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
      // The generated jacket meshes sit over the body closely, but their
      // shoulder openings expose undershirt cuffs and shoulders. Keep those
      // garments in the wardrobe state and mask their meshes while an outer
      // jacket is on; they reappear as soon as the jacket is removed.
      const hasOuterJacket = ['lightJacket', 'midJacket', 'winterJacket'].some((kind) =>
        list.some((item) => item.worn && (aliases[item.kind] || item.kind) === kind));
      if (hasOuterJacket) {
        for (const kind of ['thermalTop', 'tee', 'shortShirt', 'longShirt', 'sweatshirt', 'hoodie']) {
          for (const object of wearables.get(kind) || []) object.visible = false;
        }
      }
      const hasOuterBottom = ['jeans', 'thinJeans', 'thickJeans', 'sportsPants', 'shorts'].some((kind) =>
        list.some((item) => item.worn && (aliases[item.kind] || item.kind) === kind));
      if (hasOuterBottom) {
        for (const kind of ['underwear', 'thermalBottom']) {
          for (const object of wearables.get(kind) || []) object.visible = false;
        }
      }
      const hasJeans = ['jeans', 'thinJeans', 'thickJeans', 'shorts'].some((kind) =>
        list.some((item) => item.worn && (aliases[item.kind] || item.kind) === kind));
      if (hasJeans) {
        for (const object of wearables.get('sportsPants') || []) object.visible = false;
      }
      for (const entry of state.jacketUnderlayMaterials) {
        entry.material.transparent = hasOuterJacket ? true : entry.transparent;
        entry.material.opacity = hasOuterJacket ? 0 : entry.opacity;
        entry.material.depthWrite = hasOuterJacket ? false : entry.depthWrite;
        entry.material.needsUpdate = true;
      }
      const hasFootwear = ['shoes', 'waterproofShoes', 'boots'].some((kind) =>
        list.some((item) => item.worn && (aliases[item.kind] || item.kind) === kind));
      for (const entry of state.footwearUnderlayMaterials) {
        entry.material.transparent = hasFootwear ? true : entry.transparent;
        entry.material.opacity = hasFootwear ? 0 : entry.opacity;
        entry.material.depthWrite = hasFootwear ? false : entry.depthWrite;
        entry.material.needsUpdate = true;
      }
      updateDebugState();
    }

    scene.add(state.root);

    loader.load(options.modelUrl || './assets/avatar-meshy-best-version.glb?v=3', (gltf) => {
      // Keep the accepted Meshy reference as the visible base. It is a single
      // intact mesh in boxer briefs, so the character and likeness stay exact.
      state.root.add(gltf.scene);
      state.root.rotation.y = state.rotation;
      state.baseLoaded = true;
      canvas.hidden = false;
      fallback.hidden = true;
      resize();
      updateDebugState();
    }, undefined, () => {
      canvas.hidden = true;
      fallback.hidden = false;
    });

    loader.load(options.wardrobeUrl || './assets/avatar-meshy-modular.glb?v=19', (gltf) => {
      const wardrobeRoot = gltf.scene;
      const observedNames = [];
      wardrobeRoot.traverse((object) => {
        if (debugAvatar && object.name) observedNames.push(`${object.type}:${object.name}`);
        // GLTFLoader can represent a named glTF node as a Group with a mesh
        // below it. Match the node before filtering for meshes so a wardrobe
        // slot hides the complete garment in either representation.
        const kind = getWearableKind(object.name);
        if (kind) {
          object.visible = false;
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
        if (object.isMesh && object.material) {
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          for (const material of materials) {
            const name = material.name.toLowerCase();
            if (name.includes('jacket underlay')) state.jacketUnderlayMaterials.push({ material, transparent: material.transparent, opacity: material.opacity, depthWrite: material.depthWrite });
            if (name.includes('footwear underlay')) state.footwearUnderlayMaterials.push({ material, transparent: material.transparent, opacity: material.opacity, depthWrite: material.depthWrite });
          }
        }
      });
      state.root.add(wardrobeRoot);
      state.wardrobeLoaded = true;
      if (debugAvatar) canvas.dataset.observedNames = observedNames.join('|');
      applyItems(state.active || []);
    }, undefined, () => {});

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
      state.dragging = true;
      state.startY = event.clientX;
      state.startRotation = state.rotation;
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener('pointermove', (event) => {
      if (!state.dragging) return;
      state.rotation = state.startRotation + (event.clientX - state.startY) * 0.012;
    });
    const endDrag = () => { state.dragging = false; };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

    return { setItems(items) { state.active = items; applyItems(items); } };
  }

  window.WeatherStreetAvatar = { create };
})();

