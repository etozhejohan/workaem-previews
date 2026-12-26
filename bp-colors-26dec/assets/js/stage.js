/*
 * BlackPromt — «сцена» первого экрана.
 * Рой искр (идея) собирается в контур окна сайта, телефона или игровой приставки,
 * и внутри проявляется настоящий проект. Курсор расталкивает искры.
 */
(function () {
  'use strict';

  function Stage(root, opts) {
    this.root = root; this.opts = opts || {};
    this.cv = root.querySelector('canvas'); this.ctx = this.cv.getContext('2d');
    this.screens = {};
    Array.prototype.forEach.call(root.querySelectorAll('[data-stage-screen]'), function (el) { this.screens[el.dataset.stageScreen] = el; }, this);
    this.n = this.opts.count || 2200;
    var n = this.n;
    this.x = new Float32Array(n); this.y = new Float32Array(n); this.vx = new Float32Array(n); this.vy = new Float32Array(n);
    this.tx = new Float32Array(n); this.ty = new Float32Array(n); this.sd = new Float32Array(n);
    for (var i = 0; i < n; i++) this.sd[i] = Math.random();
    this.type = null; this.phase = 'swarm'; this.phaseT = 0; this.running = false; this.visible = true;
    this.px = -9999; this.py = -9999; this.kick = 0; this.colors = ['#fff', '#fa0', '#f50']; this.ink = '#ccc'; this.last = 0; this.t = 0;
    this._f = this.frame.bind(this);
    this.resize(true);
  }

  // Геометрия трёх «устройств» в долях сцены. По ней же расставляются настоящие скриншоты.
  Stage.prototype.geo = function (type) {
    var W = this.W, H = this.H;
    if (type === 'app') {
      var h = H * 0.94, w = Math.min(W * 0.4, h * 0.49); h = Math.min(h, w * 2.06);
      var x = (W - w) / 2, y = (H - h) / 2;
      return { outer: [x, y, w, h, Math.min(30, w * 0.16)], screen: [x + 7, y + 7, w - 14, h - 14, Math.min(24, w * 0.13)] };
    }
    if (type === 'game') {
      var gw = W * 0.98, gh = Math.min(H * 0.62, gw * 0.46), gx = (W - gw) / 2, gy = (H - gh) / 2;
      var sw = gw * 0.6, sh = gh * 0.84;
      return { outer: [gx, gy, gw, gh, gh * 0.3], screen: [(W - sw) / 2, (H - sh) / 2, sw, sh, 8], pad: [gx + gw * 0.1, H / 2], btn: [gx + gw * 0.9, H / 2] };
    }
    var bw = W * 0.96, bh = Math.min(H * 0.84, bw * 0.66), bx = (W - bw) / 2, by = (H - bh) / 2, bar = 34;
    return { outer: [bx, by, bw, bh, 14], screen: [bx + 1, by + bar, bw - 2, bh - bar - 1, 13], bar: bar };
  };

  var DIMS = { site: ['1440', '900'], app: ['390', '844'], game: ['1280', '720'] };
  function rr(c, x, y, w, h, r) {
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }

  // Контур устройства. part = 'main' — внешняя линия, 'detail' — мелочи (панель, кнопки).
  Stage.prototype.trace = function (c, type, part) {
    var W = this.W, H = this.H;
    if (type === 'word') {
      if (part !== 'main') return;
      var size = 120; c.font = '800 ' + size + 'px Commissioner, "Segoe UI", Arial, sans-serif';
      size = Math.min(H * 0.5, size * (W * 0.98) / Math.max(1, c.measureText(this.wordText).width));
      c.font = '800 ' + size + 'px Commissioner, "Segoe UI", Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.strokeText(this.wordText, W / 2, H / 2); return;
    }
    var g = this.geo(type), o = g.outer, s = g.screen, lw = c.lineWidth;
    if (part === 'main') { rr(c, o[0], o[1], o[2], o[3], o[4]); c.stroke(); return; }
    if (type === 'site') {
      c.beginPath(); c.moveTo(o[0], o[1] + g.bar); c.lineTo(o[0] + o[2], o[1] + g.bar); c.stroke();
      for (var i = 0; i < 3; i++) { c.beginPath(); c.arc(o[0] + 20 + i * 17, o[1] + g.bar / 2, 4, 0, 6.3); c.stroke(); }
      rr(c, o[0] + 86, o[1] + 9, o[2] * 0.42, g.bar - 18, 8); c.stroke();
    } else if (type === 'app') {
      rr(c, o[0] + o[2] * 0.36, o[1] + 11, o[2] * 0.28, 7, 3.5); c.stroke();
    } else {
      rr(c, s[0] - 5, s[1] - 5, s[2] + 10, s[3] + 10, 11); c.stroke();
      var p = g.pad, a = o[3] * 0.13, t = a * 0.36;
      c.beginPath(); c.moveTo(p[0] - t, p[1] - a); c.lineTo(p[0] + t, p[1] - a); c.lineTo(p[0] + t, p[1] - t); c.lineTo(p[0] + a, p[1] - t); c.lineTo(p[0] + a, p[1] + t); c.lineTo(p[0] + t, p[1] + t);
      c.lineTo(p[0] + t, p[1] + a); c.lineTo(p[0] - t, p[1] + a); c.lineTo(p[0] - t, p[1] + t); c.lineTo(p[0] - a, p[1] + t); c.lineTo(p[0] - a, p[1] - t); c.lineTo(p[0] - t, p[1] - t); c.closePath(); c.stroke();
      var b = g.btn, r = o[3] * 0.065;
      c.beginPath(); c.arc(b[0] + r * 0.9, b[1] - r * 1.3, r, 0, 6.3); c.stroke();
      c.beginPath(); c.arc(b[0] - r * 0.9, b[1] + r * 1.3, r, 0, 6.3); c.stroke();
    }
    c.lineWidth = lw;
  };

  // Точки-цели для пылинок: рисуем контур на скрытом холсте и берём закрашенные пиксели.
  Stage.prototype.points = function (type) {
    var W = Math.round(this.W), H = Math.round(this.H), oc = document.createElement('canvas'); oc.width = W; oc.height = H;
    var c = oc.getContext('2d');
    c.strokeStyle = '#fff'; c.lineWidth = type === 'word' ? 2 : 2.4; c.lineJoin = 'round'; c.lineCap = 'round';
    this.trace(c, type, 'main'); this.trace(c, type, 'detail');
    var d = c.getImageData(0, 0, W, H).data, lit = [];
    for (var y = 0; y < H; y += 1) for (var x = 0; x < W; x += 1) if (d[(y * W + x) * 4 + 3] > 120) lit.push(x, y);
    return lit;
  };

  Stage.prototype.place = function () {
    for (var k in this.screens) {
      var s = this.geo(k).screen, el = this.screens[k];
      el.style.left = s[0] + 'px'; el.style.top = s[1] + 'px'; el.style.width = s[2] + 'px'; el.style.height = s[3] + 'px'; el.style.borderRadius = s[4] + 'px';
    }
  };

  Stage.prototype.resize = function (first) {
    var r = this.root.getBoundingClientRect(); if (!r.width) return;
    this.W = r.width; this.H = r.height; this.rect = r;
    var d = Math.min(window.devicePixelRatio || 1, 2); this.d = d;
    // холст шире сцены на 12% с каждой стороны, чтобы искрам было куда разлетаться
    var cr = this.cv.getBoundingClientRect();     // поля холста задаёт CSS (на телефоне они меньше)
    this.ox = (cr.width - this.W) / 2; this.oy = (cr.height - this.H) / 2;
    this.cv.width = Math.round(cr.width * d); this.cv.height = Math.round(cr.height * d);
    this.place();
    if (first) for (var i = 0; i < this.n; i++) { this.x[i] = this.W * (0.3 + Math.random() * 0.4); this.y[i] = this.H * (0.3 + Math.random() * 0.4); }
    if (this.type && this.phase !== 'swarm') this.assign(this.type);
  };

  Stage.prototype.assign = function (type) {
    var lit = this.points(type), m = lit.length / 2;
    if (!m) return;
    for (var i = 0; i < this.n; i++) { var j = (Math.random() * m) | 0; this.tx[i] = lit[j * 2] + (Math.random() - 0.5) * 1.6; this.ty[i] = lit[j * 2 + 1] + (Math.random() - 0.5) * 1.6; }
  };

  Stage.prototype.setColors = function () {
    var cs = getComputedStyle(document.documentElement);
    this.colors = [cs.getPropertyValue('--g1').trim() || '#fff', cs.getPropertyValue('--g2').trim() || '#fa0', cs.getPropertyValue('--g3').trim() || '#f50'];
    this.ink = cs.getPropertyValue('--text2').trim() || '#ccc';
  };

  // Показать устройство: сначала искры разлетаются, потом собираются в новый контур, потом проявляется проект.
  Stage.prototype.show = function (type, instant) {
    if (!this.screens[type]) return;
    this.type = type;
    for (var k in this.screens) this.screens[k].classList.remove('is-on');
    this.root.dataset.stageType = type;
    if (instant) { this.phase = 'formed'; this.assign(type); this.screens[type].classList.add('is-on'); return; }
    this.phase = 'burst'; this.phaseAt = performance.now();
    var cx = this.W / 2, cy = this.H / 2;
    for (var i = 0; i < this.n; i++) { var a = Math.random() * 6.283, s = 180 + Math.random() * 520; this.vx[i] += Math.cos(a) * s + (cy - this.y[i]) * 1.6; this.vy[i] += Math.sin(a) * s - (cx - this.x[i]) * 1.6; }
  };
  // Собрать из искр слово (вступление с названием студии).
  Stage.prototype.word = function (text) {
    this.wordText = text; this.type = 'word';
    for (var k in this.screens) this.screens[k].classList.remove('is-on');
    this.phase = 'form'; this.phaseAt = performance.now(); this.assign('word');
  };
  Stage.prototype.pulse = function (v) { this.kick = Math.min(1, this.kick + (v || 0.5)); };
  Stage.prototype.point = function (cx, cy) { var r = this.root.getBoundingClientRect(); this.px = cx - r.left; this.py = cy - r.top; };
  Stage.prototype.unpoint = function () { this.px = -9999; this.py = -9999; };

  Stage.prototype.frame = function (now) {
    if (!this.running) return;
    requestAnimationFrame(this._f);
    if (!this.visible) { this.last = now; return; }
    var dt = Math.min((now - this.last) / 1000 || 0.016, 0.04); this.last = now; this.t += dt; this.phaseT = (now - (this.phaseAt || now)) / 1000;
    if (this.phase === 'burst' && this.phaseT > 0.5) { this.phase = 'form'; this.phaseAt = now; this.phaseT = 0; this.assign(this.type); }
    if (this.phase === 'form' && this.phaseT > 0.85) { this.phase = 'formed'; if (this.screens[this.type]) this.screens[this.type].classList.add('is-on'); }
    var n = this.n, x = this.x, y = this.y, vx = this.vx, vy = this.vy, tx = this.tx, ty = this.ty, sd = this.sd;
    var W = this.W, H = this.H, cx = W / 2, cy = H / 2, t = this.t, px = this.px, py = this.py, kick = this.kick;
    var free = this.phase === 'burst' || this.phase === 'swarm';
    var k = this.phase === 'form' ? 26 : 42, damp = Math.pow(free ? 0.06 : 0.0009, dt);
    for (var i = 0; i < n; i++) {
      var ax, ay;
      if (free) {            // рой: вращение вокруг центра и лёгкое притяжение
        var dx = cx - x[i], dy = cy - y[i];
        ax = dx * 1.5 - dy * 2.4 + Math.sin(t * 1.7 + sd[i] * 40) * 60; ay = dy * 1.5 + dx * 2.4 + Math.cos(t * 1.3 + sd[i] * 50) * 60;
      } else {               // сборка: пружина к своей точке контура + дрожание
        var isWord = this.type === 'word', wob = (isWord ? 0.4 : 0.7) + kick * 9;
        ax = (tx[i] + Math.sin(t * 2.3 + sd[i] * 70) * wob - x[i]) * k; ay = (ty[i] + Math.cos(t * 2.0 + sd[i] * 90) * wob - y[i]) * k;
        if (isWord) { ax *= 1.6; ay *= 1.6; }
        else if (sd[i] > 0.93) { ax *= 0.22; ay *= 0.22; ax += Math.sin(t * 0.9 + sd[i] * 300) * 46; ay += Math.cos(t * 0.7 + sd[i] * 200) * 46; }   // часть искр остаётся «свободной»
      }
      var qx = x[i] - px, qy = y[i] - py, q2 = qx * qx + qy * qy;
      if (q2 < 8100) { var f = (1 - q2 / 8100) * 2600 / (Math.sqrt(q2) + 8); ax += qx * f; ay += qy * f; }
      vx[i] = (vx[i] + ax * dt) * damp; vy[i] = (vy[i] + ay * dt) * damp;
      x[i] += vx[i] * dt; y[i] += vy[i] * dt;
    }
    this.kick *= Math.pow(0.05, dt);
    var c = this.ctx, d = this.d, cols = this.colors, ox = this.ox, oy = this.oy;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.cv.width, this.cv.height);
    c.setTransform(d, 0, 0, d, ox * d, oy * d);
    var grad = c.createLinearGradient(0, 0, W, 0); grad.addColorStop(0, cols[0]); grad.addColorStop(0.5, cols[1]); grad.addColorStop(1, cols[2]);
    var settled = this.phase === 'formed', formT = this.phase === 'form' ? Math.min(1, this.phaseT / 0.85) : (settled ? 1 : 0);
    // 1. световая пыль: быстрые пылинки тянут за собой короткий след, спокойные — едва заметные точки
    c.globalCompositeOperation = 'lighter'; c.strokeStyle = grad; c.fillStyle = grad; c.lineCap = 'round';
    c.globalAlpha = settled ? 0.5 : 0.8; c.lineWidth = 1; c.beginPath();
    for (var j = 0; j < n; j++) {
      var sp = vx[j] * vx[j] + vy[j] * vy[j];
      if (sp > 900) { c.moveTo(x[j], y[j]); c.lineTo(x[j] - vx[j] * 0.035, y[j] - vy[j] * 0.035); }
    }
    c.stroke();
    c.globalAlpha = settled ? 0.34 : 0.6;
    for (var m = 0; m < n; m++) { if (vx[m] * vx[m] + vy[m] * vy[m] <= 900) c.fillRect(x[m] - 0.5, y[m] - 0.5, sd[m] > 0.85 ? 1.5 : 1, sd[m] > 0.85 ? 1.5 : 1); }
    // 2. неоновая линия: контур «дорисовывается» светом, пока пыль собирается
    if (formT > 0 && this.type) {
      var per = this.type === 'word' ? 520 : 2 * (W + H), breath = 0.86 + 0.14 * Math.sin(t * 1.6);
      c.globalAlpha = breath; c.strokeStyle = grad; c.lineJoin = 'round';
      c.shadowColor = cols[1]; c.shadowBlur = 18 * d; c.lineWidth = this.type === 'word' ? 1.6 : 2;
      c.setLineDash([per * formT, per * 3]); this.trace(c, this.type, 'main');
      c.shadowBlur = 6 * d; c.lineWidth = 1; c.globalAlpha = breath * 0.9; c.strokeStyle = '#fff'; this.trace(c, this.type, 'main');   // белая «сердцевина»
      c.setLineDash([]);
      var dt2 = Math.max(0, (formT - 0.55) / 0.45);
      if (dt2 > 0) { c.globalAlpha = dt2 * 0.85; c.strokeStyle = grad; c.lineWidth = 1.4; c.shadowBlur = 10 * d; this.trace(c, this.type, 'detail'); }
      c.shadowBlur = 0;
      // 3. размерные линии, как на чертеже: ширина сверху, высота слева
      if (settled && this.type !== 'word') {
        var da = Math.min(1, Math.max(0, (this.phaseT - 0.25) / 0.7)), o = this.geo(this.type).outer, lab = DIMS[this.type] || ['', ''];
        var x0 = o[0], x1 = o[0] + o[2], y0 = o[1], y1 = o[1] + o[3], gy = y0 - 18, gx = x0 - 18, mx = (x0 + x1) / 2, my = (y0 + y1) / 2, hw = (x1 - x0) / 2 * da, hh = (y1 - y0) / 2 * da;
        c.globalCompositeOperation = 'source-over'; c.globalAlpha = 0.75 * da; c.strokeStyle = this.ink; c.fillStyle = this.ink; c.lineWidth = 1;
        c.beginPath();
        c.moveTo(mx - hw, gy); c.lineTo(mx + hw, gy); c.moveTo(x0, gy - 5); c.lineTo(x0, gy + 9); c.moveTo(x1, gy - 5); c.lineTo(x1, gy + 9);
        c.moveTo(gx, my - hh); c.lineTo(gx, my + hh); c.moveTo(gx - 5, y0); c.lineTo(gx + 9, y0); c.moveTo(gx - 5, y1); c.lineTo(gx + 9, y1);
        c.stroke();
        c.font = '600 11px "JetBrains Mono", ui-monospace, monospace'; c.textAlign = 'center'; c.textBaseline = 'bottom';
        c.fillText(lab[0], mx, gy - 4);
        c.save(); c.translate(gx - 4, my); c.rotate(-Math.PI / 2); c.fillText(lab[1], 0, 0); c.restore();
      }
    }
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.setTransform(1, 0, 0, 1, 0, 0);
  };

  Stage.prototype.start = function () { if (this.running) return; this.running = true; this.last = performance.now(); this.root.classList.add('is-live'); requestAnimationFrame(this._f); };
  Stage.prototype.stop = function () { this.running = false; this.root.classList.remove('is-live'); this.ctx.setTransform(1, 0, 0, 1, 0, 0); this.ctx.clearRect(0, 0, this.cv.width, this.cv.height); if (this.type && this.type !== 'word') this.show(this.type, true); };

  window.BPStage = Stage;
})();
