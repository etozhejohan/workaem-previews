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
  const depth = Math.max(10, Math.min(height - 24, 35));
  const wireY = t => -4 + 4 * depth * t * (1 - t);
  ctx.lineWidth = 1.1;
  ctx.lineCap = 'round';
  for (let section = 0; section < segments; section++) {
    const start = section * span - 13;
    ctx.strokeStyle = 'rgba(76, 80, 72, .62)';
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
      const falloff = i % 3 === 0 ? 16 : 12;
      const glow = ctx.createRadialGradient(x, y + drop + 2, 0, x, y + drop + 2, falloff);
      glow.addColorStop(0, 'rgba(255, 243, 203, .98)');
      glow.addColorStop(.22, 'rgba(255, 204, 128, .7)');
      glow.addColorStop(1, 'rgba(251, 177, 82, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x - falloff, y + drop + 2 - falloff, falloff * 2, falloff * 2);
      ctx.fillStyle = '#ffedb9';
      ctx.beginPath();
      ctx.ellipse(x, y + drop + 2, 1.6, 2.4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// Draw fine ice needles only at the four edges, leaving the photograph and slider clear.
function etchFrost(canvas) {
  const { context: ctx, width, height } = sizeCanvas(canvas);
  if (!ctx || !width || !height) return;
  ctx.clearRect(0, 0, width, height);
  const scale = Math.min(1, width / 560);
  function sprig(x, y, angle, length) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(length, 0);
    for (let i = 1; i < 7; i++) {
      const from = length * i / 8;
      const tip = length * (1 - i / 8) * .32;
      for (const sign of [-1, 1]) {
        ctx.moveTo(from, 0);
        ctx.lineTo(from + tip * .72, sign * tip);
        ctx.moveTo(from + tip * .44, sign * tip * .6);
        ctx.lineTo(from + tip * .78, sign * tip * .66);
      }
    }
    ctx.stroke();
    ctx.restore();
  }
  const corners = [
    [0, 0, 1, 1], [width, 0, -1, 1],
    [0, height, 1, -1], [width, height, -1, -1],
  ];
  corners.forEach(([x, y, signX, signY], corner) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(signX * scale, signY * scale);
    ctx.lineWidth = .85;
    for (let i = 0; i < 9; i++) {
      const f = i / 9;
      const length = (1 - f) * 29 + 10;
      ctx.strokeStyle = `rgba(230, 245, 251, ${.67 - f * .43})`;
      sprig(i * 12.4, -2, .5 + .13 * ((i + corner) % 4), length);
      sprig(-2, i * 7.8, .37 - Math.PI / 3, length * .82);
    }
    ctx.restore();
  });
}

function snowfall(canvas, reduced) {
  const { context: ctx, width, height } = sizeCanvas(canvas);
  if (!ctx || !width || !height) return () => {};
  const count = Math.max(18, Math.min(105, Math.ceil(width * height / (reduced ? 25500 : 10500))));
  const layers = [
    { radius: .76, speed: 9, drift: 2, fill: 'rgba(242, 248, 251, .58)' },
    { radius: 1.4, speed: 18, drift: 6, fill: 'rgba(251, 253, 252, .82)' },
    { radius: 2.45, speed: 29, drift: 11, fill: 'rgba(241, 250, 254, .68)' },
  ];
  const flakes = Array.from({ length: count }, (_, i) => {
    const layer = layers[i % 7 === 0 ? 2 : i % 2 === 0 ? 1 : 0];
    return {
      x: Math.random() * width,
      y: Math.random() * height,
      r: layer.radius * (.85 + Math.random() * .5),
      phase: Math.random() * Math.PI * 2,
      speed: layer.speed * (.85 + Math.random() * .4),
      layer,
    };
  });
  return (elapsed, delta) => {
    ctx.clearRect(0, 0, width, height);
    for (const f of flakes) {
      f.y += f.speed * delta;
      f.x += f.layer.drift * (.58 + Math.sin(elapsed * .43 + f.phase)) * delta;
      if (f.y > height + f.r) f.y = -f.r;
      if (f.x > width + f.r) f.x = -f.r;
      if (f.x < -f.r) f.x = width + f.r;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fillStyle = f.layer.fill;
      ctx.fill();
      if (f.layer === layers[2]) {
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r * 1.62, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(195, 220, 230, .17)';
        ctx.fill();
      }
    }
  };
}

export function mountSeason(button) {
  if (!button) return () => {};
  if (mounts.has(button)) return mounts.get(button);
  const label = button.querySelector('.season-label');
  const hero = document.querySelector('#home');
  const stage = document.querySelector('#proof-stage');
  const snow = makeCanvas('season-snow');
  const lights = makeCanvas('season-lights');
  const frost = makeCanvas('season-frost');
  const exposure = document.createElement('span');
  exposure.className = 'season-exposure';
  exposure.setAttribute('aria-hidden', 'true');
  const reflection = document.createElement('span');
  reflection.className = 'season-reflection';
  exposure.append(reflection);
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  let canSeeStage = true;
  let tracking = false;
  let reflectionFrame = 0;
  let cursorX = 0;
  let cursorY = 0;
  let enabled = false;
  let frame = 0;
  let previousTime = 0;
  let time = 0;
  let drawSnow;
  try { enabled = localStorage.getItem(storageKey) === 'on'; } catch {}

  function moveReflection() {
    reflectionFrame = 0;
    const box = stage.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const u = Math.max(-1, Math.min(1, (cursorX - box.left) * 2 / box.width - 1));
    const v = Math.max(-1, Math.min(1, (cursorY - box.top) * 2 / box.height - 1));
    const x = Math.round(u * Math.min(68, box.width * .075));
    const y = Math.round(v * Math.min(28, box.height * .065));
    reflection.style.transform = `translate(${x}px, ${y}px)`;
  }

  function restReflection() {
    cancelAnimationFrame(reflectionFrame);
    reflectionFrame = 0;
    reflection.style.removeProperty('transform');
  }

  function trackPointer(event) {
    if (event.pointerType === 'touch' || event.buttons) return;
    cursorX = event.clientX;
    cursorY = event.clientY;
    if (!reflectionFrame) reflectionFrame = requestAnimationFrame(moveReflection);
  }

  function updateLight() {
    const active = enabled && canSeeStage && !document.hidden && !motion.matches;
    lights.style.animationPlayState = active ? 'running' : 'paused';
    const next = Boolean(stage && active && finePointer.matches);
    if (tracking === next) return;
    tracking = next;
    if (tracking) {
      stage.addEventListener('pointermove', trackPointer, {passive: true});
      stage.addEventListener('pointerleave', restReflection);
      stage.addEventListener('pointerdown', restReflection, {passive: true});
    } else {
      stage.removeEventListener('pointermove', trackPointer);
      stage.removeEventListener('pointerleave', restReflection);
      stage.removeEventListener('pointerdown', restReflection);
      restReflection();
    }
  }

  function animate(now) {
    frame = 0;
    if (!enabled || document.hidden || motion.matches) return;
    if (!previousTime || now - previousTime >= 31) {
      const delta = previousTime ? Math.min((now - previousTime) / 1000, .08) : 0;
      previousTime = now;
      time += delta;
      drawSnow(time, delta);
    }
    frame = requestAnimationFrame(animate);
  }

  function refresh() {
    cancelAnimationFrame(frame);
    frame = 0;
    previousTime = 0;
    updateLight();
    if (!enabled || document.hidden) return;
    if (hero) lightGarland(lights);
    if (stage) etchFrost(frost);
    drawSnow = snowfall(snow, motion.matches);
    drawSnow(time, 0);
    if (!motion.matches) frame = requestAnimationFrame(animate);
  }

  function render() {
    document.documentElement.classList.toggle('winter', enabled);
    button.setAttribute('aria-pressed', String(enabled));
    if (label && !label.textContent.trim()) label.textContent = 'Зимний режим';
    button.title = enabled ? 'Выключить новогоднее оформление' : 'Включить новогоднее оформление';
    if (enabled) {
      document.body.append(snow);
      if (stage) stage.append(exposure, frost, lights);
      else hero?.append(lights);
    } else {
      snow.remove();
      lights.remove();
      frost.remove();
      exposure.remove();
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

  const stageObserver = stage && typeof ResizeObserver !== 'undefined'
    ? new ResizeObserver(() => {
        if (!enabled || document.hidden) return;
        lightGarland(lights);
        etchFrost(frost);
      })
    : null;
  stageObserver?.observe(stage);
  const visibilityObserver = stage && typeof IntersectionObserver !== 'undefined'
    ? new IntersectionObserver(([entry]) => {
        canSeeStage = entry.isIntersecting;
        updateLight();
      })
    : null;
  visibilityObserver?.observe(stage);
  button.addEventListener('click', toggle);
  window.addEventListener('resize', refresh, { passive: true });
  window.addEventListener('storage', sync);
  document.addEventListener('visibilitychange', refresh);
  motion.addEventListener('change', refresh);
  finePointer.addEventListener('change', updateLight);
  render();
  function unmount() {
    cancelAnimationFrame(frame);
    stageObserver?.disconnect();
    visibilityObserver?.disconnect();
    enabled = false;
    updateLight();
    snow.remove();
    lights.remove();
    frost.remove();
    exposure.remove();
    document.documentElement.classList.remove('winter');
    button.setAttribute('aria-pressed', 'false');
    button.removeEventListener('click', toggle);
    window.removeEventListener('resize', refresh);
    window.removeEventListener('storage', sync);
    document.removeEventListener('visibilitychange', refresh);
    motion.removeEventListener('change', refresh);
    finePointer.removeEventListener('change', updateLight);
    mounts.delete(button);
  }
  mounts.set(button, unmount);
  return unmount;
}
