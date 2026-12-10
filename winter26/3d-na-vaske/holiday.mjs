const preferenceKey = 'vaske-holiday';
let detachCurrent;

function storedPreference() {
  try {
    return localStorage.getItem(preferenceKey) === 'on';
  } catch {
    return false;
  }
}

function canvasLayer(className) {
  const canvas = document.createElement('canvas');
  canvas.className = className;
  canvas.setAttribute('aria-hidden', 'true');
  return canvas;
}

function fitCanvas(canvas, width, height) {
  const scale = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(4000000 / Math.max(1, width * height)));
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const context = canvas.getContext('2d');
  if (context) context.setTransform(scale, 0, 0, scale, 0, 0);
  return context;
}

function observeSize(element, resize) {
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    return () => observer.disconnect();
  }
  window.addEventListener('resize', resize);
  return () => window.removeEventListener('resize', resize);
}

function drawGarland(canvas) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const ctx = fitCanvas(canvas, width, height);
  if (!ctx || !width || !height) return;

  const arcs = Math.max(2, Math.round(width / 190));
  const curve = x => 6 + Math.min(height * 0.48, 24) * Math.abs(Math.sin(arcs * Math.PI * x / width));
  ctx.beginPath();
  for (let x = 0; x <= width; x += 2) {
    if (!x) ctx.moveTo(x, curve(x));
    else ctx.lineTo(x, curve(x));
  }
  ctx.strokeStyle = 'rgba(42, 84, 74, .82)';
  ctx.lineWidth = 1.15;
  ctx.stroke();

  const count = Math.max(6, Math.min(32, Math.round(width / 32)));
  const colors = ['#ffb061', '#e1f1e4', '#d5edff', '#ffd883'];
  for (let i = 0; i < count; i++) {
    const x = width * (i + 0.5) / count;
    const y = curve(x);
    const length = i % 3 === 1 ? 8 : 5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + length);
    ctx.stroke();
    ctx.save();
    ctx.translate(x, y + length + 2.5);
    ctx.rotate((i % 3 - 1) * 0.18);
    ctx.fillStyle = colors[i % colors.length];
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 9;
    ctx.beginPath();
    ctx.ellipse(0, 0, 2.4, 3.8, 0, 0, 2 * Math.PI);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(79, 84, 65, .42)';
    ctx.lineWidth = 0.7;
    ctx.stroke();
    ctx.restore();
  }
}

function drawCrystal(ctx, x, y, radius, angle) {
  // A single path for the arms and their branches keeps the small flakes crisp.
  ctx.beginPath();
  for (let arm = 0; arm < 6; arm++) {
    const a = angle + arm * Math.PI / 3;
    const dx = Math.cos(a) * radius;
    const dy = Math.sin(a) * radius;
    ctx.moveTo(x, y);
    ctx.lineTo(x + dx, y + dy);
    ctx.moveTo(x + dx * .65 - dy * .22, y + dy * .65 + dx * .22);
    ctx.lineTo(x + dx * .48, y + dy * .48);
    ctx.lineTo(x + dx * .65 + dy * .22, y + dy * .65 - dx * .22);
  }
  ctx.stroke();
}

function snowfall(canvas, reduced) {
  let context;
  let width;
  let height;
  let particles = [];
  let nextFrame = 0;
  let lastTime = 0;
  let elapsed = 0;

  function draw(delta) {
    if (!context) return;
    elapsed += delta;
    context.clearRect(0, 0, width, height);
    for (const p of particles) {
      p.y = (p.y + delta * p.speed) % (height + 22);
      const x = p.x + 12 * Math.sin(p.phase + elapsed * 0.36);
      const y = p.y - 11;
      context.globalAlpha = p.opacity;
      if (p.crystal) {
        context.strokeStyle = '#73949a';
        context.lineWidth = 1.65;
        drawCrystal(context, x, y, p.radius * 3, p.phase + elapsed * .14);
        context.strokeStyle = '#faffff';
        context.lineWidth = .85;
        context.stroke();
        continue;
      }
      context.beginPath();
      context.arc(x, y, p.radius, 0, Math.PI * 2);
      context.fillStyle = '#fcffff';
      context.fill();
      context.strokeStyle = '#729896';
      context.lineWidth = 0.55;
      context.stroke();
    }
    context.globalAlpha = 1;
  }

  function frame(time) {
    if (time - lastTime >= 32) {
      draw(lastTime ? Math.min((time - lastTime) / 1000, 0.08) : 0);
      lastTime = time;
    }
    nextFrame = requestAnimationFrame(frame);
  }

  function motion() {
    cancelAnimationFrame(nextFrame);
    lastTime = 0;
    if (document.visibilityState === 'hidden') return;
    draw(0);
    if (context && !reduced.matches) nextFrame = requestAnimationFrame(frame);
  }

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    context = fitCanvas(canvas, width, height);
    const count = Math.max(18, Math.min(95, Math.round(width * height / 14500)));
    particles = Array.from({length: count}, (_, index) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      speed: 13 + Math.random() * 24,
      radius: 0.85 + Math.random() * 1.7,
      opacity: 0.34 + Math.random() * 0.52,
      phase: Math.random() * Math.PI * 2,
      crystal: index % 8 === 0
    }));
    motion();
  }

  const stopObserving = observeSize(canvas, resize);
  reduced.addEventListener('change', motion);
  document.addEventListener('visibilitychange', motion);
  resize();
  return () => {
    stopObserving();
    reduced.removeEventListener('change', motion);
    document.removeEventListener('visibilitychange', motion);
    cancelAnimationFrame(nextFrame);
  };
}

/** Mount the user's seasonal preference. The returned function removes listeners and layers. */
export function initHoliday(button) {
  detachCurrent?.();
  if (!button) return () => {};
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let enabled;
  let clearLayers;

  function apply(value) {
    if (enabled === value) return;
    enabled = value;
    clearLayers?.();
    clearLayers = undefined;
    document.body.dataset.holiday = enabled ? 'on' : 'off';
    button.setAttribute('aria-pressed', String(enabled));
    button.setAttribute('aria-label', 'Новогодний режим');
    button.title = enabled ? 'Выключить новогодний режим' : 'Включить новогодний режим';
    if (!enabled) return;

    const snow = canvasLayer('vaske-winter-snow');
    document.body.append(snow);
    const stopSnow = snowfall(snow, reduced);

    const hero = document.querySelector('[data-holiday-stage]') || document.querySelector('.hero-art') || document.querySelector('#hero-object');
    let lights;
    let stopObserving;
    if (hero) {
      if (getComputedStyle(hero).position === 'static') hero.classList.add('vaske-winter-anchor');
      lights = canvasLayer('vaske-winter-lights');
      hero.append(lights);
      stopObserving = observeSize(lights, () => drawGarland(lights));
      drawGarland(lights);
    }
    clearLayers = () => {
      stopSnow();
      snow.remove();
      stopObserving?.();
      lights?.remove();
      hero?.classList.remove('vaske-winter-anchor');
    };
  }

  function toggle() {
    apply(!enabled);
    try {
      localStorage.setItem(preferenceKey, enabled ? 'on' : 'off');
    } catch { /* The toggle remains usable if storage is unavailable. */ }
  }

  function onStorage(event) {
    if (event.key === preferenceKey || event.key === null) apply(storedPreference());
  }

  button.addEventListener('click', toggle);
  window.addEventListener('storage', onStorage);
  apply(storedPreference());
  const detach = () => {
    if (detachCurrent !== detach) return;
    clearLayers?.();
    button.removeEventListener('click', toggle);
    window.removeEventListener('storage', onStorage);
    delete document.body.dataset.holiday;
    detachCurrent = undefined;
  };
  detachCurrent = detach;
  return detach;
}
