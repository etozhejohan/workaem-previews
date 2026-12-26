// BMW 1M by Mike Pan, adapted for the Euroauto configurator. See CREDITS.txt.
import * as T from './engine.js';

const pi = Math.PI;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = t => t * t * (3 - 2 * t);
const phase = (v, a, b) => ease(clamp((v - a) / (b - a)));
const reduced = () => document.documentElement.dataset.motion === 'less' ||
  matchMedia('(prefers-reduced-motion: reduce)').matches;

// Offset in metres in chassis coordinates, start and end of each staggered movement.
const travel = {
  glass: [[0, 1.09, -.1], .50, .84], body: [[0, .56, -.01], .68, .97],
  interior: [[0, .34, -.16], .77, 1], hood: [[0, 1.25, .80], .35, .72],
  trunk: [[0, 1.09, -.82], .38, .73], engine: [[0, .64, .41], .75, 1],
  exhaust: [[0, -.28, -.48], .70, .98], bumper_front: [[0, -.09, 1.62], .32, .60],
  bumper_rear: [[0, -.08, -1.30], .34, .62], headlight: [[.58, .41, 1.13], .37, .67],
  taillight: [[.57, .42, -.98], .40, .69], fender: [[1.02, .58, .50], .50, .75],
  door: [[1.43, .45, .12], .40, .73], wheel: [[1.42, -.13, .14], .55, .88]
};

function makePart(car, info) {
  const name = info.name;
  const group = car.getObjectByName(name);
  const family = name.replace(/_(left|right|fl|fr|rl|rr)$/, '');
  const [offset, from, to] = travel[family];
  const delta = new T.Vector3(...offset).multiplyScalar(.87);
  if (/_right$|_fr$|_rr$/.test(name)) delta.x *= -1;
  if (family === 'wheel' && /_r[lr]$/.test(name)) delta.z *= -1;
  const pivot = new T.Vector3(...(info.pivot || info.center));
  if (family === 'wheel') pivot.set(...info.center);
  const axis = new T.Vector3(...(info.axis || [1, 0, 0])).normalize();
  const part = new T.Group();
  group.parent.add(part);
  part.attach(group);
  const paint = [];
  const glow = [];
  const corner = new T.Vector3();
  const materials = new Map();
  group.traverse(mesh => {
    if (!mesh.isMesh) return;
    mesh.userData.zone = name;
    if (!materials.has(mesh.material)) {
      const m = mesh.material.clone();
      const id = m.name.toLowerCase();
      if (/paint|carshell|primary|bodycoat|bodycolor/.test(id)) {
        m.metalness = .73;
        m.roughness = .22;
        m.envMapIntensity = 1.1;
        m.map = null;
        paint.push(m);
      } else if (/angel|emitwhite|daytime|^led$/.test(id)) {
        m.emissive.set('#d6fcff');
        m.emissiveIntensity = 2;
      } else if (/window|windscreen|windshield|glasssmoke/.test(id) || (name === 'glass' && /glass/.test(id))) {
        m.color.set('#172635');
        m.roughness = .15;
        m.metalness = .5;
        m.opacity = .87;
        m.transparent = true;
        m.depthWrite = false;
      }
      materials.set(mesh.material, m);
      if (m.emissive) glow.push([m, m.emissive.clone()]);
    }
    mesh.material = materials.get(mesh.material);
  });
  const lift = family === 'interior' || family === 'engine' ? new T.Vector3(0, 1.28, 0) : delta;
  const bounds = Array.from({ length: 8 }, (_, i) => new T.Vector3(
    (i & 1 ? info.max : info.min)[0], (i & 2 ? info.max : info.min)[1], (i & 4 ? info.max : info.min)[2]
  ));
  return { name, paint, glow, bounds, part, current: 0, move(level) {
    const amount = phase(level, from, to);
    const open = phase(level, family === 'hood' ? 0 : .055, .314) * (1 - amount);
    const angle = family === 'wheel' ? amount * 1.07 : (info.angle || 0) * open;
    part.quaternion.setFromAxisAngle(axis, angle);
    part.position.copy(pivot).sub(corner.copy(pivot).applyQuaternion(part.quaternion));
    part.position.addScaledVector(delta, amount).addScaledVector(lift, this.current * (1 - amount));
  } };
}

function studio(renderer) {
  const width=512, height=256, pixels=new Float32Array(width*height*4);
  const band=(x,a,b,h)=>clamp(Math.min((x-a)/h,(b-x)/h));
  for (let y=0,i=0; y<height; y++) for(let x=0;x<width;x++,i+=4) {
    const s=x/width,t=y/height;
    const base=0.032+.13*band(t,.24,.53,.12)+.77*band(t,.62,.97,.18);
    const roof=band(t,.79,.94,.045)*band(s,.25,.78,.06)*2.1;
    const strip=(band(s,.08,.42,.02)+band(s,.55,.93,.01))*band(t,.565,.605,.006)*3.8;
    const long=band(s,.06,.47,.09)*band(t,.665,.715,.012)*3.8;
    const white=base+roof+strip+long+band(s,.72,.83,.008)*band(t,.45,.82,.035)*2.3;
    const rim=(band(s,.45,.49,.01)+band(s,.51,.525,.005)+band(s,.94,.985,.01))*band(t,.39,.79,.065)*3.2;
    pixels[i]=white*.94+rim*.15;pixels[i+1]=white*.99+rim*.95;pixels[i+2]=white*1.03+rim*.9;pixels[i+3]=1;
  }
  const hdr=new T.DataTexture(pixels,width,height,T.RGBAFormat,T.FloatType);
  hdr.mapping=T.EquirectangularReflectionMapping;hdr.needsUpdate=true;
  const gen=new T.PMREMGenerator(renderer),env=gen.fromEquirectangular(hdr);hdr.dispose();gen.dispose();
  return env;
}
function makeShadow(){
  const image=document.createElement('canvas');image.width=512;image.height=1024;
  const ctx=image.getContext('2d');
  for(const [x,y,w,h,blur,a] of [[85,122,342,780,50,.95],[125,166,262,700,25,.89],[162,160,188,708,13,.64]]){
    ctx.globalAlpha=a;ctx.filter='blur('+blur+'px)';ctx.fillStyle='#000';ctx.beginPath();ctx.roundRect(x,y,w,h,82);ctx.fill();
  }
  ctx.globalAlpha=1;ctx.filter='blur(4px)';
  for(const x of [133,379]) for(const y of [277,747]) {ctx.beginPath();ctx.ellipse(x,y,31,42,0,0,2*pi);ctx.fill();}
  const material=new T.MeshBasicMaterial({map:new T.CanvasTexture(image),transparent:true,opacity:.99,depthWrite:false,toneMapped:false});
  const ground=new T.Mesh(new T.PlaneGeometry(3.35,6.45),material);
  ground.rotation.x=-pi/2;ground.position.y=-.018;ground.renderOrder=-2;return ground;
}


export async function createCar(canvas, ui) {
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (!context) throw Error('WebGL 2');
  const [model, metadata] = await Promise.all([
    new T.GLTFLoader().loadAsync(new URL('sport.glb', import.meta.url).href),
    fetch(new URL('parts.json', import.meta.url)).then(r => r.json())
  ]);
  const renderer = new T.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  renderer.setClearColor(0, 0);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(26, 1, .05, 96);
  const env = studio(renderer);
  scene.environment = env.texture;
  const light = (color, intensity, x, y, z) => {
    const source = new T.DirectionalLight(color, intensity);
    source.position.set(x, y, z);
    scene.add(source);
  };
  scene.add(new T.HemisphereLight(0xdce9fa, 0x514950, 1.08));
  light(0xfff9f0, 2.25, 4, 6, 3);
  light(0x54f5d4, 2.4, -1, 1, -4);
  light(0xbcdcff, 1.5, -4, 3, 2);
  const shadow = makeShadow();
  scene.add(shadow);
  const car = model.scene;
  car.updateMatrixWorld(true);
  const parts = metadata.parts.map(item => makePart(car, item));
  scene.add(car);
  const ray = new T.Raycaster();
  const uv = new T.Vector2();
  const target = new T.Vector3(), vertex = new T.Vector3();
  let selected = '', drag = null, frame = 0, last = 0, visible = true;
  let amount = 0, yaw = .84, pitch = .23, goalYaw = yaw, goalPitch = pitch;
  let from = 0, goal = 0, start = 0, duration = 0, inMotion = false;
  const finish = new T.Color(ui.color);
  const current = finish.clone();

  function invalidate() {
    if (visible && !document.hidden && !frame) frame = requestAnimationFrame(render);
  }

  function render(now) {
    frame = 0;
    if (!visible || document.hidden || !canvas.clientWidth) return;
    const dt = clamp((now - last) * .001, .001, .16);
    last = now;
    const fraction = reduced() ? 1 : 1 - Math.exp(-dt * 10);
    if (inMotion) {
      if (!start) start = now;
      const t = reduced() ? 1 : clamp((now - start) / duration);
      amount = from + (goal - from) * (.28 * t + .72 * ease(t));
      inMotion = t < 1;
    }
    let dirty = inMotion;
    const diff = (a, b) => Math.abs(a - b) > .001;
    if (diff(yaw, goalYaw) || diff(pitch, goalPitch)) dirty = true;
    yaw += (goalYaw - yaw) * (drag ? 1 : fraction);
    pitch += (goalPitch - pitch) * (drag ? 1 : fraction);
    current.lerp(finish, fraction);
    if (['r', 'g', 'b'].some(k => diff(current[k], finish[k]))) dirty = true;
    else current.copy(finish);
    let extent = amount;
    for (const p of parts) {
      const chosen = p.name === selected ? 1 : 0;
      p.current += (chosen - p.current) * fraction;
      if (diff(p.current, chosen)) dirty = true;
      else p.current = chosen;
      for (const m of p.paint) m.color.copy(current);
      for (const [m, base] of p.glow) {
        m.emissive.copy(base);
        m.emissive.g += p.current * .072;
        m.emissive.b += p.current * .054;
      }
      p.move(amount);
      extent = Math.max(extent, p.current * .63);
    }
    // Fit the moving panel bounds against the four perspective frustum planes.
    const elevation = pitch + amount * .19;
    const cx = Math.cos(yaw), sx = Math.sin(yaw), cy = Math.cos(elevation), sy = Math.sin(elevation);
    const tan = Math.tan(camera.fov * pi / 360), tanX = tan * camera.aspect * .93, tanY = tan * .935;
    let left = -Infinity, right = -Infinity, top = -Infinity, bottom = -Infinity;
    for (const p of parts) for (const v of p.bounds) {
      vertex.copy(v).applyQuaternion(p.part.quaternion).add(p.part.position);
      const depth = sx * vertex.x + cx * vertex.z;
      const x = (cx * vertex.x - sx * vertex.z) / tanX;
      const y = (cy * vertex.y - sy * depth) / tanY;
      const z = sy * vertex.y + cy * depth;
      left = Math.max(left, z - x);
      right = Math.max(right, z + x);
      top = Math.max(top, z + y);
      bottom = Math.max(bottom, z - y);
    }
    const distance = Math.max((left + right) / 2, (top + bottom) / 2);
    const x = (right - left) * tanX / 2, y = (top - bottom) * tanY / 2;
    target.set(cx * x - sx * sy * y, cy * y, -sx * x - cx * sy * y);
    camera.position.set(target.x + sx * cy * distance, target.y + sy * distance, target.z + cx * cy * distance);
    camera.lookAt(target);
    shadow.material.opacity = .95 - .46 * extent;
    renderer.render(scene, camera);
    ui.change(amount, inMotion, selected);
    if (dirty) invalidate();
  }
  function resize() {
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (!width || !height) return;
    const cap = width < 600 ? 1.65 : 1.5;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap, 1780 / width));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    invalidate();
  }
  function set(k, animate = false) {
    selected = '';
    inMotion = animate && !reduced();
    start = 0;
    from = amount;
    goal = k;
    duration = 500 + Math.abs(goal - from) * 2950;
    if (!inMotion) amount = goal;
    invalidate();
  }
  function pick(name) {
    if (!name || name === selected) return set(0, true);
    set(0, amount > 0);
    selected = name;
    const side = /right$|_fr$|_rr$/.test(name) ? -1 : 1;
    const rear = /rear|taillight|_r[lr]$|trunk|exhaust/.test(name);
    const angle = side * (rear ? 2.44 : /door/.test(name) ? 1.14 : .8);
    goalYaw = yaw + Math.atan2(Math.sin(angle - yaw), Math.cos(angle - yaw));
    goalPitch = .31;
    invalidate();
  }
  canvas.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, pitch, yaw, moved: false };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', e => {
    if (drag?.id !== e.pointerId) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 5) return;
    drag.moved = true;
    goalYaw = drag.yaw - dx * 5.4 / canvas.clientWidth;
    goalPitch = clamp(drag.pitch + dy / canvas.clientHeight, .09, .76);
    invalidate();
  });
  canvas.addEventListener('pointerup', e => {
    if (drag?.id !== e.pointerId) return;
    if (!drag.moved) {
      const rect = canvas.getBoundingClientRect();
      uv.set((e.clientX - rect.left) * 2 / rect.width - 1, 1 - (e.clientY - rect.top) * 2 / rect.height);
      ray.setFromCamera(uv, camera);
      const zone = ray.intersectObject(car, true).find(i => i.object.userData.zone)?.object.userData.zone;
      if (zone) pick(zone);
    }
    drag = null;
  });
  canvas.addEventListener('lostpointercapture', () => { drag = null; });
  canvas.addEventListener('webglcontextlost', () => {
    visible = false;
    observer.disconnect();
    viewport.disconnect();
    document.removeEventListener('visibilitychange', invalidate);
    ui.fallback();
  });
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  const viewport = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) invalidate();
  });
  viewport.observe(canvas);
  document.addEventListener('visibilitychange', invalidate);
  resize();
  return {
    set, pick,
    rotate(angle) { goalYaw += angle; invalidate(); },
    paint(color) { finish.set(color); invalidate(); },
    reset() {
      const delta = .84 - yaw;
      goalYaw = yaw + Math.atan2(Math.sin(delta), Math.cos(delta));
      goalPitch = .23;
      set(0, true);
    }
  };
}
