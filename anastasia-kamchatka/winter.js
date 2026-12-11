const preferenceKey = 'anastasia-kamchatka.winter';
const svgNS = 'http://www.w3.org/2000/svg';

function ornament(tag, attributes = {}) {
  const node = document.createElementNS(svgNS, tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  return node;
}

// Two shallow swags keep the lights above the navigation on small screens.
function makeLights() {
  const lights = ornament('svg', {
    class: 'atelier-lights', viewBox: '0 0 400 32', 'aria-hidden': 'true',
    focusable: 'false', fill: 'none',
  });
  const gradient = ornament('radialGradient', { id: 'atelier-light-halo' });
  for (const [offset, color, opacity] of [
    [0, '#ffefac', 0.94], [0.28, '#ffc76b', 0.42], [1, '#ffa12f', 0],
  ]) {
    gradient.append(ornament('stop', { offset, 'stop-color': color, 'stop-opacity': opacity }));
  }
  const defs = ornament('defs');
  defs.append(gradient);
  lights.append(defs, ornament('path', {
    d: 'M0 -3 Q100 28 200 -3 Q300 28 400 -3', stroke: '#847454', 'stroke-width': 1.2,
  }));
  for (let i = 0; i < 16; i++) {
    const t = (i % 8 + 0.5) / 8;
    const x = 25 * i + 12.5;
    const y = 62 * t * (1 - t) - 3;
    const lamp = ornament('g', { transform: `translate(${x} ${y}) rotate(${(t - 0.5) * 32})` });
    const glow = ornament('g', { class: 'atelier-light' });
    glow.style.animationDelay = `-${(i * 1.81) % 4.7}s`;
    glow.append(
      ornament('circle', { cy: 5, r: 13, fill: 'url(#atelier-light-halo)' }),
      ornament('ellipse', { cy: 5, rx: 2.45, ry: 3.25, fill: i % 3 ? '#fff1be' : '#ffd690' }),
      ornament('circle', { cx: -0.5, cy: 4, r: 1.1, fill: 'white' }),
    );
    lamp.append(ornament('rect', { x: -1.6, y: -0.5, width: 3.2, height: 3.5, rx: 0.7, fill: '#8f7549' }), glow);
    lights.append(lamp);
  }
  return lights;
}

// The six-armed crystals are drawn once, then reused for every flake.
function crystal() {
  const tile = document.createElement('canvas');
  tile.width = tile.height = 64;
  const pen = tile.getContext('2d');
  if (!pen) return null;
  pen.translate(32, 32);
  pen.lineWidth = 3.2;
  pen.lineCap = 'round';
  pen.strokeStyle = '#fff';
  pen.beginPath();
  for (let i = 0; i < 6; i++) {
    pen.rotate(Math.PI / 3);
    pen.moveTo(0, 0);
    pen.lineTo(0, 28);
    pen.moveTo(-7, 20);
    pen.lineTo(0, 14);
    pen.lineTo(7, 20);
  }
  pen.stroke();
  return tile;
}

// A small reusable texture gives each ember a soft edge without per-frame blur.
function makeHalo(color) {
  const tile = document.createElement('canvas');
  tile.width = tile.height = 48;
  const pen = tile.getContext('2d');
  const light = pen.createRadialGradient(24, 24, 0, 24, 24, 24);
  light.addColorStop(0, '#fffde8');
  light.addColorStop(0.13, color + 'e8');
  light.addColorStop(0.4, color + '52');
  light.addColorStop(1, color + '00');
  pen.fillStyle = light;
  pen.fillRect(0, 0, 48, 48);
  return tile;
}

function celebrate(button, reduced, fromLink) {
  const hero = button.closest('.hero');
  if (!hero || reduced.matches || document.hidden) return;
  const view = hero.getBoundingClientRect();
  if (view.bottom < view.height * 0.6 || view.top >= innerHeight) return;
  if (fromLink) {
    try {
      if (sessionStorage.getItem('anastasia-kamchatka.winterShow')) return;
      sessionStorage.setItem('anastasia-kamchatka.winterShow', '1');
    } catch { /* The effect also works without storage. */ }
  }
  const stage = document.createElement('canvas');
  const pen = stage.getContext('2d');
  if (!pen) return;
  stage.className = 'atelier-celebration';
  stage.setAttribute('aria-hidden', 'true');
  hero.append(stage);
  const w = stage.clientWidth;
  const h = stage.clientHeight;
  const ratio = Math.min(devicePixelRatio || 1, 1.75, Math.sqrt(2300000 / Math.max(1, w * h)));
  stage.width = Math.round(w * ratio);
  stage.height = Math.round(h * ratio);
  pen.setTransform(ratio, 0, 0, ratio, 0, 0);
  pen.lineCap = 'round';
  const mobile = w <= 700;
  const gold = makeHalo('#ffac43');
  const ice = makeHalo('#a9f5ff');
  const flake = crystal();
  const source = (button.querySelector('svg') || button).getBoundingClientRect();
  const x0 = source.left + source.width / 2 - view.left;
  const y0 = source.top + source.height / 2 - view.top;
  const spray = Array.from({ length: mobile ? 32 : 56 }, (_, i) => ({
    delay: Math.random() * 0.43, life: 0.95 + Math.random() * 1.45,
    dx: (Math.random() - 0.65) * Math.min(w * 0.78, 620),
    dy: Math.random() * 170 - 110, rotation: Math.random() * 7 - 3.5,
    size: 4 + Math.random() * 7, crystal: i % 3 === 0,
  }));
  const positions = mobile
    ? [[0.15, 0.23, 0.83], [0.86, 0.19, 0.74], [0.50, 0.37, 1.12]]
    : [[0.425, 0.215, 0.9], [0.636, 0.206, 0.73], [0.54, 0.25, 1.1]];
  const bursts = positions.map(([x, y, scale], k) => {
    const radius = scale * Math.min(mobile ? w * 0.16 : w * 0.086, view.height * 0.154);
    const count = (mobile ? 34 : 50) + k * 5;
    const rays = Array.from({ length: count }, (_, i) => {
      const angle = (i + Math.random() * 0.7) * 2 * Math.PI / count;
      const length = radius * (i % 3 ? 0.82 + Math.random() * 0.32 : 0.36 + Math.random() * 0.35);
      return {
        dx: Math.cos(angle) * length, dy: Math.sin(angle) * length,
        life: 1.15 + Math.random() * 0.91, phase: Math.random() * 6.28,
      };
    });
    return { x: w * x, y: view.height * y, radius, rays, start: 0.72 + k * 0.86 };
  });
  function shine(tile, x, y, r, a) {
    pen.globalAlpha = a;
    pen.drawImage(tile, x - r, y - r, r * 2, r * 2);
  }
  function cascade(time) {
    for (const p of spray) {
      const age = time - p.delay;
      if (age <= 0 || age > p.life) continue;
      const t = age / p.life;
      const x = x0 + p.dx * (1 - Math.exp(-1.9 * age)) + Math.sin(age * 5) * 6;
      const y = y0 + p.dy * age + 97 * age * age;
      const opacity = Math.min(age * 9, 1) * (1 - t * t);
      const r = p.size * (1.1 - t * 0.55);
      shine(ice, x, y, r * 1.55, opacity * (0.62 + 0.32 * Math.cos(9 * age + p.dy)));
      if (p.crystal && flake) {
        pen.save();
        pen.globalAlpha = opacity;
        pen.translate(x, y);
        pen.rotate(p.rotation * age);
        pen.drawImage(flake, -r, -r, r * 2, r * 2);
        pen.restore();
      }
    }
  }
  function firework({ x, y, radius, rays, start }, time) {
    const age = time - start;
    if (age < -0.5 || age > 2.1) return;
    if (age < 0) {
      // The short rising trail slows as it reaches the top of its arc.
      for (let j = 0; j < 11; j++) {
        const q = -2 * age + j * 0.033;
        if (q < 1) shine(gold, x - q * 9, y + q * q * radius, 6 - j * 0.43, (1 - q) * (1 - j / 11));
      }
      return;
    }
    const warmup = Math.min(1, age * 10);
    shine(gold, x, y, radius, 0.32 * warmup * Math.exp(-3 * age));
    // Exponential drag shortens the streaks as gravity takes over.
    const flight = 1 - Math.exp(-2.2 * age);
    const fall = radius * 0.26 * age * age;
    for (const ray of rays) {
      if (age >= ray.life) continue;
      const opacity = warmup * (1 - (age / ray.life) ** 2) * (0.84 + 0.16 * Math.sin(age * 12 + ray.phase));
      const sx = x + ray.dx * flight;
      const sy = y + ray.dy * flight + fall;
      const tail = Math.max(0, age - 0.19);
      const back = 1 - Math.exp(-2.2 * tail);
      pen.strokeStyle = '#ffd27a';
      pen.lineWidth = mobile ? 0.95 : 1.23;
      pen.globalAlpha = opacity * 0.9;
      pen.beginPath();
      pen.moveTo(x + back * ray.dx, y + back * ray.dy + radius * 0.26 * tail * tail);
      pen.lineTo(sx, sy);
      pen.stroke();
      shine(gold, sx, sy, mobile ? 5.1 : 7, opacity);
      for (let j = 1; j <= 4; j++) {
        const past = age - j * 0.075;
        if (past < 0) break;
        const d = 1 - Math.exp(-2.2 * past);
        shine(gold, x + d * ray.dx + Math.sin(ray.phase * j) * j,
          y + d * ray.dy + radius * 0.26 * past * past + j,
          3.7 - 0.45 * j, opacity * (0.64 - j * 0.12));
      }
    }
  }
  let request;
  const begin = performance.now();
  function stop() {
    cancelAnimationFrame(request);
    stage.remove();
    stage.width = 0;
    reduced.removeEventListener('change', stop);
    document.removeEventListener('visibilitychange', stop);
  }
  function render(now) {
    const t = (now - begin) / 1000;
    if (t >= 4.55) return stop();
    pen.clearRect(0, 0, w, h);
    if (t < 2.85) cascade(t);
    for (const burst of bursts) firework(burst, t);
    request = requestAnimationFrame(render);
  }
  reduced.addEventListener('change', stop);
  document.addEventListener('visibilitychange', stop);
  request = requestAnimationFrame(render);
  return stop;
}

function makeSnow(canvas, reduced) {
  const pen = canvas.getContext('2d');
  if (!pen) return () => {};
  const star = crystal();
  let width, height, flakes, request, previous;
  let elapsed = 0;
  function draw(delta) {
    elapsed += delta;
    pen.clearRect(0, 0, width, height);
    for (const flake of flakes) {
      flake.y += flake.speed * delta;
      if (flake.y > height + 12) {
        flake.y = -12;
        flake.x = Math.random() * width;
      }
      const swing = Math.sin(elapsed * flake.frequency + flake.phase);
      const x = flake.x + flake.drift * swing;
      pen.globalAlpha = flake.opacity * (0.9 + 0.1 * swing);
      if (flake.size > 4 && star) {
        const r = flake.size;
        pen.save();
        pen.translate(x, flake.y);
        pen.rotate(elapsed * flake.rotation + flake.phase);
        pen.drawImage(star, -r, -r, r * 2, r * 2);
        pen.restore();
      } else {
        pen.beginPath();
        pen.arc(x, flake.y, flake.size, 0, Math.PI * 2);
        pen.fill();
      }
    }
  }
  function resize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (w === width && h === height) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(3200000 / Math.max(w * h, 1)));
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    pen.setTransform(ratio, 0, 0, ratio, 0, 0);
    pen.fillStyle = '#fff';
    const count = Math.max(28, Math.min(140, Math.round(w * h / 9650)));
    const old = flakes;
    flakes = Array.from({ length: count }, (_, index) => {
      if (old?.[index] && width && height) {
        const f = old[index];
        f.x *= w / width;
        f.y *= h / height;
        return f;
      }
      const depth = Math.random();
      return {
        x: Math.random() * w, y: Math.random() * h,
        size: index % 8 === 0 ? 5 + depth * 4 : 0.6 + 1.9 * depth,
        opacity: 0.27 + depth * 0.48,
        speed: 15 + depth * 40, drift: 8 + depth * 26,
        phase: Math.random() * Math.PI * 2, frequency: 0.35 + Math.random() * 0.55,
        rotation: (Math.random() - 0.5) * 0.95,
      };
    });
    width = w;
    height = h;
    draw(0);
  }
  function animate(now) {
    const delta = now - previous;
    if (delta >= 1000 / 30 - 1) {
      draw(Math.min(delta, 80) / 1000);
      previous = now;
    }
    request = requestAnimationFrame(animate);
  }
  function sync() {
    cancelAnimationFrame(request);
    if (document.hidden || reduced.matches) return;
    previous = performance.now();
    request = requestAnimationFrame(animate);
  }
  resize();
  sync();
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', sync);
  reduced.addEventListener('change', sync);
  return () => {
    cancelAnimationFrame(request);
    window.removeEventListener('resize', resize);
    document.removeEventListener('visibilitychange', sync);
    reduced.removeEventListener('change', sync);
  };
}

export function initWinter(button) {
  if (!button || button.classList.contains('atelier-winter-trigger')) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const forced = new URLSearchParams(location.search).get('winter');
  let active = forced === '1';
  if (forced !== '1' && forced !== '0') {
    try { active = localStorage.getItem(preferenceKey) === '1'; } catch { /* Private browsing */ }
  }
  let dispose;
  function apply(clicked = false) {
    document.documentElement.classList.toggle('winter', active);
    button.setAttribute('aria-pressed', String(active));
    if (!active) {
      dispose?.();
      dispose = undefined;
      return;
    }
    const snow = document.createElement('canvas');
    snow.className = 'atelier-snow';
    snow.setAttribute('aria-hidden', 'true');
    const glow = document.createElement('div');
    glow.className = 'atelier-aurora';
    glow.setAttribute('aria-hidden', 'true');
    document.querySelector('.hero')?.append(glow);
    const lights = makeLights();
    document.body.append(snow, lights);
    const stop = makeSnow(snow, reduced);
    const endShow = clicked || forced === '1' ? celebrate(button, reduced, !clicked) : null;
    dispose = () => {
      endShow?.();
      stop();
      snow.remove();
      lights.remove();
      glow.remove();
    };
  }
  button.classList.add('atelier-winter-trigger');
  if (!button.hasAttribute('aria-label')) button.setAttribute('aria-label', 'Новогоднее оформление');
  button.addEventListener('click', () => {
    active = !active;
    apply(true);
    const value = active ? '1' : '0';
    try { localStorage.setItem(preferenceKey, value); } catch { /* Storage is optional. */ }
    const url = new URL(location.href);
    if (url.searchParams.has('winter')) {
      url.searchParams.set('winter', value);
      try { history.replaceState(history.state, '', url); } catch { /* Embedded previews */ }
    }
  });
  apply();
}
