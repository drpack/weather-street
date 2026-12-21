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
    const variants = new Map();
    const accessories = new Map();
    const state = { root: null, mixer: null, actions: [], rotation: 0, active: null, startY: 0, startRotation: 0, dragging: false };
    const choices = {
      top: {
        tee: 'tee', shortShirt: 'tee', thermalTop: 'tee',
        shirt: 'shirt', sweatshirt: 'sweatshirt', hoodie: 'sweatshirt', jacket: 'jacket',
      },
      bottom: { jeans: 'jeans', pants: 'jeans', thermalBottom: 'jeans', shorts: 'shorts' },
    };
    const priority = { tee: 1, thermalTop: 1, shortShirt: 2, shirt: 3, sweatshirt: 4, hoodie: 5, jacket: 6 };

    function resize() {
      const width = Math.max(1, stage.clientWidth);
      const height = Math.max(1, stage.clientHeight);
      camera.aspect = width / height;
      camera.fov = width < 410 ? 28 : 30;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
    }

    function choose(items, mapping, highest = null) {
      const candidates = items.filter((item) => item.worn && mapping[item.kind]);
      if (!candidates.length) return null;
      if (highest) candidates.sort((a, b) => (priority[b.kind] || 0) - (priority[a.kind] || 0));
      return mapping[candidates[0].kind];
    }

    function applyItems(items) {
      if (!state.root) return;
      const list = Array.isArray(items) ? items : [];
      const selectedTop = choose(list, choices.top, true);
      const selectedBottom = choose(list, choices.bottom);
      const shoesOn = list.some((item) => item.worn && item.kind === 'shoes');
      for (const [key, object] of variants) {
        if (key.startsWith('top.')) object.visible = key === `top.${selectedTop}`;
        else if (key.startsWith('bottom.')) object.visible = key === `bottom.${selectedBottom}`;
        else if (key === 'shoes') object.visible = shoesOn;
      }
      for (const [kind, object] of accessories) {
        object.visible = list.some((item) => item.worn && item.kind === kind);
      }
    }

    function accessory(name, material, geometry, position, scale = [1, 1, 1], rotation = [0, 0, 0]) {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = `Avatar.accessory.${name}`;
      mesh.position.set(...position);
      mesh.scale.set(...scale);
      mesh.rotation.set(...rotation);
      mesh.visible = false;
      state.root.add(mesh);
      const current = accessories.get(name) || new THREE.Group();
      if (!current.parent) {
        current.name = `Avatar.slot.${name}`;
        state.root.add(current);
        accessories.set(name, current);
      }
      current.add(mesh);
      return mesh;
    }

    function addWardrobeAccessories() {
      const fabric = new THREE.MeshStandardMaterial({ color: 0x344c50, roughness: 0.83 });
      const warmFabric = new THREE.MeshStandardMaterial({ color: 0x59613e, roughness: 0.9 });
      const gloveFabric = new THREE.MeshStandardMaterial({ color: 0x343b3c, roughness: 0.8 });
      const cap = new THREE.Group();
      cap.name = 'Avatar.slot.cap';
      const crown = new THREE.Mesh(new THREE.SphereGeometry(0.115, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), fabric);
      crown.position.set(0, 1.87, 0);
      crown.scale.set(1, 0.66, 0.98);
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.13, 0.018, 20), fabric);
      brim.position.set(0, 1.865, 0.04);
      cap.add(crown, brim); state.root.add(cap); accessories.set('cap', cap); cap.visible = false;
      const beanie = new THREE.Group();
      beanie.name = 'Avatar.slot.hat';
      const knit = new THREE.Mesh(new THREE.SphereGeometry(0.117, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), warmFabric);
      knit.position.set(0, 1.88, 0);
      knit.scale.set(1, 0.88, 1);
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.12, 0.035, 20), warmFabric);
      cuff.position.set(0, 1.84, 0);
      beanie.add(knit, cuff); state.root.add(beanie); accessories.set('hat', beanie); beanie.visible = false;
      const scarf = new THREE.Group();
      scarf.name = 'Avatar.slot.scarf';
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.035, 9, 24), fabric);
      ring.rotation.x = Math.PI / 2; ring.position.set(0, 1.61, 0);
      const end = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.17, 0.045), fabric);
      end.position.set(-0.035, 1.49, 0.085);
      scarf.add(ring, end); state.root.add(scarf); accessories.set('scarf', scarf); scarf.visible = false;
      const gloves = new THREE.Group(); gloves.name = 'Avatar.slot.gloves';
      for (const x of [-0.57, 0.57]) {
        const mitten = new THREE.Mesh(new THREE.SphereGeometry(0.073, 14, 10), gloveFabric);
        mitten.position.set(x, 0.98, 0); mitten.scale.set(1.2, 0.74, 0.68); gloves.add(mitten);
      }
      state.root.add(gloves); accessories.set('gloves', gloves); gloves.visible = false;
      const socks = new THREE.Group(); socks.name = 'Avatar.slot.socks';
      const sockMat = new THREE.MeshStandardMaterial({ color: 0x52605a, roughness: 0.9 });
      for (const x of [-0.15, 0.15]) {
        const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.057, 0.14, 12), sockMat);
        sock.position.set(x, 0.17, 0); socks.add(sock);
      }
      state.root.add(socks); accessories.set('socks', socks); socks.visible = false;
    }

    loader.load('./assets/avatar-mpfb.glb', (gltf) => {
      state.root = gltf.scene;
      state.root.rotation.y = state.rotation;
      state.root.traverse((object) => {
        if (!object.name) return;
        if (object.name.startsWith('Avatar.top.')) variants.set(`top.${object.name.slice('Avatar.top.'.length)}`, object);
        if (object.name.startsWith('Avatar.bottom.')) variants.set(`bottom.${object.name.slice('Avatar.bottom.'.length)}`, object);
        if (object.name === 'Avatar.shoes') variants.set('shoes', object);
      });
      scene.add(state.root);
      addWardrobeAccessories();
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
