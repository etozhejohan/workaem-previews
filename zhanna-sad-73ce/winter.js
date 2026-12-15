// One button controls the entire scene, including the continuous snowfall.
let dispose;

export function mountWinter(button, defaultEnabled = false) {
  dispose?.();
  if (!button) return;

  const page = document.documentElement;
  const storageKey = 'zhanna:winter:' + new URL('.', document.baseURI).pathname;
  const preview = new URLSearchParams(location.search).get('preview') === '1';
  let enabled = !!defaultEnabled;
  let scene;
  let removeTimer;

  if (!preview) {
    try {
      const saved = sessionStorage.getItem(storageKey);
      if (saved === '1' || saved === '0') enabled = saved === '1';
    } catch { /* Local storage may be disabled in an embedded browser. */ }
  }

  function apply(celebrate) {
    clearTimeout(removeTimer);
    button.setAttribute('aria-pressed', String(enabled));
    button.title = enabled ? 'Выключить зимний режим' : 'Включить зимний режим';
    if (enabled) scene ??= winterScene();
    page.classList.toggle('winter', enabled);
    if (enabled) {
      scene?.start(celebrate ? button.getBoundingClientRect() : null);
    } else if (scene) {
      scene.pause();
      // Keep just the last frame for the exit transition.
      removeTimer = setTimeout(() => {
        scene.remove();
        scene = null;
      }, 260);
    }
  }

  function toggle() {
    enabled = !enabled;
    if (!preview) {
      try { sessionStorage.setItem(storageKey, enabled ? '1' : '0'); }
      catch { /* The button still works with in-memory state. */ }
    }
    apply(true);
  }

  button.addEventListener('click', toggle);
  apply(false);
  dispose = function unmount() {
    if (dispose !== unmount) return;
    clearTimeout(removeTimer);
    scene?.remove();
    button.removeEventListener('click', toggle);
    page.classList.remove('winter');
    dispose = null;
  };
  return dispose;
}

const tau = Math.PI * 2;
const random = (lo, hi) => lo + Math.random() * (hi - lo);

function winterScene() {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return null;
  canvas.className = 'winter-frost';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.append(canvas);

  const style = getComputedStyle(canvas);
  const paint = key => style.getPropertyValue('--winter-' + key).trim();
  const snow = paint('snow'), wire = paint('wire'), light = paint('light');
  const gold = paint('gold'), ice = paint('ice');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const hide = matchMedia('print, (forced-colors: active)');
  const economical = navigator.connection?.saveData || navigator.deviceMemory <= 2;
  let w, h, frame, last, step, running, origin, time = 0;
  let flakes = [], lamps = [];

  // Rasterise fine branches and the warm lamp halos once, even on high-DPI phones.
  function sprite(draw) {
    const tile = document.createElement('canvas');
    tile.width = tile.height = 64;
    const c = tile.getContext('2d');
    c.translate(32, 32);
    draw(c);
    return tile;
  }

  const crystal = sprite(c => {
    c.strokeStyle = snow;
    c.lineWidth = 3.4;
    c.lineCap = 'round';
    c.beginPath();
    for (let i = 0; i < 6; i++) {
      c.moveTo(0, 0); c.lineTo(0, 29);
      c.moveTo(-7, 17); c.lineTo(0, 23); c.lineTo(7, 17);
      c.moveTo(-5, 9); c.lineTo(0, 13); c.lineTo(5, 9);
      c.rotate(tau / 6);
    }
    c.stroke();
  });
  const halo = color => sprite(c => {
    const glow = c.createRadialGradient(0, 0, 0, 0, 0, 32);
    glow.addColorStop(0, color);
    glow.addColorStop(0.28, color + '88');
    glow.addColorStop(1, color + '00');
    c.fillStyle = glow;
    c.fillRect(-32, -32, 64, 64);
  });
  const warm = halo(gold), cool = halo(ice), haze = halo(snow);

  function size() {
    const width = Math.round(canvas.clientWidth), height = Math.round(canvas.clientHeight);
    if (!width || !height || (w === width && h === height)) return;
    w = width;
    h = height;
    const density = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2300000 / (w * h)));
    canvas.width = Math.round(w * density);
    canvas.height = Math.round(h * density);
    ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
    step = 1000 / (economical ? 20 : w < 700 ? 24 : 30);
    const total = Math.min(economical ? 56 : 134, Math.ceil(w * h / 11500) + 18);
    // Positions are relative to the viewport, so a mobile toolbar resize is harmless.
    flakes.length = Math.min(flakes.length, total);
    while (flakes.length < total) {
      const n = flakes.length, depth = random(.2, 1);
      // Stagger the larger crystals, leaving a clear centre even with a short viewport.
      const branch = n / 11;
      const position = Number.isInteger(branch)
        ? { x: [ .075, .914, .58, .225, .81 ][branch % 5] + random(-.036, .036),
            y: (.21 + branch * .382 + random(-.08, .08)) % 1 }
        : { x: Math.random(), y: Math.random() };
      flakes.push({
        ...position, phase: random(0, tau),
        drift: random(6, 21), speed: depth * 31 + 9,
        diameter: n % 11 === 0 ? random(10, 17) : n % 5 === 0 ? 9 * depth + 3 : depth * 3.1 + .6,
        alpha: n % 11 === 0 ? .54 : depth * .58 + .14
      });
    }
    const count = Math.ceil(w / (w < 700 ? 34 : 43));
    lamps = Array.from({ length: count }, (_, i) => {
      const x = (i + .5) * w / count;
      return { x, y: cord(x) + 5, glow: i % 3 === 1 ? cool : warm };
    });
  }

  function cord(x) {
    return 7.6 - 7 * Math.pow(2 * ((x / 248) % 1) - 1, 2);
  }

  function garland() {
    ctx.strokeStyle = wire;
    ctx.globalAlpha = .52;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, .6);
    for (let x = 0; x < w; x += 248) ctx.quadraticCurveTo(x + 124, 14.6, x + 248, .6);
    ctx.stroke();
    for (const { x, y, glow } of lamps) {
      const peak = origin ? .45 * Math.abs(x - origin.x) / w + .13 : 0;
      const pulse = origin ? Math.max(0, 1 - Math.abs(time - peak) * 5.5) : 0;
      const size = 27 + pulse * 17;
      ctx.globalAlpha = Math.min(1, .6 + .17 * Math.cos(time * .77 + x) + pulse * .55);
      ctx.drawImage(glow, x - size / 2, y - size / 2, size, size);
      ctx.fillStyle = wire;
      ctx.fillRect(x - 1.5, y - 5, 3, 3);
      ctx.globalAlpha = .96;
      ctx.fillStyle = light;
      ctx.beginPath();
      ctx.ellipse(x, y, 2, 3.1, Math.sin(x) * .2, 0, tau);
      ctx.fill();
    }
  }

  function drawCrystal(x, y, d, rotation) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);
    ctx.drawImage(crystal, -d / 2, -d / 2, d, d);
    ctx.restore();
  }

  function render(dt) {
    if (!w || !h) return;
    time += dt;
    ctx.clearRect(0, 0, w, h);
    garland();
    ctx.fillStyle = snow;
    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i], d = f.diameter;
      f.y = (f.y + f.speed * dt / (h + 22)) % 1;
      const y = f.y * (h + 22) - 11;
      const x = f.x * w + f.drift * Math.sin(time * .7 + f.phase) + 13 * Math.cos(.37 * time);
      if (reduce.matches && x > w * .1 && x < w * .9) continue;
      ctx.globalAlpha = f.alpha * (.85 + .15 * Math.cos(time + f.phase));
      if (i % 11 === 0) drawCrystal(x, y, d, f.phase + time * .24);
      else if (i % 5 === 0) ctx.drawImage(haze, x - d / 2, y - d / 2, d, d);
      else {
        ctx.beginPath();
        ctx.arc(x, y, d / 2, 0, tau);
        ctx.fill();
      }
    }
    // The light wave starts at the switch and unfolds along the strand.
    if (time >= .8) origin = null;
    if (origin) {
      const progress = time / .8;
      const reach = 1 - Math.pow(1 - progress, 3);
      for (let i = 0; i < 12; i++) {
        const angle = i * tau / 12;
        const x = origin.x + Math.cos(angle) * (18 + reach * (i % 2 ? 72 : 54));
        const y = origin.y + Math.sin(angle) * (16 + reach * 47) + progress * progress * 26;
        ctx.globalAlpha = (1 - progress * progress) * .88;
        if (i % 3 === 1) drawCrystal(x, y, 14, progress * 1.8);
        else ctx.drawImage(warm, x - 6, y - 6, 12, 12);
      }
    }
  }

  function tick(now) {
    // A media-query change can occur in the same rendering cycle as an already
    // queued frame. In that case the static scene painted by refresh wins.
    if (!running || document.hidden || hide.matches) return;
    if (reduce.matches) return refresh();
    const elapsed = now - last;
    if (elapsed >= step) {
      last = now - (elapsed % step);
      render(Math.min(.08, Math.floor(elapsed / step) * step / 1000));
    }
    frame = requestAnimationFrame(tick);
  }

  function refresh() {
    cancelAnimationFrame(frame);
    if (!running || document.hidden || hide.matches) return;
    if (reduce.matches) origin = null;
    size();
    render(0);
    last = performance.now();
    if (!reduce.matches) frame = requestAnimationFrame(tick);
  }

  const events = [
    [window, 'resize'], [document, 'visibilitychange'], [reduce, 'change'], [hide, 'change']
  ];
  for (const [target, event] of events) target.addEventListener(event, refresh);
  return {
    start(rect) {
      running = true;
      time = 0;
      origin = rect && { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      refresh();
    },
    pause() {
      running = false;
      cancelAnimationFrame(frame);
    },
    remove() {
      this.pause();
      for (const [target, event] of events) target.removeEventListener(event, refresh);
      canvas.remove();
      canvas.width = canvas.height = 0;
    }
  };
}
