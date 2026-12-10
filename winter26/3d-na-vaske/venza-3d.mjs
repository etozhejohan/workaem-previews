const vertex = `
attribute vec3 p,n,c;
uniform vec4 turn;
uniform vec2 size;
varying vec3 N,C,P;
varying float layerZ;
vec3 camera(vec3 a) {
  vec3 b = vec3(turn.x*a.x + turn.y*a.z, a.y, -turn.y*a.x + turn.x*a.z);
  return vec3(b.x,turn.z*b.y-turn.w*b.z,turn.w*b.y+turn.z*b.z);
}
void main() {
  vec3 v=camera(p);
  gl_Position=vec4(v.xy*size,-v.z*.45,1.);
  N=camera(n); C=c; P=v; layerZ=p.z;
}`;
const fragment = `
precision mediump float;
varying vec3 N,C,P;
varying float layerZ;
uniform vec2 cut;
void main(){
  if(cut.y>0. && layerZ>cut.x) discard;
  vec3 n=normalize(N);
  if(n.z<0.) n=-n;
  float key=max(dot(n,vec3(-.44,.63,.64)),0.);
  float bounce=max(dot(n,vec3(.62,-.51,.59)),0.);
  vec3 reflection=reflect(vec3(0.,0.,-1.),n);
  float soft=pow(max(dot(reflection,normalize(vec3(-.38,.55,.72)-.13*P)),0.),12.);
  float strip=pow(max(dot(reflection,normalize(vec3(.74,-.06,.67))),0.),30.);
  float rim=pow(1.-clamp(n.z,0.,1.),2.);
  float band=(reflection.y+.28*reflection.x+.49-.18*P.x)/.21;
  float panel=exp(-band*band)*smoothstep(-.98,-.53,reflection.x)*(1.-smoothstep(.26,.86,reflection.x));
  vec3 base=.68*clamp(C,vec3(.075),vec3(.88));
  vec3 lit=base*(.69+.52*key+.35*bounce)+vec3(.022,.031,.038)+key*.057+bounce*.026;
  vec3 paint=lit+vec3(.76,.81,.82)*(.29*soft+.25*strip+.11*rim+.14*panel);
  if(cut.y>0.) {
    float edge=1.-smoothstep(0.,cut.y,cut.x-layerZ);
    paint=mix(paint,mix(vec3(.94,.28,.035),vec3(1.,.87,.42),edge),edge);
  }
  gl_FragColor=vec4(paint,1.);
}`;
function makeGPU(gl, mesh) {
  const program = gl.createProgram();
  for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(kind);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    throw new Error('Графический режим недоступен.');
  }
  const attrs = [['p', mesh.positions], ['n', mesh.normals], ['c', mesh.colors]].map(([name, array]) => {
    const location = gl.getAttribLocation(program, name),
      buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, array, gl.STATIC_DRAW);
    return {
      location,
      buffer
    };
  });
  const camera = gl.getUniformLocation(program, 'turn'),
    zoom = gl.getUniformLocation(program, 'size');
  const cut = gl.getUniformLocation(program, 'cut');
  return {
    draw(w, h, k, angles, ceiling, band) {
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.useProgram(program);
      for (const {
        location,
        buffer
      } of attrs) {
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.enableVertexAttribArray(location);
        gl.vertexAttribPointer(location, 3, gl.FLOAT, false, 0, 0);
      }
      gl.uniform4fv(camera, angles);
      gl.uniform2f(zoom, 2 * k / w, 2 * k / h);
      gl.uniform2f(cut, ceiling ?? 0, ceiling === null ? 0 : band);
      gl.enable(gl.DEPTH_TEST);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, mesh.positions.length / 3);
    },
    destroy() {
      gl.useProgram(null);
      for (const {
        buffer
      } of attrs) gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    }
  };
}
function rotate(p, c, s, cp, sp, out, i) {
  const z = -s * p[i] + c * p[i + 2];
  out[i] = c * p[i] + s * p[i + 2];
  out[i + 1] = cp * p[i + 1] - sp * z;
  out[i + 2] = sp * p[i + 1] + cp * z;
}
function make2D(ctx, mesh) {
  const n = mesh.positions.length / 9;
  const pts = new Float32Array(mesh.positions.length),
    order = Array.from({
      length: n
    }, (_, i) => i),
    depths = new Float32Array(n);
  function clipped(poly, z, below) {
    const result = [];
    let a = poly[poly.length - 1];
    for (const b of poly) {
      const keepA = below ? a[2] <= z : a[2] >= z,
        keepB = below ? b[2] <= z : b[2] >= z;
      if (keepA !== keepB) {
        const t = (z - a[2]) / (b[2] - a[2]);
        result.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]), z]);
      }
      if (keepB) result.push(b);
      a = b;
    }
    return result;
  }
  function paintPoly(poly, w, h, k, color) {
    if (poly.length < 3) return;
    ctx.beginPath();
    ctx.moveTo(w / 2 + poly[0][0] * k, h / 2 - poly[0][1] * k);
    for (let i = 1; i < poly.length; i++) ctx.lineTo(w / 2 + poly[i][0] * k, h / 2 - poly[i][1] * k);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.stroke();
  }
  return {
    draw(w, h, k, [cy, sy, cp, sp], ceiling, band) {
      ctx.setTransform(ctx.canvas.width / w, 0, 0, ctx.canvas.height / h, 0, 0);
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < pts.length; i += 3) rotate(mesh.positions, cy, sy, cp, sp, pts, i);
      for (let t = 0; t < n; t++) {
        const i = t * 9;
        depths[t] = pts[i + 2] + pts[i + 5] + pts[i + 8];
      }
      order.sort((a, b) => depths[a] - depths[b]);
      ctx.lineJoin = 'round';
      ctx.lineWidth = .45;
      for (const t of order) {
        const i = t * 9;
        const z0 = mesh.positions[i + 2],
          z1 = mesh.positions[i + 5],
          z2 = mesh.positions[i + 8];
        if (ceiling !== null && Math.min(z0, z1, z2) > ceiling) continue;
        const nx = mesh.normals[i] + mesh.normals[i + 3] + mesh.normals[i + 6],
          ny = mesh.normals[i + 1] + mesh.normals[i + 4] + mesh.normals[i + 7],
          nz = mesh.normals[i + 2] + mesh.normals[i + 5] + mesh.normals[i + 8];
        const l = Math.hypot(nx, ny, nz) || 1,
          z = -sy * nx + cy * nz;
        const side = sp * ny + cp * z < 0 ? -1 : 1;
        const x = side * (cy * nx + sy * nz) / l,
          y = side * (cp * ny - sp * z) / l,
          front = side * (sp * ny + cp * z) / l;
        const key = Math.max(0, -.44 * x + .63 * y + .64 * front),
          fill = Math.max(0, .62 * x - .51 * y + .59 * front);
        const soft = Math.pow(Math.max(0, -.38 * 2 * front * x + .55 * 2 * front * y + .72 * (2 * front * front - 1)), 12.);
        const rx = 2 * front * x,
          ry = 2 * front * y,
          band = (ry + .28 * rx + .49 - .18 * pts[i]) / .21;
        const panel = Math.exp(-band * band) * Math.min(1, Math.max(0, (rx + .98) / .45)) * Math.min(1, Math.max(0, (.86 - rx) / .6));
        const base = .68 * (.69 + .52 * key + .35 * fill),
          light = .031 + .057 * key + .026 * fill + .24 * soft + .10 * (1 - front) ** 2 + .12 * panel;
        const channel = j => Math.min(255, Math.round(255 * (light + base * Math.max(.075, mesh.colors[i + j]))));
        const color = 'rgb(' + channel(0) + ',' + channel(1) + ',' + channel(2) + ')';
        if (ceiling !== null && Math.max(z0, z1, z2) > ceiling - band) {
          const tri = [[pts[i], pts[i + 1], z0], [pts[i + 3], pts[i + 4], z1], [pts[i + 6], pts[i + 7], z2]];
          const visible = clipped(tri, ceiling, true);
          paintPoly(visible, w, h, k, color);
          if (visible.length) {
            const warm = clipped(visible, ceiling - band, false);
            paintPoly(warm, w, h, k, '#ef842e');
            if (warm.length) paintPoly(clipped(warm, ceiling - band * .38, false), w, h, k, '#ffcb71');
          }
          continue;
        }
        ctx.beginPath();
        ctx.moveTo(w / 2 + pts[i] * k, h / 2 - pts[i + 1] * k);
        ctx.lineTo(w / 2 + pts[i + 3] * k, h / 2 - pts[i + 4] * k);
        ctx.lineTo(w / 2 + pts[i + 6] * k, h / 2 - pts[i + 7] * k);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();
        ctx.strokeStyle = color;
        ctx.stroke();
      }
    },
    destroy() {}
  };
}
const views = {
  front: [-.24, .28],
  back: [Math.PI - .24, -.33],
  home: [-.48, .45]
};
export function mountVenza3D(host, mesh) {
  if (!mesh?.positions?.length || mesh.positions.length % 9 || mesh.colors?.length !== mesh.positions.length || mesh.normals?.length !== mesh.positions.length) throw new Error('Нет геометрии реконструкции.');
  const wrap = document.createElement('div');
  wrap.className = 'v3d-view';
  wrap.innerHTML = '<p class="v3d-title">3D-реконструкция по фото</p><div class="v3d-surface" role="group" tabindex="0" aria-label="Реконструкция крышки. Вращайте стрелками или перетаскиванием. Home возвращает исходный ракурс." aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown Home"><canvas aria-hidden="true"></canvas><canvas aria-hidden="true" hidden></canvas></div><div class="v3d-toolbar"><span class="v3d-help">Потяните деталь, чтобы повернуть</span><div class="v3d-controls" role="group" aria-label="Ракурс детали"><button type="button" data-view="front" aria-pressed="false">Лицевая</button><button type="button" data-view="back" aria-pressed="false">Крепления</button><button type="button" data-view="home">Сброс</button></div></div>';
  host.replaceChildren(wrap);
  const surface = wrap.querySelector('.v3d-surface'),
    [canvas, backup] = surface.querySelectorAll('canvas');
  const viewButtons = wrap.querySelectorAll('button'),
    events = new AbortController(),
    options = {
      signal: events.signal
    };
  const printButton = document.createElement('button');
  printButton.type = 'button';
  printButton.className = 'v3d-print';
  printButton.textContent = 'Показать печать';
  printButton.setAttribute('aria-pressed', 'false');
  const toolbar = wrap.querySelector('.v3d-toolbar');
  toolbar.querySelector('.v3d-controls').after(printButton);
  const hint = wrap.querySelector('.v3d-help');
  hint.setAttribute('role', 'status');
  const defaultHint = hint.textContent;
  const axisExtents = [0, 0, 0];
  let minBuildHeight = Infinity,
    maxBuildHeight = -Infinity;
  for (let i = 0; i < mesh.positions.length; i++) {
    const value = mesh.positions[i];
    axisExtents[i % 3] = Math.max(axisExtents[i % 3], Math.abs(value));
    if (i % 3 === 2) {
      minBuildHeight = Math.min(minBuildHeight, value);
      maxBuildHeight = Math.max(maxBuildHeight, value);
    }
  }
  const gl = canvas.getContext('webgl', {
    alpha: true,
    antialias: true,
    depth: true,
    powerPreference: 'low-power'
  });
  let renderer,
    active = true,
    inView = true,
    disposed = false,
    pendingFrame = 0,
    drag = null;
  let [yaw, pitch] = views.home;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let cameraMove = null;
  let introPending = !reduced.matches;
  let printing = null;
  function stopPrint() {
    if (!printing) return;
    printing = null;
    printButton.textContent = 'Показать печать';
    printButton.setAttribute('aria-pressed', 'false');
    hint.textContent = defaultHint;
  }
  printButton.addEventListener('click', () => {
    if (printing) {
      stopPrint();
    } else {
      introPending = false;
      cameraMove = null;
      printing = {
        start: performance.now(),
        still: reduced.matches
      };
      printButton.setAttribute('aria-pressed', 'true');
      printButton.textContent = printing.still ? 'Показать целиком' : 'Остановить';
      hint.textContent = printing.still ? 'Срез модели. Янтарным выделен текущий слой.' : 'Модель растёт слой за слоем';
    }
    requestDraw();
  }, options);
  function useCanvasRenderer() {
    canvas.hidden = true;
    backup.hidden = false;
    const ctx = backup.getContext('2d');
    if (!ctx) throw new Error('Просмотр модели недоступен.');
    renderer = make2D(ctx, mesh);
  }
  function useWebGLRenderer() {
    try {
      renderer = makeGPU(gl, mesh);
      canvas.hidden = false;
      backup.hidden = true;
    } catch {
      useCanvasRenderer();
    }
  }
  if (gl) useWebGLRenderer();
  else useCanvasRenderer();
  function requestDraw() {
    if (!pendingFrame && !disposed && active && inView && !document.hidden) pendingFrame = requestAnimationFrame(draw);
  }
  function draw(now) {
    pendingFrame = 0;
    if (!active || !inView || document.hidden || disposed) return;
    const {
      width: w,
      height: h
    } = surface.getBoundingClientRect();
    if (!w || !h) return;
    if (introPending) {
      introPending = false;
      if (!reduced.matches) {
        yaw = views.home[0] - .6;
        pitch = views.home[1] + .13;
        cameraMove = {
          yaw,
          pitch,
          toYaw: views.home[0],
          toPitch: views.home[1],
          start: now,
          duration: 800
        };
      }
    }
    if (cameraMove) {
      const t = reduced.matches ? 1 : Math.min(1, (now - cameraMove.start) / cameraMove.duration);
      const mix = 1 - (1 - t) ** 3;
      yaw = cameraMove.yaw + (cameraMove.toYaw - cameraMove.yaw) * mix;
      pitch = cameraMove.pitch + (cameraMove.toPitch - cameraMove.pitch) * mix;
      if (t === 1) cameraMove = null;
    }
    const target = canvas.hidden ? backup : canvas,
      dpr = Math.min(devicePixelRatio || 1, 2);
    const pw = Math.max(1, Math.round(w * dpr)),
      ph = Math.max(1, Math.round(h * dpr));
    if (target.width !== pw) target.width = pw;
    if (target.height !== ph) target.height = ph;
    const cy = Math.cos(yaw),
      sy = Math.sin(yaw),
      cp = Math.cos(pitch),
      sp = Math.sin(pitch);
    const [x, y, z] = axisExtents;
    const extX = Math.abs(cy) * x + Math.abs(sy) * z;
    const extY = Math.abs(cp) * y + Math.abs(sp) * (Math.abs(sy) * x + Math.abs(cy) * z);
    const k = Math.min(w * .415, h * .85, w * .455 / (extX || 1), h * .46 / (extY || 1));
    let ceiling = null;
    if (printing) {
      const progress = printing.still ? .60 : Math.min(1, (now - printing.start) / 2400);
      if (progress >= 1) stopPrint();
      else ceiling = minBuildHeight + (maxBuildHeight - minBuildHeight) * progress;
    }
    renderer.draw(w, h, k, [cy, sy, cp, sp], ceiling, Math.max((maxBuildHeight - minBuildHeight) * .042, .002));
    if (cameraMove || printing && !printing.still) requestDraw();
  }
  function selectView(name) {
    introPending = false;
    cameraMove = null;
    if (name) stopPrint();
    if (views[name]) {
      const [toYaw, toPitch] = views[name];
      const delta = Math.atan2(Math.sin(toYaw - yaw), Math.cos(toYaw - yaw));
      if (reduced.matches || !active || !inView || document.hidden) {
        yaw = toYaw;
        pitch = toPitch;
      } else if (Math.abs(delta) + Math.abs(toPitch - pitch) > .001) {
        cameraMove = {
          yaw,
          pitch,
          toYaw: yaw + delta,
          toPitch,
          start: performance.now(),
          duration: 330
        };
      }
    }
    for (const button of viewButtons) {
      if (button.hasAttribute('aria-pressed')) {
        button.setAttribute('aria-pressed', String(button.dataset.view === name));
      }
    }
    requestDraw();
  }
  for (const button of viewButtons) {
    button.addEventListener('click', () => selectView(button.dataset.view), options);
  }
  function turn(deltaYaw, deltaPitch) {
    yaw += deltaYaw;
    pitch = Math.max(-1.45, Math.min(1.45, pitch + deltaPitch));
    selectView(null);
  }
  surface.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const directions = {
      ArrowLeft: [-.14, 0],
      ArrowRight: [.14, 0],
      ArrowUp: [0, -.14],
      ArrowDown: [0, .14]
    };
    if (e.key === 'Home') selectView('home');
    else if (directions[e.key]) turn(...directions[e.key]);
    else return;
    e.preventDefault();
  }, options);
  function startDrag(e) {
    if (!e.isPrimary || e.button !== 0) return;
    introPending = false;
    cameraMove = null;
    drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY
    };
    surface.setPointerCapture(e.pointerId);
    surface.setAttribute('data-dragging', '');
  }
  surface.addEventListener('pointerdown', startDrag, options);
  function moveDrag(e) {
    if (e.pointerId !== drag?.id) return;
    turn((e.clientX - drag.x) * .012, (e.clientY - drag.y) * .012);
    drag.x = e.clientX;
    drag.y = e.clientY;
  }
  surface.addEventListener('pointermove', moveDrag, options);
  function releasePointer() {
    if (drag && surface.hasPointerCapture(drag.id)) surface.releasePointerCapture(drag.id);
    drag = null;
    surface.removeAttribute('data-dragging');
  }
  function endDrag(event) {
    if (event.pointerId === drag?.id) releasePointer();
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    surface.addEventListener(type, endDrag, options);
  }
  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    useCanvasRenderer();
    requestDraw();
  }, options);
  canvas.addEventListener('webglcontextrestored', () => {
    useWebGLRenderer();
    requestDraw();
  }, options);
  function updateVisibility() {
    if (active && inView && !document.hidden) {
      requestDraw();
      return;
    }
    cancelAnimationFrame(pendingFrame);
    pendingFrame = 0;
    cameraMove = null;
    stopPrint();
    releasePointer();
  }
  reduced.addEventListener('change', () => {
    if (printing) {
      stopPrint();
      requestDraw();
    }
  }, options);
  document.addEventListener('visibilitychange', updateVisibility, options);
  const intersectionObserver = typeof IntersectionObserver === 'function' ? new IntersectionObserver(([e]) => {
    inView = e.isIntersecting;
    updateVisibility();
  }) : null;
  const resizeObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(requestDraw) : null;
  intersectionObserver?.observe(host);
  resizeObserver?.observe(surface);
  window.addEventListener('resize', requestDraw, options);
  requestDraw();
  return {
    setActive(value) {
      active = !!value;
      updateVisibility();
    },
    destroy() {
      if (disposed) return;
      disposed = true;
      active = false;
      updateVisibility();
      events.abort();
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      renderer.destroy();
      wrap.remove();
    }
  };
}
