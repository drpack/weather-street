(() => {
  const THREE = window.THREE;

  function create(canvas, fallback) {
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
    const state = { root: null, mixer: null, actions: [], bones: {}, rotation: 0, active: null, startY: 0, startRotation: 0, dragging: false };
    const aliases = { shirt: 'longShirt', pants: 'sportsPants', jacket: 'midJacket' };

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

    function applyItems(items) {
      if (!state.root) return;
      const list = Array.isArray(items) ? items : [];
      for (const objects of wearables.values()) for (const object of objects) object.visible = false;
      for (const item of list) {
        if (!item.worn) continue;
        const kind = aliases[item.kind] || item.kind;
        for (const object of wearables.get(kind) || []) object.visible = true;
      }
    }

    function addGloves() {
      for (const [kind, color] of [['thinGloves', 0x384648], ['thickGloves', 0x263334]]) {
        const group = new THREE.Group();
        group.name = `Avatar.slot.${kind}`;
        const material = new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
        for (const x of [-0.34, 0.34]) {
          const glove = new THREE.Mesh(new THREE.SphereGeometry(0.064, 16, 12), material);
          glove.position.set(x, 0.82, 0.025);
          glove.scale.set(0.75, 1.25, 0.68);
          group.add(glove);
        }
        state.root.add(group);
        addWearable(kind, group);
      }
    }

    loader.load('./assets/avatar-meshy-modular.glb', (gltf) => {
      state.root = gltf.scene;
      state.root.rotation.y = state.rotation;
      state.root.traverse((object) => {
        if (object.isBone && object.name.includes('mixamorig:')) {
          const shortName = object.name.split(':').pop();
          if (['Head', 'Spine', 'Spine1', 'Spine2'].includes(shortName)) state.bones[shortName] = { bone: object, base: object.rotation.clone() };
        }
        if (!object.isMesh) return;
        const match = object.name.match(/^Avatar\.(top|bottom|footwear|slot)\.([^\.]+)/);
        if (!match) return;
        const kind = match[1] === 'footwear' || match[1] === 'slot' ? match[2] : match[2];
        object.visible = false;
        addWearable(kind, object);
      });
      scene.add(state.root);
      addGloves();
      state.mixer = new THREE.AnimationMixer(state.root);
      for (const clip of gltf.animations || []) {
        const action = state.mixer.clipAction(clip);
        action.play();
        state.actions.push(action);
      }
      applyItems(state.active || []);
      canvas.hidden = false;
      fallback.hidden = true;
      resize();
    }, undefined, () => {
      canvas.hidden = true;
      fallback.hidden = false;
    });

    const clock = new THREE.Clock();
    function frame() {
      requestAnimationFrame(frame);
      const delta = Math.min(clock.getDelta(), 0.05);
      if (state.mixer) state.mixer.update(delta);
      if (state.root) {
        state.root.rotation.y = state.rotation;
        if (!state.actions.length) state.root.position.y = Math.sin(performance.now() * 0.0014) * 0.004;
        if (!state.actions.length) {
          const time = performance.now() * 0.001;
          const head = state.bones.Head;
          const spine = state.bones.Spine2;
          if (head) head.bone.rotation.y = head.base.y + Math.sin(time * 0.65) * 0.012;
          if (spine) spine.bone.rotation.z = spine.base.z + Math.sin(time * 0.72) * 0.006;
        }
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

