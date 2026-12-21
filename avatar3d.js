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
    uniform float uInflate;
    uniform float uAngle;
    uniform float uRootTilt;
    uniform float uIdle;
    uniform float uAspect;
    uniform float uFocal;
    uniform float uCamera;
    varying vec3 vNormal;
    varying vec2 vUv;
    void main() {
      vec3 n = normalize(aNormal / max(uScale, vec3(0.001)));
      vec3 p = aPosition * uScale + n * uInflate + uPosition;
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
    uniform vec3 uSkinColor;
    uniform float uBaseTee;
    uniform float uBaseJeans;
    uniform float uBaseShoes;
    uniform float uRegionMin;
    uniform float uRegionMax;
    uniform float uRegionTint;
    uniform vec3 uTint;
    varying vec3 vNormal;
    varying vec2 vUv;
    void main() {
      vec4 texel = texture2D(uTexture, vUv);
      if (texel.a < 0.05) discard;
      if (uRegionTint > 0.5) {
        if (vUv.y < uRegionMin || vUv.y > uRegionMax) discard;
        float fabric = dot(texel.rgb, vec3(0.299, 0.587, 0.114));
        texel.rgb = uTint * (0.72 + fabric * 0.32);
        texel.a = 1.0;
      } else {
        if (uBaseTee < 0.5 && vUv.y > 0.55 && vUv.y < 0.83) texel = vec4(uSkinColor, 1.0);
        if (uBaseJeans < 0.5 && vUv.y > 0.055 && vUv.y < 0.56) texel = vec4(uSkinColor, 1.0);
        if (uBaseShoes < 0.5 && vUv.y <= 0.055) texel = vec4(uSkinColor, 1.0);
      }
      vec3 light = normalize(vec3(-0.45, 0.68, 0.72));
      float diffuse = max(dot(normalize(vNormal), light), 0.0);
      gl_FragColor = vec4(texel.rgb * (0.78 + diffuse * 0.25), texel.a);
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

  function surfaceMesh(gl, image, isBack, verticalSteps = 112, aroundSteps = 52) {
    const scratch = document.createElement('canvas');
    scratch.width = image.width;
    scratch.height = image.height;
    const context = scratch.getContext('2d', { willReadFrequently: true });
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, image.width, image.height).data;
    const raw = [];
    for (let y = 0; y < image.height; y += 1) {
      let left = image.width;
      let right = -1;
      for (let x = 0; x < image.width; x += 1) {
        if (pixels[(y * image.width + x) * 4 + 3] < 48) continue;
        left = Math.min(left, x);
        right = Math.max(right, x);
      }
      raw.push(right >= left ? [left, right] : null);
    }
    for (let y = 0; y < raw.length; y += 1) {
      if (raw[y]) continue;
      let previous = y - 1;
      while (previous >= 0 && !raw[previous]) previous -= 1;
      let next = y + 1;
      while (next < raw.length && !raw[next]) next += 1;
      raw[y] = previous >= 0 ? raw[previous] : next < raw.length ? raw[next] : [image.width / 2 - 1, image.width / 2 + 1];
    }
    const bounds = raw.map((entry, y) => {
      const lefts = [];
      const rights = [];
      for (let offset = -2; offset <= 2; offset += 1) {
        const sample = raw[Math.max(0, Math.min(raw.length - 1, y + offset))];
        lefts.push(sample[0]);
        rights.push(sample[1]);
      }
      lefts.sort((a, b) => a - b);
      rights.sort((a, b) => a - b);
      return [lefts[2], rights[2]];
    });
    const positions = [];
    const normals = [];
    const uvs = [];
    const indices = [];
    const size = aroundSteps + 1;
    const unitPerPixel = 2.12 / image.height;
    const start = isBack ? Math.PI / 2 : -Math.PI / 2;
    for (let row = 0; row <= verticalSteps; row += 1) {
      const sourceY = (row / verticalSteps) * (image.height - 1);
      const [left, right] = bounds[Math.round(sourceY)];
      const middle = (left + right) / 2;
      const radiusX = Math.max(0.008, ((right - left) / 2) * unitPerPixel);
      const radiusZ = Math.max(0.025, radiusX * 0.70);
      const centerX = (middle - image.width / 2) * unitPerPixel;
      const worldY = 1.04 - (sourceY / (image.height - 1)) * 2.12;
      for (let col = 0; col <= aroundSteps; col += 1) {
        const along = col / aroundSteps;
        const angle = start + along * Math.PI;
        const imageAcross = isBack ? (1 - Math.sin(angle)) / 2 : (1 + Math.sin(angle)) / 2;
        positions.push(centerX + Math.sin(angle) * radiusX, worldY, Math.cos(angle) * radiusZ);
        normals.push(Math.sin(angle), 0.08, Math.cos(angle));
        uvs.push((left + (right - left) * imageAcross) / image.width, 1 - sourceY / image.height);
      }
    }
    for (let row = 0; row < verticalSteps; row += 1) {
      for (let col = 0; col < aroundSteps; col += 1) {
        const a = row * size + col;
        const b = a + size;
        indices.push(a, a + 1, b, a + 1, b + 1, b);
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

  function createImageTexture(gl, image) {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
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
    const uniforms = (program, names) => Object.fromEntries(names.map((name) => [name, gl.getUniformLocation(program, name)]));
    const solidUniforms = uniforms(solidProgram, ['uPosition', 'uScale', 'uZRotation', 'uAngle', 'uRootTilt', 'uIdle', 'uAspect', 'uFocal', 'uCamera', 'uColor']);
    const textureUniforms = uniforms(faceProgram, ['uPosition', 'uScale', 'uInflate', 'uAngle', 'uRootTilt', 'uIdle', 'uAspect', 'uFocal', 'uCamera', 'uTexture', 'uSkinColor', 'uBaseTee', 'uBaseJeans', 'uBaseShoes', 'uRegionMin', 'uRegionMax', 'uRegionTint', 'uTint']);
    const model = { items: [], angle: -0.08, velocity: 0, pointerX: null, dragId: null, frontTexture: null, backTexture: null, frontMesh: null, backMesh: null, alive: true };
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

    function drawSurface(mesh, texture, time, region = null) {
      if (!mesh || !texture) return;
      gl.useProgram(faceProgram);
      bindMesh(gl, faceProgram, mesh, true);
      gl.uniform3f(textureUniforms.uPosition, 0, 0, 0);
      gl.uniform3f(textureUniforms.uScale, 1, 1, 1);
      gl.uniform1f(textureUniforms.uInflate, region?.inflate || 0);
      gl.uniform1f(textureUniforms.uAngle, model.angle);
      gl.uniform1f(textureUniforms.uRootTilt, Math.sin(time * 1.2) * (noMotion ? 0 : 0.006));
      gl.uniform1f(textureUniforms.uIdle, Math.sin(time * 2.15) * (noMotion ? 0 : 0.008));
      gl.uniform1f(textureUniforms.uAspect, canvas.width / canvas.height);
      gl.uniform1f(textureUniforms.uFocal, Math.min(2.78, (canvas.width / canvas.height) * 3.02 / 0.64));
      gl.uniform1f(textureUniforms.uCamera, 3.05);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.uniform1i(textureUniforms.uTexture, 0);
      gl.uniform3fv(textureUniforms.uSkinColor, colors.skin.slice(0, 3));
      const tops = model.items.filter((item) => ['thermalTop', 'tee', 'shortShirt', 'shirt', 'sweatshirt', 'hoodie', 'jacket'].includes(item.kind));
      const bottoms = model.items.filter((item) => ['thermalBottom', 'pants', 'jeans', 'shorts'].includes(item.kind));
      const shoes = model.items.filter((item) => item.kind === 'shoes');
      const baseTee = tops.length === 1 && tops[0].kind === 'tee';
      const baseJeans = bottoms.length === 1 && bottoms[0].kind === 'jeans' && /тонк/i.test(bottoms[0].label);
      const baseShoes = shoes.length === 1 && /кроссов/i.test(shoes[0].label) && !/непромок/i.test(shoes[0].label);
      gl.uniform1f(textureUniforms.uBaseTee, baseTee ? 1 : 0);
      gl.uniform1f(textureUniforms.uBaseJeans, baseJeans ? 1 : 0);
      gl.uniform1f(textureUniforms.uBaseShoes, baseShoes ? 1 : 0);
      gl.uniform1f(textureUniforms.uRegionMin, region?.min ?? 0);
      gl.uniform1f(textureUniforms.uRegionMax, region?.max ?? 1);
      gl.uniform1f(textureUniforms.uRegionTint, region ? 1 : 0);
      const tint = region?.color || [1, 1, 1];
      gl.uniform3fv(textureUniforms.uTint, tint);
      gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
    }

    function drawGarment(region, color, layer, time) {
      const garment = { ...region, color: color.slice(0, 3), inflate: 0.003 + layer * 0.006 };
      drawSurface(model.frontMesh, model.frontTexture, time, garment);
      drawSurface(model.backMesh, model.backTexture, time, garment);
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

      draw([0, -1.045, -0.05], [0.36, 0.035, 0.20], [0.08, 0.12, 0.10, 0.30], 0, 0.34, time);
      drawSurface(model.frontMesh, model.frontTexture, time);
      drawSurface(model.backMesh, model.backTexture, time);
      const armSway = noMotion ? 0 : Math.sin(time * 1.4) * 0.025;

      const tops = model.items.filter((item) => ['thermalTop', 'tee', 'shortShirt', 'shirt', 'sweatshirt', 'hoodie', 'jacket'].includes(item.kind));
      tops.forEach((item, index) => {
        if (tops.length === 1 && item.kind === 'tee') return;
        drawGarment({ min: 0.55, max: 0.84 }, colors[item.kind] || colors.tee, index, time);
      });

      const bottoms = model.items.filter((item) => ['thermalBottom', 'pants', 'jeans', 'shorts'].includes(item.kind));
      bottoms.forEach((item, index) => {
        if (bottoms.length === 1 && item.kind === 'jeans' && /тонк/i.test(item.label)) return;
        const region = item.kind === 'shorts' ? { min: 0.34, max: 0.56 } : { min: 0.055, max: 0.56 };
        drawGarment(region, colors[item.kind] || colors.pants, tops.length + index, time);
      });

      if (model.items.some((item) => item.kind === 'socks' && item.worn)) {
        const socks = model.items.find((item) => item.kind === 'socks');
        const long = /длин|тёпл|тепл/i.test(socks.label);
        drawGarment({ min: 0.045, max: long ? 0.125 : 0.085 }, colors.socks, tops.length + bottoms.length, time);
      }
      if (model.items.some((item) => item.kind === 'shoes' && item.worn)) {
        const shoes = model.items.filter((item) => item.kind === 'shoes');
        const baseSneakers = shoes.length === 1 && /кроссов/i.test(shoes[0].label) && !/непромок/i.test(shoes[0].label);
        if (!baseSneakers) drawGarment({ min: 0, max: shoes.some((item) => /сапог/i.test(item.label)) ? 0.10 : 0.055 }, colors.shoes, tops.length + bottoms.length + 2, time);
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

    const frontImage = new Image();
    frontImage.onload = () => {
      model.frontTexture = createImageTexture(gl, frontImage);
      model.frontMesh = surfaceMesh(gl, frontImage, false);
    };
    frontImage.src = new URL('./assets/avatar-front.png', document.baseURI).href;
    const backImage = new Image();
    backImage.onload = () => {
      model.backTexture = createImageTexture(gl, backImage);
      model.backMesh = surfaceMesh(gl, backImage, true);
    };
    backImage.src = new URL('./assets/avatar-back.png', document.baseURI).href;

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
