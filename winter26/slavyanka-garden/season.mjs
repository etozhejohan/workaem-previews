const storageKey = 'marina-studio:winter';
const mounts = new WeakMap();

function makeCanvas(className) {
  const canvas = document.createElement('canvas');
  canvas.className = className;
  canvas.setAttribute('aria-hidden', 'true');
  return canvas;
}

function sizeCanvas(canvas) {
  const { width, height } = canvas.getBoundingClientRect();
  const scale = Math.min(window.devicePixelRatio || 1, 2);
  const pixelWidth = Math.round(width * scale);
  const pixelHeight = Math.round(height * scale);
  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
  }
  const context = canvas.getContext('2d');
  context?.setTransform(scale, 0, 0, scale, 0, 0);
  return { context, width, height };
}

function lightGarland(canvas) {
  const { context: ctx, width, height } = sizeCanvas(canvas);
  if (!ctx || !width || !height) return;
  ctx.clearRect(0, 0, width, height);
  const segments = width > 400 ? 3 : 2;
  const span = (width + 26) / segments;
  const depth = Math.min(height - 24, 48);
  const wireY = t => -4 + 4 * depth * t * (1 - t);
  ctx.lineWidth = 1.1;
  ctx.lineCap = 'round';
  for (let section = 0; section < segments; section++) {
    const start = section * span - 13;
    ctx.strokeStyle = 'rgba(126, 112, 78, .68)';
    ctx.beginPath();
    ctx.moveTo(start, wireY(0));
    ctx.quadraticCurveTo(start + span / 2, -4 + depth * 2, start + span, wireY(1));
    ctx.stroke();
    const count = Math.max(3, Math.round(span / 30));
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      const x = start + t * span;
      const y = wireY(t);
      const drop = i % 2 === 0 ? 6 : 9;
      ctx.strokeStyle = 'rgba(104, 87, 60, .85)';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + drop);
      ctx.stroke();
      const glow = ctx.createRadialGradient(x, y + drop + 2, 0, x, y + drop + 2, 11);
      glow.addColorStop(0, 'rgba(255, 229, 163, .94)');
      glow.addColorStop(.28, 'rgba(255, 197, 96, .6)');
      glow.addColorStop(1, 'rgba(255, 190, 86, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x - 11, y + drop - 9, 22, 22);
      ctx.fillStyle = '#ffedb9';
      ctx.beginPath();
      ctx.ellipse(x, y + drop + 2, 1.6, 2.4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function snowfall(canvas) {
  const { context: ctx, width, height } = sizeCanvas(canvas);
  if (!ctx || !width || !height) return () => {};
  const count = Math.max(22, Math.min(92, Math.ceil(width * height / 14500)));
  const flakes = Array.from({ length: count }, () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    r: 0.8 + Math.random() * 1.75,
    phase: Math.random() * Math.PI * 2,
    speed: 10 + Math.random() * 20,
  }));
  return (elapsed, delta) => {
    ctx.clearRect(0, 0, width, height);
    for (const f of flakes) {
      f.y += f.speed * delta;
      f.x += (4 + Math.sin(elapsed * .48 + f.phase) * 8) * delta;
      if (f.y > height + f.r) f.y = -f.r;
      if (f.x > width + f.r) f.x = -f.r;
      if (f.x < -f.r) f.x = width + f.r;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(249, 253, 251, .84)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(103, 134, 139, .29)';
      ctx.lineWidth = .65;
      ctx.stroke();
    }
  };
}

export function mountSeason(button) {
  if (!button) return () => {};
  if (mounts.has(button)) return mounts.get(button);
  const label = button.querySelector('.season-label');
  const hero = document.querySelector('#home');
  const snow = makeCanvas('season-snow');
  const lights = makeCanvas('season-lights');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let enabled = false;
  let frame = 0;
  let previousTime = 0;
  let time = 0;
  let drawSnow;
  try { enabled = localStorage.getItem(storageKey) === 'on'; } catch {}

  function animate(now) {
    frame = 0;
    if (!enabled || document.hidden || motion.matches) return;
    const delta = previousTime ? Math.min((now - previousTime) / 1000, .08) : 0;
    previousTime = now;
    time += delta;
    drawSnow(time, delta);
    frame = requestAnimationFrame(animate);
  }

  function refresh() {
    cancelAnimationFrame(frame);
    frame = 0;
    previousTime = 0;
    if (!enabled || document.hidden) return;
    if (hero) lightGarland(lights);
    drawSnow = snowfall(snow);
    drawSnow(time, 0);
    if (!motion.matches) frame = requestAnimationFrame(animate);
  }

  function render() {
    document.documentElement.classList.toggle('winter', enabled);
    button.setAttribute('aria-pressed', String(enabled));
    if (label) label.textContent = 'Зимний режим';
    button.title = enabled ? 'Выключить новогоднее оформление' : 'Включить новогоднее оформление';
    if (enabled) {
      document.body.append(snow);
      hero?.append(lights);
    } else {
      snow.remove();
      lights.remove();
    }
    refresh();
  }

  function toggle() {
    enabled = !enabled;
    try { localStorage.setItem(storageKey, enabled ? 'on' : 'off'); } catch {}
    render();
  }

  function sync(event) {
    if (event.key !== storageKey && event.key !== null) return;
    enabled = event.newValue === 'on';
    render();
  }

  button.addEventListener('click', toggle);
  window.addEventListener('resize', refresh, { passive: true });
  window.addEventListener('storage', sync);
  document.addEventListener('visibilitychange', refresh);
  motion.addEventListener('change', refresh);
  render();
  function unmount() {
    cancelAnimationFrame(frame);
    snow.remove();
    lights.remove();
    document.documentElement.classList.remove('winter');
    button.setAttribute('aria-pressed', 'false');
    button.removeEventListener('click', toggle);
    window.removeEventListener('resize', refresh);
    window.removeEventListener('storage', sync);
    document.removeEventListener('visibilitychange', refresh);
    motion.removeEventListener('change', refresh);
    mounts.delete(button);
  }
  mounts.set(button, unmount);
  return unmount;
}
