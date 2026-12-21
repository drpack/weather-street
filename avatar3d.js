(() => {
  const vertexSource = `
    attribute vec3 aPosition;
    attribute vec3 aNormal;
    uniform vec3 uPosition;
    uniform vec3 uScale;
    uniform float uZRotation;
    uniform float uAngle;
    uniform float uRootTilt;
    uniform float uIdle;
    uniform float uAspect;
    uniform float uFocal;
    uniform float uCamera;
    varying vec3 vNormal;
    void main() {
      vec3 p = aPosition * uScale;
      vec3 n = aNormal / max(uScale, vec3(0.001));
      float cz = cos(uZRotation);
      float sz = sin(uZRotation);
      p = vec3(p.x * cz - p.y * sz, p.x * sz + p.y * cz, p.z);
      n = vec3(n.x * cz - n.y * sz, n.x * sz + n.y * cz, n.z);
      p += uPosition;
      p.y += uIdle;
      float cr = cos(uRootTilt);
      float sr = sin(uRootTilt);
      p = vec3(p.x * cr - p.y * sr, p.x * sr + p.y * cr, p.z);
      n = vec3(n.x * cr - n.y * sr, n.x * sr + n.y * cr, n.z);
      float cy = cos(uAngle);
      float sy = sin(uAngle);
      p = vec3(p.x * cy + p.z * sy, p.y, -p.x * sy + p.z * cy);
      n = vec3(n.x * cy + n.z * sy, n.y, -n.x * sy + n.z * cy);
      float depth = uCamera - p.z;
      float z = clamp((depth - 0.15) / 8.0, 0.0, 1.0) * 2.0 - 1.0;
      gl_Position = vec4(p.x * uFocal / (depth * uAspect), p.y * uFocal / depth, z, 1.0);
      vNormal = normalize(n);
    }
  `;

  const fragmentSource = `
    precision mediump float;
    uniform vec4 uColor;
    varying vec3 vNormal;
    void main() {
      vec3 light = normalize(vec3(-0.45, 0.68, 0.72));
      float diffuse = max(dot(normalize(vNormal), light), 0.0);
      float rim = pow(1.0 - abs(normalize(vNormal).z), 2.0) * 0.12;
      vec3 color = uColor.rgb * (0.50 + diffuse * 0.52) + vec3(rim);
      gl_FragColor = vec4(color, uColor.a);
    }
  `;

  const textureVertexSource = `
    attribute vec3 aPosition;
    attribute vec3 aNormal;
    attribute vec2 aUv;
    uniform vec3 uPosition;
    uniform vec3 uScale;
    uniform float uAngle;
    uniform float uRootTilt;
    uniform float uIdle;
    uniform float uAspect;
    uniform float uFocal;
    uniform float uCamera;
    varying vec3 vNormal;
    varying vec2 vUv;
    void main() {
      vec3 p = aPosition * uScale + uPosition;
      vec3 n = normalize(aNormal / max(uScale, vec3(0.001)));
      p.y += uIdle;
      float cr = cos(uRootTilt);
      float sr = sin(uRootTilt);
      p = vec3(p.x * cr - p.y * sr, p.x * sr + p.y * cr, p.z);
      n = vec3(n.x * cr - n.y * sr, n.x * sr + n.y * cr, n.z);
      float cy = cos(uAngle);
      float sy = sin(uAngle);
      p = vec3(p.x * cy + p.z * sy, p.y, -p.x * sy + p.z * cy);
      n = vec3(n.x * cy + n.z * sy, n.y, -n.x * sy + n.z * cy);
      float depth = uCamera - p.z;
      float z = clamp((depth - 0.15) / 8.0, 0.0, 1.0) * 2.0 - 1.0;
      gl_Position = vec4(p.x * uFocal / (depth * uAspect), p.y * uFocal / depth, z, 1.0);
      vNormal = normalize(n);
      vUv = aUv;
    }
  `;

  const textureFragmentSource = `
    precision mediump float;
    uniform sampler2D uTexture;
    varying vec3 vNormal;
    varying vec2 vUv;
    void main() {
      vec4 texel = texture2D(uTexture, vUv);
      if (texel.a < 0.05) discard;
      vec3 light = normalize(vec3(-0.45, 0.68, 0.72));
      float diffuse = max(dot(normalize(vNormal), light), 0.0);
      gl_FragColor = vec4(texel.rgb * (0.72 + diffuse * 0.31), texel.a);
    }
  `;

  const colors = {
    skin: [0.74, 0.42, 0.30, 1], hair: [0.12, 0.075, 0.055, 1],
    thermalTop: [0.72, 0.79, 0.77, 1], tee: [0.88, 0.88, 0.83, 1],
    shortShirt: [0.38, 0.55, 0.51, 1], shirt: [0.31, 0.48, 0.42, 1],
    sweatshirt: [0.29, 0.38, 0.34, 1], hoodie: [0.20, 0.31, 0.29, 1],
    jacket: [0.18, 0.27, 0.22, 1], thermalBottom: [0.70, 0.78, 0.75, 1],
    pants: [0.20, 0.27, 0.25, 1], jeans: [0.17, 0.28, 0.38, 1],
    shorts: [0.34, 0.46, 0.39, 1], socks: [0.72, 0.73, 0.68, 1],
    shoes: [0.24, 0.30, 0.27, 1], cap: [0.69, 0.65, 0.55, 1],
    hat: [0.24, 0.33, 0.28, 1], scarf: [0.62, 0.31, 0.21, 1],
    gloves: [0.21, 0.28, 0.25, 1],
  };

  function makeShader(gl, type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const error = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error(error || 'Не удалось подготовить 3D-графику.');
    }
    return shader;
  }

  function makeProgram(gl, vertex, fragment) {
    const program = gl.createProgram();
    gl.attachShader(program, makeShader(gl, gl.VERTEX_SHADER, vertex));
    gl.attachShader(program, makeShader(gl, gl.FRAGMENT_SHADER, fragment));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || 'Не удалось собрать 3D-сцену.');
    return program;
  }

  function sphereMesh(gl, rings = 20, segments = 28) {
    const positions = [];
    const normals = [];
    const indices = [];
    for (let ring = 0; ring <= rings; ring += 1) {
      const phi = (ring / rings) * Math.PI;
      for (let segment = 0; segment <= segments; segment += 1) {
        const theta = (segment / segments) * Math.PI * 2;
        const point = [Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta)];
        positions.push(...point);
        normals.push(...point);
      }
    }
    for (let ring = 0; ring < rings; ring += 1) {
      for (let segment = 0; segment < segments; segment += 1) {
        const a = ring * (segments + 1) + segment;
        const b = a + segments + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    return meshFromArrays(gl, positions, normals, indices);
  }

  function faceMesh(gl, xRadius = 0.79, yRadius = 0.86, slices = 34) {
    const positions = [];
    const normals = [];
    const uvs = [];
    const indices = [];
    const size = slices + 1;
    for (let row = 0; row <= slices; row += 1) {
      const y = ((row / slices) * 2 - 1) * yRadius;
      for (let col = 0; col <= slices; col += 1) {
        const x = ((col / slices) * 2 - 1) * xRadius;
        const inside = (x * x) / (xRadius * xRadius) + (y * y) / (yRadius * yRadius);
        const z = Math.sqrt(Math.max(0.008, 1 - inside));
        positions.push(x, y, z + 0.015);
        normals.push(x, y, z);
        uvs.push(col / slices, 1 - row / slices);
      }
    }
    for (let row = 0; row < slices; row += 1) {
      for (let col = 0; col < slices; col += 1) {
        const a = row * size + col;
        const b = a + size;
        const centerX = (((col + 0.5) / slices) * 2 - 1) * xRadius;
        const centerY = (((row + 0.5) / slices) * 2 - 1) * yRadius;
        if ((centerX * centerX) / (xRadius * xRadius) + (centerY * centerY) / (yRadius * yRadius) <= 1) {
          indices.push(a, a + 1, b, a + 1, b + 1, b);
        }
      }
    }
    return meshFromArrays(gl, positions, normals, indices, uvs);
  }

  function meshFromArrays(gl, positions, normals, indices, uvs) {
    const result = {
      position: gl.createBuffer(),
      normal: gl.createBuffer(),
      index: gl.createBuffer(),
      uv: uvs ? gl.createBuffer() : null,
      count: indices.length,
    };
    gl.bindBuffer(gl.ARRAY_BUFFER, result.position);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, result.normal);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(normals), gl.STATIC_DRAW);
    if (uvs) {
      gl.bindBuffer(gl.ARRAY_BUFFER, result.uv);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(uvs), gl.STATIC_DRAW);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, result.index);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
    return result;
  }

  function bindMesh(gl, program, mesh, isTextured = false) {
    const position = gl.getAttribLocation(program, 'aPosition');
    const normal = gl.getAttribLocation(program, 'aNormal');
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.position);
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.normal);
    gl.enableVertexAttribArray(normal);
    gl.vertexAttribPointer(normal, 3, gl.FLOAT, false, 0, 0);
    if (isTextured) {
      const uv = gl.getAttribLocation(program, 'aUv');
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.uv);
      gl.enableVertexAttribArray(uv);
      gl.vertexAttribPointer(uv, 2, gl.FLOAT, false, 0, 0);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.index);
  }

  function createFaceTexture(gl, image) {
    const texture = gl.createTexture();
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 300;
    const context = canvas.getContext('2d');
    context.clearRect(0, 0, canvas.width, canvas.height);
    const cropX = Math.max(0, Math.round(image.width * 0.31));
    const cropY = 0;
    const cropWidth = Math.min(image.width - cropX, Math.round(image.width * 0.38));
    const cropHeight = Math.min(image.height, Math.round(image.width * 0.40));
    context.drawImage(image, cropX, cropY, cropWidth, cropHeight, 0, 0, canvas.width, canvas.height);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return texture;
  }

  function create(canvas, fallbackImage) {
    let gl;
    try {
      gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true });
    } catch (error) {
      gl = null;
    }
    if (!gl) {
      fallbackImage.hidden = false;
      canvas.hidden = true;
      return { setItems: () => {} };
    }

    const solidProgram = makeProgram(gl, vertexSource, fragmentSource);
    const faceProgram = makeProgram(gl, textureVertexSource, textureFragmentSource);
    const sphere = sphereMesh(gl);
    const face = faceMesh(gl);
    const uniforms = (program, names) => Object.fromEntries(names.map((name) => [name, gl.getUniformLocation(program, name)]));
    const solidUniforms = uniforms(solidProgram, ['uPosition', 'uScale', 'uZRotation', 'uAngle', 'uRootTilt', 'uIdle', 'uAspect', 'uFocal', 'uCamera', 'uColor']);
    const faceUniforms = uniforms(faceProgram, ['uPosition', 'uScale', 'uAngle', 'uRootTilt', 'uIdle', 'uAspect', 'uFocal', 'uCamera', 'uTexture']);
    const model = { items: [], angle: -0.08, velocity: 0, pointerX: null, dragId: null, faceTexture: null, alive: true };
    const noMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function resize() {
      const bounds = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(1, Math.round(bounds.width * dpr));
      const height = Math.max(1, Math.round(bounds.height * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
    }

    function draw(center, scale, color, zRotation = 0, alpha = 1, time = 0) {
      gl.useProgram(solidProgram);
      bindMesh(gl, solidProgram, sphere);
      gl.uniform3fv(solidUniforms.uPosition, center);
      gl.uniform3fv(solidUniforms.uScale, scale);
      gl.uniform1f(solidUniforms.uZRotation, zRotation);
      gl.uniform1f(solidUniforms.uAngle, model.angle);
      gl.uniform1f(solidUniforms.uRootTilt, Math.sin(time * 1.2) * (noMotion ? 0 : 0.009));
      gl.uniform1f(solidUniforms.uIdle, Math.sin(time * 2.15) * (noMotion ? 0 : 0.010));
      gl.uniform1f(solidUniforms.uAspect, canvas.width / canvas.height);
      gl.uniform1f(solidUniforms.uFocal, Math.min(2.78, (canvas.width / canvas.height) * 3.02 / 0.64));
      gl.uniform1f(solidUniforms.uCamera, 3.05);
      gl.uniform4f(solidUniforms.uColor, color[0], color[1], color[2], alpha);
      gl.drawElements(gl.TRIANGLES, sphere.count, gl.UNSIGNED_SHORT, 0);
    }

    function drawFace(time) {
      if (!model.faceTexture) return;
      gl.useProgram(faceProgram);
      bindMesh(gl, faceProgram, face, true);
      gl.uniform3f(faceUniforms.uPosition, Math.sin(time * 1.4) * (noMotion ? 0 : 0.004), 0.77, 0.005);
      gl.uniform3f(faceUniforms.uScale, 0.205, 0.235, 0.175);
      gl.uniform1f(faceUniforms.uAngle, model.angle);
      gl.uniform1f(faceUniforms.uRootTilt, Math.sin(time * 1.2) * (noMotion ? 0 : 0.009));
      gl.uniform1f(faceUniforms.uIdle, Math.sin(time * 2.15) * (noMotion ? 0 : 0.010));
      gl.uniform1f(faceUniforms.uAspect, canvas.width / canvas.height);
      gl.uniform1f(faceUniforms.uFocal, Math.min(2.78, (canvas.width / canvas.height) * 3.02 / 0.64));
      gl.uniform1f(faceUniforms.uCamera, 3.05);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, model.faceTexture);
      gl.uniform1i(faceUniforms.uTexture, 0);
      gl.drawElements(gl.TRIANGLES, face.count, gl.UNSIGNED_SHORT, 0);
    }

    function renderFrame(now) {
      if (!model.alive) return;
      const time = now / 1000;
      if (model.dragId == null && !noMotion) {
        model.angle += model.velocity;
        model.velocity *= 0.93;
        if (Math.abs(model.velocity) < 0.00015) model.velocity = 0;
      }
      resize();
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

      const skin = colors.skin;
      const hair = colors.hair;
      const sway = noMotion ? 0 : Math.sin(time * 1.6) * 0.018;
      draw([0, -1.045, -0.05], [0.36, 0.035, 0.20], [0.08, 0.12, 0.10, 0.30], 0, 0.34, time);

      // Hair volume, head, neck and the lightly animated ponytail.
      draw([0, 0.72, -0.035], [0.218, 0.250, 0.185], hair, 0, 1, time);
      draw([-0.015 + sway, 0.45, -0.015], [0.082, 0.115, 0.088], skin, 0, 1, time);
      draw([0, 0.77, 0.008], [0.205, 0.235, 0.175], skin, 0, 1, time);
      draw([0.105 + sway, 0.47, -0.17], [0.077, 0.13, 0.078], hair, 0.06, 1, time);
      draw([0.105 + sway * 1.4, 0.34, -0.18], [0.069, 0.115, 0.070], hair, -0.08, 1, time);
      draw([0.08 + sway * 1.7, 0.235, -0.17], [0.060, 0.105, 0.062], hair, 0.02, 1, time);
      drawFace(time);

      // Skin mannequin base. Garment shells are drawn over it with rounded volume.
      draw([0, 0.17, 0], [0.265, 0.35, 0.15], skin, 0, 1, time);
      draw([0, -0.27, 0], [0.224, 0.16, 0.135], skin, 0, 1, time);
      const armSway = noMotion ? 0 : Math.sin(time * 1.4) * 0.025;
      for (const sign of [-1, 1]) {
        draw([sign * 0.265, 0.16, 0], [0.083, 0.285, 0.087], skin, sign * (0.10 + armSway), 1, time);
        draw([sign * 0.315, -0.14, 0.02], [0.073, 0.105, 0.080], skin, sign * 0.1, 1, time);
      }
      for (const sign of [-1, 1]) draw([sign * 0.112, -0.66, 0], [0.108, 0.36, 0.112], skin, sign * 0.035, 1, time);
      for (const sign of [-1, 1]) draw([sign * 0.12, -1.015, 0.065], [0.125, 0.075, 0.215], skin, sign * -0.035, 1, time);

      const tops = model.items.filter((item) => ['thermalTop', 'tee', 'shortShirt', 'shirt', 'sweatshirt', 'hoodie', 'jacket'].includes(item.kind));
      tops.forEach((item, index) => {
        const thickness = index * 0.008;
        const color = colors[item.kind] || colors.tee;
        const outer = item.kind === 'jacket';
        const longSleeve = !['tee', 'shortShirt'].includes(item.kind);
        draw([0, outer ? 0.10 : 0.17, thickness * 0.45], [0.271 + thickness, (outer ? 0.42 : 0.35) + thickness, 0.158 + thickness], color, 0, 1, time);
        for (const sign of [-1, 1]) {
          const sleeveLength = longSleeve ? 0.285 : 0.135;
          const sleeveY = longSleeve ? 0.15 : 0.245;
          draw([sign * (0.265 + thickness * 0.6), sleeveY, thickness * 0.42], [0.089 + thickness * 0.35, sleeveLength + thickness, 0.092 + thickness * 0.35], color, sign * (0.10 + armSway), 1, time);
        }
      });

      const bottoms = model.items.filter((item) => ['thermalBottom', 'pants', 'jeans', 'shorts'].includes(item.kind));
      bottoms.forEach((item, index) => {
        const thickness = index * 0.008;
        const color = colors[item.kind] || colors.pants;
        const short = item.kind === 'shorts';
        draw([0, -0.27, 0.006 + thickness], [0.232 + thickness, 0.17 + thickness, 0.143 + thickness], color, 0, 1, time);
        for (const sign of [-1, 1]) {
          draw([sign * 0.112, short ? -0.43 : -0.66, 0.009 + thickness], [0.116 + thickness, (short ? 0.21 : 0.36) + thickness, 0.118 + thickness], color, sign * 0.035, 1, time);
        }
      });

      if (model.items.some((item) => item.kind === 'socks' && item.worn)) {
        const socks = model.items.find((item) => item.kind === 'socks');
        const long = /длин|тёпл|тепл/i.test(socks.label);
        for (const sign of [-1, 1]) draw([sign * 0.112, long ? -0.91 : -0.94, 0.01], [0.067, long ? 0.145 : 0.095, 0.082], colors.socks, 0, 1, time);
      }
      if (model.items.some((item) => item.kind === 'shoes' && item.worn)) {
        const boots = model.items.some((item) => item.kind === 'shoes' && /сапог/i.test(item.label));
        for (const sign of [-1, 1]) {
          draw([sign * 0.12, boots ? -0.985 : -1.015, 0.075], [boots ? 0.126 : 0.125, boots ? 0.12 : 0.075, boots ? 0.16 : 0.215], colors.shoes, sign * -0.035, 1, time);
        }
      }
      if (model.items.some((item) => item.kind === 'scarf' && item.worn)) {
        draw([0, 0.48, 0.015], [0.18, 0.073, 0.165], colors.scarf, 0, 1, time);
        draw([0.12, 0.30, 0.11], [0.055, 0.17, 0.050], colors.scarf, -0.12, 1, time);
      }
      if (model.items.some((item) => item.kind === 'cap' && item.worn)) {
        draw([0, 0.995, 0.005], [0.182, 0.070, 0.174], colors.cap, 0, 1, time);
        draw([0, 0.97, 0.16], [0.18, 0.028, 0.11], colors.cap, 0, 1, time);
      } else if (model.items.some((item) => item.kind === 'hat' && item.worn)) {
        draw([0, 0.985, 0], [0.179, 0.10, 0.17], colors.hat, 0, 1, time);
        draw([0, 0.93, 0], [0.190, 0.035, 0.18], colors.hat, 0, 1, time);
      }
      if (model.items.some((item) => item.kind === 'gloves' && item.worn)) {
        for (const sign of [-1, 1]) draw([sign * 0.315, -0.14, 0.035], [0.078, 0.108, 0.083], colors.gloves, sign * 0.1, 1, time);
      }
      requestAnimationFrame(renderFrame);
    }

    const faceImage = new Image();
    faceImage.onload = () => { model.faceTexture = createFaceTexture(gl, faceImage); };
    faceImage.src = new URL('./assets/avatar-front.png', document.baseURI).href;

    canvas.addEventListener('pointerdown', (event) => {
      model.dragId = event.pointerId;
      model.pointerX = event.clientX;
      model.velocity = 0;
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener('pointermove', (event) => {
      if (model.dragId !== event.pointerId || model.pointerX == null) return;
      const delta = event.clientX - model.pointerX;
      model.pointerX = event.clientX;
      const rotation = delta * 0.012;
      model.angle += rotation;
      model.velocity = rotation;
    });
    const stopDrag = (event) => {
      if (event.pointerId !== model.dragId) return;
      model.dragId = null;
      model.pointerX = null;
    };
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((name) => canvas.addEventListener(name, stopDrag));
    canvas.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      model.angle += event.key === 'ArrowLeft' ? -0.35 : 0.35;
    });
    canvas.addEventListener('webglcontextlost', (event) => { event.preventDefault(); model.alive = false; });
    canvas.addEventListener('webglcontextrestored', () => window.location.reload());
    new ResizeObserver(resize).observe(canvas);
    requestAnimationFrame(renderFrame);

    return {
      setItems(items) {
        model.items = items.filter((item) => item.worn);
      },
    };
  }

  window.WeatherStreetAvatar = { create };
})();
