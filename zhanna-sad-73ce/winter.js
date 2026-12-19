// One button controls the entire scene, including the continuous snowfall.
let current;

export function mountWinter(button, defaultEnabled = false) {
  // A typing pause in either preview re-renders the content. Keep the existing
  // weather, its timebase and the viewer's choice until the actual preset changes.
  if (button && button === current?.button) {
    current.preset(!!defaultEnabled);
    return current.dispose;
  }
  current?.dispose();
  if (!button) return;

  const page = document.documentElement;
  const storageKey = 'zhanna:winter:' + new URL('.', document.baseURI).pathname;
  const preview = new URLSearchParams(location.search).has('preview');
  let preset = !!defaultEnabled, enabled = preset, manual = false;
  let scene;
  let removeTimer;

  if (!preview) {
    try {
      const saved = sessionStorage.getItem(storageKey);
      if (saved === '1' || saved === '0') {
        manual = true;
        enabled = saved === '1';
      }
    } catch { /* Local storage may be disabled in an embedded browser. */ }
  }

  function apply(celebrate) {
    clearTimeout(removeTimer);
    const anchor = celebrate && (button.querySelector('.icon') || button).getBoundingClientRect();
    button.setAttribute('aria-pressed', String(enabled));
    button.title = enabled ? 'Выключить зимний режим' : 'Включить зимний режим';
    if (enabled) scene ??= winterScene();
    page.classList.toggle('winter', enabled);
    if (enabled) {
      scene?.start(anchor);
    } else if (scene) {
      scene.start(anchor, true);
      removeTimer = setTimeout(() => {
        scene.remove();
        scene = null;
      }, 700);
    }
  }

  function toggle() {
    enabled = !enabled;
    if (!preview) {
      manual = true;
      try { sessionStorage.setItem(storageKey, enabled ? '1' : '0'); }
      catch { /* The button still works with in-memory state. */ }
    }
    apply(true);
  }

  button.addEventListener('click', toggle);
  apply(false);
  function dispose() {
    if (current?.dispose !== dispose) return;
    clearTimeout(removeTimer);
    scene?.remove();
    button.removeEventListener('click', toggle);
    page.classList.remove('winter');
    current = null;
  }
  current = {
    button, dispose,
    preset(value) {
      if (value === preset) return;
      preset = value;
      if (manual || value === enabled) return;
      enabled = value;
      apply(false);
    }
  };
  return dispose;
}

const tau = Math.PI * 2;
const random = (lo, hi) => lo + Math.random() * (hi - lo);
const clamp = x => Math.max(0, Math.min(1, x));
const crystalWidth = 152, crystalHeight = 180;

// Paint the fine vertical folds once. The two curtains move at different speeds.
function northernLights(mint, blue) {
  const art = document.createElement('canvas');
  art.width = 600;
  art.height = 144;
  const pen = art.getContext('2d');
  for (let x = 0; x < art.width; x++) {
    const u = x / art.width;
    const fold = .75 * Math.cos(u * 15) + .25 * Math.sin(u * 39 + 1.3);
    const top = 60 + fold * 29 + Math.cos(u * 7) * 21;
    const beam = pen.createLinearGradient(0, top - 102, 0, top + 23);
    beam.addColorStop(0, blue + '00');
    beam.addColorStop(.58, blue + '77');
    beam.addColorStop(.78, mint);
    beam.addColorStop(.88, mint + '45');
    beam.addColorStop(1, mint + '00');
    pen.globalAlpha = (.65 + .29 * Math.sin(u * 18)) * random(.7, 1);
    pen.fillStyle = beam;
    pen.fillRect(x, 0, 1, art.height);
  }
  return art;
}

// Branches start at the outer edge (y = 0). Revealing one row at a time
// makes the small needles sprout only after the spine reaches their joint.
function frostBranch(ice, snow) {
  const art = document.createElement('canvas');
  art.width = crystalWidth;
  art.height = crystalHeight;
  const pen = art.getContext('2d');
  const bend = random(-.23, .23);
  const x = t => 76 + 165 * bend * t * t;
  pen.lineCap = 'round';
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 21; i++) {
      const t = (i + Math.random()) / 23;
      const length = (1 - t) ** .68 * random(40, 86);
      pen.save();
      pen.translate(x(t), 172 * t);
      pen.rotate(sign * random(.55, 1.06) - bend * t);
      pen.strokeStyle = i % 4 === 1 ? snow : ice;
      pen.globalAlpha = random(.4, .94);
      pen.lineWidth = random(1.2, 3.2);
      pen.beginPath();
      pen.moveTo(0, 0);
      pen.lineTo(0, length);
      pen.stroke();
      pen.lineWidth = 1.35;
      pen.beginPath();
      for (let k = 1; k < 8; k++) {
        const point = k * length / 9;
        const r = (length - point) * random(.22, .45);
        pen.moveTo(-r * .7, point + r);
        pen.lineTo(0, point);
        pen.lineTo(r * .7, point + r);
      }
      pen.stroke();
      pen.restore();
    }
  }
  pen.fillStyle = snow;
  pen.beginPath();
  pen.moveTo(73, 0);
  pen.quadraticCurveTo(76, 80, x(1), 178);
  pen.quadraticCurveTo(80, 80, 79, 0);
  pen.fill();
  return art;
}

// Walk the window clockwise, measuring the distance from its top left corner.
function perimeter(s, w, h) {
  const loop = 2 * (w + h);
  s = (s % loop + loop) % loop;
  if (s < w) return [s, 0, 0];
  if (s < w + h) return [w, s - w, tau / 4];
  if (s < 2 * w + h) return [2 * w + h - s, h, tau / 2];
  return [0, loop - s, -tau / 4];
}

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
  let w, h, dpr, frame, last, step, running, origin, time = 0;
  let lamps = [];
  const flakes = [];
  const wireArt = document.createElement('canvas');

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
  const powder = sprite(c => {
    c.fillStyle = snow;
    c.beginPath();
    c.arc(0, 0, 30, 0, tau);
    c.fill();
  });
  const glint = sprite(c => {
    c.drawImage(cool, -32, -32);
    c.fillStyle = snow;
    c.beginPath();
    c.moveTo(0, -31);
    c.bezierCurveTo(2, -4, 3, -3, 25, 0);
    c.bezierCurveTo(3, 3, 2, 4, 0, 31);
    c.bezierCurveTo(-2, 4, -3, 3, -25, 0);
    c.bezierCurveTo(-3, -3, -2, -4, 0, -31);
    c.fill();
  });
  const lights = northernLights(paint('boreal'), paint('polar'));
  let lace;
  let burst = 0;
  let meltFrom = 0;
  let leaving = false;

  let stems;
  function size() {
    const width = canvas.clientWidth, height = canvas.clientHeight;
    const ratio = devicePixelRatio || 1;
    if (!width || !height || (w === width && h === height && dpr === ratio)) return;
    const redrawWire = w !== width || dpr !== ratio;
    w = width;
    h = height;
    dpr = ratio;
    const density = Math.min(dpr, 2, Math.sqrt(2300000 / (w * h)));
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
    lace = null;
    // A collapsing address bar only changes the height, not the wire.
    if (!redrawWire) return;
    const count = Math.ceil(w / (w < 700 ? 34 : 43));
    lamps = Array.from({ length: count }, (_, i) => {
      const x = (i + .5) * w / count;
      return { x, y: cord(x) + 5, glow: i % 3 === 1 ? cool : warm };
    });
    paintWire(Math.min(dpr, 2));
  }

  function cord(x) {
    return 7.6 - 7 * Math.pow(2 * ((x / 248) % 1) - 1, 2);
  }

  // Only lamp halos pulse. The wire, sockets and glass share a small crisp strip.
  function paintWire(scale) {
    wireArt.width = Math.round(w * scale);
    wireArt.height = Math.round(18 * scale);
    const pen = wireArt.getContext('2d');
    pen.scale(wireArt.width / w, wireArt.height / 18);
    pen.strokeStyle = wire;
    pen.globalAlpha = .52;
    pen.beginPath();
    pen.moveTo(0, .6);
    for (let x = 0; x < w; x += 248) pen.quadraticCurveTo(x + 124, 14.6, x + 248, .6);
    pen.stroke();
    pen.fillStyle = wire;
    pen.globalAlpha = .72;
    for (const { x, y } of lamps) pen.fillRect(x - 1.5, y - 5, 3, 3);
    pen.fillStyle = light;
    pen.globalAlpha = .96;
    pen.beginPath();
    for (const { x, y } of lamps) {
      pen.moveTo(x + 2, y);
      pen.ellipse(x, y, 2, 3.1, Math.sin(x) * .2, 0, tau);
    }
    pen.fill();
  }

  function garland() {
    for (const { x, y, glow } of lamps) {
      const peak = origin ? Math.abs(x - origin.x) / (w + h) * .68 + .08 : 0;
      const pulse = origin ? Math.max(0, 1 - Math.abs((leaving ? .68 - burst : burst) - peak) * 6) : 0;
      const size = 27 + pulse * 17;
      ctx.globalAlpha = Math.min(1, .6 + .17 * Math.cos(time * .77 + x) + pulse * .55);
      ctx.drawImage(glow, x - size / 2, y - size / 2, size, size);
    }
    ctx.globalAlpha = 1;
    ctx.drawImage(wireArt, 0, 0, w, 18);
  }

  function drawCrystal(x, y, d, rotation) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);
    ctx.drawImage(crystal, -d / 2, -d / 2, d, d);
    ctx.restore();
  }

  function drawSky() {
    const height = Math.min(230, h * .31);
    const shift = Math.sin(time * .25);
    const flash = !origin ? 0 : leaving
      ? .28 * Math.sin(Math.PI * meltFrom / 2.45) * clamp(1 - burst / .43)
      : .28 * Math.sin(Math.PI * burst / 2.45);
    ctx.globalAlpha = .15 + shift * .028 + flash;
    ctx.drawImage(lights, -w * (.31 + .19 * shift), -height * .08, w * 1.6, height);
    ctx.globalAlpha = .07 + flash * .45;
    ctx.drawImage(lights, -w * (.41 - .32 * Math.cos(time * .32)), -height * .18, w * 1.8, height * 1.48);
  }

  function makeLace() {
    stems ??= Array.from({ length: 5 }, () => frostBranch(ice, snow));
    const half = w + h;
    const count = Math.min(economical ? 88 : 172, Math.ceil(half * 2 / (w < 700 ? 16 : 27)));
    const depth = Math.min(94, (w < 700 ? .067 : .049) * w, .13 * h);
    return Array.from({ length: count }, (_, i) => {
      const position = (i + random(-.2, .2)) * 2 * half / count;
      const [x, y, angle] = perimeter(position, w, h);
      const gap = Math.abs(position - origin.x);
      const distance = clamp(Math.min(gap, 2 * half - gap) / half);
      const corner = 1 - clamp(Math.max(Math.min(x, w - x), Math.min(y, h - y)) / (depth * 1.3));
      const vertical = angle === 0 ? 17 : Math.min(38, h * .049);
      const span = (y === 0 || y === h ? Math.min(vertical, depth) : depth) * (1 + corner * .27);
      return {
        x, y, angle: angle + .42 * Math.sin(i / 2.8) + random(-.48, .48), stem: stems[i % stems.length],
        length: span * random(.45, 1), thickness: random(.73, 1.38),
        delay: .08 + 1.15 * (1 - Math.sqrt(1 - distance)),
        sparkle: i % 6 === 1,
      };
    });
  }

  function frost(at, strength) {
    lace ??= makeLace();
    for (const f of lace) {
      const t = at - f.delay;
      if (t <= 0 || t >= 1.22) continue;
      const reach = 1 - (1 - clamp(t / .49)) ** 2;
      const fade = clamp((1.22 - t) / .7);
      const d = f.length;
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.angle);
      ctx.globalAlpha = .45 * reach * fade * strength;
      ctx.drawImage(cool, -.82 * d, -.66 * d, d * 1.64, d * 1.6);
      const height = reach * (1 - .5 * (1 - fade) ** 2) * strength;
      const width = f.thickness * d;
      ctx.globalAlpha = .7 * Math.sqrt(fade * strength);
      ctx.drawImage(f.stem, 0, 0, crystalWidth, crystalHeight * height, -width / 2, 0, width, d * height);
      if (f.sparkle) {
        const r = 15 * Math.max(0, 1 - Math.abs(t - .4) * 5);
        if (r > 0) ctx.drawImage(glint, -r, d * height * .9 - r, 2 * r, 2 * r);
      }
      ctx.restore();
    }
  }

  // Two eddies of ice dust rise from the snowflake and travel in opposite
  // directions. On the way out only their warm cores return to the button.
  function eddies() {
    const age = leaving ? (.52 - burst) * 2.58 : burst;
    if (age <= 0 || age > 1.72) return;
    const count = economical ? 16 : w < 700 ? 25 : 39;
    const width = Math.min(48, w * .057, h * .06);
    for (const side of [-1, 1]) {
      ctx.strokeStyle = leaving ? gold : ice;
      ctx.lineWidth = 1.1;
      let previous;
      for (let i = 0; i < count; i++) {
        const depth = i / count;
        const t = age - depth * .36;
        if (t <= 0 || t > 1.36) continue;
        const fraction = clamp((t - .08) / 1.15);
        const travel = (w + h) * (1 - (1 - fraction) ** 2);
        const [px, py, angle] = perimeter(origin.x + side * travel, w, h);
        const phase = t * 9 + depth * 12 + side * 2;
        const corner = Math.max(Math.min(px, w - px), Math.min(py, h - py));
        const radius = width * (.57 + .39 * Math.sin(phase)) * clamp(corner / width);
        const lift = clamp(t / .12);
        const x = px - Math.sin(angle) * radius * lift + side * Math.cos(phase) * 11 * lift;
        const y = origin.y * (1 - lift) + (py + Math.cos(angle) * radius) * lift;
        const alpha = clamp((1.36 - t) * 5) * (1 - depth);
        if (previous && angle === previous[2]) {
          ctx.globalAlpha = alpha * .56;
          ctx.beginPath();
          ctx.moveTo(previous[0], previous[1]);
          ctx.lineTo(x, y);
          ctx.stroke();
        }
        previous = [x, y, angle];
        const spread = 12 * Math.sin(i * 42) * lift;
        const dx = x - Math.sin(angle) * spread, dy = y + Math.cos(angle) * spread;
        const d = i ? (i % 7 === 0 ? 13 : 3 + (i % 5) * 1.6) : 27;
        ctx.globalAlpha = Math.sqrt(alpha);
        if (i % 7 === 0 && i) drawCrystal(dx, dy, d, phase);
        else ctx.drawImage(i % 4 === 0 ? glint : leaving ? warm : haze, dx - d / 2, dy - d / 2, d, d);
      }
    }
  }

  function render(dt) {
    if (!w || !h) return;
    time += dt;
    if (origin) {
      burst = (performance.now() - origin.start) / 1000;
      if (burst >= (leaving ? .64 : 2.45)) origin = lace = null;
    }
    ctx.clearRect(0, 0, w, h);
    drawSky();
    if (origin && !leaving && burst > .08) frost(burst, 1);
    // A second click during the reveal should melt the visible tips in place.
    else if (lace && leaving && burst < .43) frost(meltFrom, 1 - burst / .43);
    garland();
    const still = reduce.matches;
    const breeze = 13 * Math.cos(.37 * time);
    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i], d = f.diameter;
      f.y = (f.y + f.speed * dt / (h + 22)) % 1;
      const y = f.y * (h + 22) - 11;
      const x = f.x * w + f.drift * Math.sin(time * .7 + f.phase) + breeze;
      if (still && x > w * .1 && x < w * .9) continue;
      ctx.globalAlpha = f.alpha * (.85 + .15 * Math.cos(time + f.phase));
      if (i % 11 === 0) drawCrystal(x, y, d, f.phase + time * .24);
      else ctx.drawImage(i % 5 === 0 ? haze : powder, x - d / 2, y - d / 2, d, d);
    }
    if (origin) eddies();
    if (origin && !leaving && burst < .8) {
      const progress = burst / .8;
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
      const delta = elapsed - elapsed % step;
      last += delta;
      render(Math.min(.08, delta / 1000));
    }
    frame = requestAnimationFrame(tick);
  }

  function refresh() {
    cancelAnimationFrame(frame);
    if (!running || document.hidden || hide.matches) return;
    if (reduce.matches) origin = lace = null;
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
    start(rect, exit = false) {
      running = true;
      leaving = exit;
      meltFrom = leaving && lace ? burst : 0;
      if (!leaving) lace = null;
      origin = rect && { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, start: performance.now() };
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
      wireArt.width = wireArt.height = 0;
      stems = lace = null;
    }
  };
}
