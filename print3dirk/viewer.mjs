const startYaw = -0.74;
const startPitch = 0.39;
const clampPitch = value => Math.max(-1.35, Math.min(1.35, value));

function fitMesh(vertices, faceLimit) {
  const count = Math.floor((vertices?.length || 0) / 9);
  if (!count) throw new Error('В модели нет граней для просмотра.');
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < count * 9; i++) {
    const axis = i % 3;
    const value = vertices[i];
    if (!Number.isFinite(value)) throw new Error('Некорректные координаты модели.');
    min[axis] = Math.min(min[axis], value);
    max[axis] = Math.max(max[axis], value);
  }
  const span = max.map((value, i) => value - min[i]);
  const radius = Math.hypot(...span) / 2;
  if (!radius) throw new Error('Недостаточные размеры модели.');
  const center = min.map((v, i) => v + span[i] / 2);
  const faces = Math.min(count, faceLimit);
  const points = new Float32Array(faces * 9);
  for (let f = 0; f < faces; f++) {
    const offset = Math.floor(f * count / faces) * 9;
    for (let k = 0; k < 9; k++) points[f * 9 + k] = (vertices[offset + k] - center[k % 3]) / radius;
  }
  const floor = -span[2] / (radius * 2);
  const grid = [];
  for (let i = -7; i <= 7; i++) {
    const k = i / 5;
    grid.push(k, -1.4, floor, k, 1.4, floor, -1.4, k, floor, 1.4, k, floor);
  }
  return { points, faces, grid: new Float32Array(grid) };
}

const vertexSource = `
  attribute vec3 position;
  attribute vec3 normal;
  uniform vec4 camera;
  uniform vec2 scale;
  varying vec3 eyeNormal;
  vec3 rotate(vec3 p) {
    float x = dot(p.xy, camera.xy);
    float d = dot(p.xy, vec2(-camera.y, camera.x));
    return vec3(x, p.z * camera.z - d * camera.w, d * camera.z + p.z * camera.w);
  }
  void main() {
    vec3 p = rotate(position);
    eyeNormal = rotate(normal);
    gl_Position = vec4(p.xy * scale, -p.z * 0.35, 1.0);
  }
`;
const fragmentSource = `
  precision mediump float;
  uniform bool grid;
  varying vec3 eyeNormal;
  void main() {
    if (grid) {
      gl_FragColor = vec4(0.153, 0.259, 0.369, 1.0);
    } else {
      vec3 n = normalize(eyeNormal);
      if (n.z < 0.0) n = -n;
      float diffuse = max(dot(n, vec3(-0.49, 0.68, 0.55)), 0.0);
      float sheen = pow(max(dot(n, vec3(-0.27, 0.37, 0.889)), 0.0), 22.0);
      vec3 base = mix(vec3(0.106, 0.366, 0.54), vec3(0.275, 0.753, 1.0), diffuse);
      gl_FragColor = vec4(mix(base, vec3(0.61, 0.9, 1.0), sheen * 0.88), 1.0);
    }
  }
`;

function gpuRenderer(gl, mesh) {
  const program = gl.createProgram();
  const buffers = [];
  function upload(data) {
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    buffers.push(buffer);
    return buffer;
  }
  for (const [type, source] of [[gl.VERTEX_SHADER, vertexSource], [gl.FRAGMENT_SHADER, fragmentSource]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    throw new Error('Не удалось подготовить графический просмотр.');
  }
  const locations = Object.fromEntries(['camera', 'scale', 'grid'].map(name => [name, gl.getUniformLocation(program, name)]));
  const position = gl.getAttribLocation(program, 'position');
  const normal = gl.getAttribLocation(program, 'normal');
  const { points } = mesh;
  const normals = new Float32Array(points.length);
  for (let i = 0; i < normals.length; i += 9) {
    const a = points[i + 3] - points[i], b = points[i + 4] - points[i + 1], c = points[i + 5] - points[i + 2];
    const d = points[i + 6] - points[i], e = points[i + 7] - points[i + 1], f = points[i + 8] - points[i + 2];
    const x = b * f - c * e, y = c * d - a * f, z = a * e - b * d;
    const size = Math.hypot(x, y, z) || 1;
    for (let j = 0; j < 9; j += 3) {
      normals[i + j] = x / size;
      normals[i + j + 1] = y / size;
      normals[i + j + 2] = z / size;
    }
  }
  const positionsBuffer = upload(points);
  const normalsBuffer = upload(normals);
  const gridBuffer = upload(mesh.grid);
  function bind(location, buffer) {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.vertexAttribPointer(location, 3, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(location);
  }
  return {
    draw(width, height, scale, cos, sin, cp, sp) {
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.clearColor(12 / 255, 25 / 255, 48 / 255, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(program);
      gl.uniform4f(locations.camera, cos, sin, cp, sp);
      gl.uniform2f(locations.scale, 2 * scale / width, 2 * scale / height);
      gl.disable(gl.DEPTH_TEST);
      gl.uniform1i(locations.grid, 1);
      bind(position, gridBuffer);
      gl.disableVertexAttribArray(normal);
      gl.vertexAttrib3f(normal, 0, 0, 1);
      gl.drawArrays(gl.LINES, 0, mesh.grid.length / 3);
      gl.enable(gl.DEPTH_TEST);
      gl.uniform1i(locations.grid, 0);
      bind(position, positionsBuffer);
      bind(normal, normalsBuffer);
      gl.drawArrays(gl.TRIANGLES, 0, mesh.faces * 3);
    },
    dispose() {
      gl.useProgram(null);
      for (const buffer of buffers) gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    }
  };
}

function canvasRenderer(ctx, mesh) {
  const { points, faces, grid } = mesh;
  const projected = new Float32Array(points.length);
  const depths = new Float32Array(faces);
  const order = Array.from({ length: faces }, (_, i) => i);
  const shades = Array.from({ length: 64 }, (_, i) => {
    const t = i / 63;
    return 'rgb(' + Math.round(27 + 108 * t) + ',' + Math.round(93 + 128 * t) + ',' + Math.round(138 + 117 * t) + ')';
  });
  return {
    draw(width, height, scale, cos, sin, cp, sp) {
      const cx = width / 2, cy = height / 2;
      ctx.setTransform(ctx.canvas.width / width, 0, 0, ctx.canvas.height / height, 0, 0);
      ctx.fillStyle = '#0c1930';
      ctx.fillRect(0, 0, width, height);
      ctx.beginPath();
      for (let i = 0; i < grid.length; i += 3) {
        const x = cx + (grid[i] * cos + grid[i + 1] * sin) * scale;
        const y = cy - (grid[i + 2] * cp - (-grid[i] * sin + grid[i + 1] * cos) * sp) * scale;
        if (i % 6 === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.lineWidth = 0.65;
      ctx.strokeStyle = '#27425e';
      ctx.stroke();
      for (let i = 0; i < points.length; i += 3) {
        const depth = -points[i] * sin + points[i + 1] * cos;
        projected[i] = points[i] * cos + points[i + 1] * sin;
        projected[i + 1] = points[i + 2] * cp - depth * sp;
        projected[i + 2] = depth * cp + points[i + 2] * sp;
      }
      for (let f = 0; f < faces; f++) {
        const i = f * 9;
        depths[f] = projected[i + 2] + projected[i + 5] + projected[i + 8];
      }
      order.sort((a, b) => depths[a] - depths[b]);
      ctx.lineJoin = 'round';
      ctx.lineWidth = 0.42;
      for (const f of order) {
        const i = f * 9;
        const a = projected[i], b = projected[i + 1], c = projected[i + 2];
        const dx = projected[i + 3] - a, dy = projected[i + 4] - b, dz = projected[i + 5] - c;
        const ex = projected[i + 6] - a, ey = projected[i + 7] - b, ez = projected[i + 8] - c;
        const nx = dy * ez - dz * ey, ny = dz * ex - dx * ez, nz = dx * ey - dy * ex;
        const length = Math.hypot(nx, ny, nz);
        if (!length) continue;
        const light = Math.max(0, Math.min(1, (-0.49 * nx + 0.68 * ny + 0.55 * nz) * Math.sign(nz) / length));
        ctx.beginPath();
        ctx.moveTo(cx + a * scale, cy - b * scale);
        ctx.lineTo(cx + projected[i + 3] * scale, cy - projected[i + 4] * scale);
        ctx.lineTo(cx + projected[i + 6] * scale, cy - projected[i + 7] * scale);
        ctx.closePath();
        ctx.fillStyle = shades[Math.round(light * 63)];
        ctx.fill();
        ctx.strokeStyle = ctx.fillStyle;
        ctx.stroke();
      }
    },
    dispose() {}
  };
}

// A shared camera and interaction layer for GPU rendering and the Canvas 2D fallback.
export function createViewer(canvas, preview) {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: true, depth: true, powerPreference: 'low-power' });
  const mesh = fitMesh(preview, gl ? 100000 : 6000);
  const ctx = gl ? null : canvas.getContext('2d');
  if (!gl && !ctx) throw new Error('Трёхмерный просмотр недоступен.');
  let renderer = gl ? gpuRenderer(gl, mesh) : canvasRenderer(ctx, mesh);
  const prior = new Map(
    ['role', 'tabindex', 'aria-label', 'aria-keyshortcuts'].map(key => [key, canvas.getAttribute(key)])
  );
  const oldTouch = canvas.style.touchAction;
  const oldCursor = canvas.style.cursor;
  const originalLabel = prior.get('aria-label') || 'Объёмный вид модели';
  canvas.setAttribute('role', 'group');
  canvas.setAttribute('tabindex', '0');
  canvas.setAttribute('aria-label', originalLabel + '. Поверните модель перетаскиванием или клавишами со стрелками. Home возвращает исходный ракурс.');
  canvas.setAttribute('aria-keyshortcuts', 'ArrowLeft ArrowRight ArrowUp ArrowDown Home');
  canvas.style.touchAction = 'pan-y pinch-zoom';
  canvas.style.cursor = 'grab';
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let yaw = startYaw;
  let pitch = startPitch;
  let width = 0;
  let height = 0;
  let frame = 0;
  let started = null;
  let intro = !reduced.matches;
  let drag = null;
  let disposed = false;

  function resize() {
    const box = canvas.getBoundingClientRect();
    width = box.width;
    height = box.height;
    if (!width || !height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(width * dpr)), h = Math.max(1, Math.round(height * dpr));
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    requestDraw();
  }
  function requestDraw() {
    if (!frame && !disposed && renderer) frame = requestAnimationFrame(draw);
  }
  function draw(now) {
    frame = 0;
    if (disposed || !renderer || !width || !height) return;
    if (intro) {
      started ??= now;
      const progress = reduced.matches ? 1 : Math.min(1, (now - started) / 620);
      yaw = startYaw - 0.23 * (1 - progress) ** 3;
      intro = progress < 1;
    }
    renderer.draw(width, height, Math.min(width * 0.43, height * 0.45), Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch));
    if (intro) requestDraw();
  }
  function onDown(event) {
    if (drag || !event.isPrimary || event.button !== 0) return;
    intro = false;
    canvas.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    canvas.style.cursor = 'grabbing';
  }
  function onMove(event) {
    if (drag?.id !== event.pointerId) return;
    yaw += (event.clientX - drag.x) * 0.012;
    // The browser cancels vertical touch pans; a retained diagonal drag can rotate both axes.
    pitch = clampPitch(pitch - (event.clientY - drag.y) * 0.012);
    drag.x = event.clientX;
    drag.y = event.clientY;
    requestDraw();
  }
  function onUp(event) {
    if (event.pointerId !== drag?.id) return;
    drag = null;
    canvas.style.cursor = 'grab';
    if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
  }
  function onKey(event) {
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    switch (event.key) {
      case 'ArrowLeft': yaw -= 0.15; break;
      case 'ArrowRight': yaw += 0.15; break;
      case 'ArrowUp': pitch = clampPitch(pitch + 0.15); break;
      case 'ArrowDown': pitch = clampPitch(pitch - 0.15); break;
      case 'Home': yaw = startYaw; pitch = startPitch; break;
      default: return;
    }
    intro = false;
    event.preventDefault();
    requestDraw();
  }
  function onLoss(event) {
    event.preventDefault();
    renderer = null;
  }
  function onRestore() {
    renderer = gpuRenderer(gl, mesh);
    requestDraw();
  }
  const events = [
    ['pointerdown', onDown], ['pointermove', onMove], ['pointerup', onUp],
    ['pointercancel', onUp], ['lostpointercapture', onUp], ['keydown', onKey],
    ['webglcontextlost', onLoss], ['webglcontextrestored', onRestore]
  ];
  for (const [type, handler] of events) canvas.addEventListener(type, handler);
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null;
  observer?.observe(canvas);
  window.addEventListener('resize', resize);
  resize();
  return () => {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(frame);
    observer?.disconnect();
    window.removeEventListener('resize', resize);
    for (const [type, handler] of events) canvas.removeEventListener(type, handler);
    if (drag && canvas.hasPointerCapture(drag.id)) canvas.releasePointerCapture(drag.id);
    renderer?.dispose();
    for (const [name, value] of prior) {
      if (value === null) canvas.removeAttribute(name);
      else canvas.setAttribute(name, value);
    }
    canvas.style.touchAction = oldTouch;
    canvas.style.cursor = oldCursor;
  };
}
