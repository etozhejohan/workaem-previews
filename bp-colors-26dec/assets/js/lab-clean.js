// Интерактивный пример из «ПРО100 ЧИСТО». Рисунки и насадка взяты из проекта.
(() => {
  'use strict';
  const root = document.querySelector('[data-lab-clean]');
  if (!root) return;
  const panel = root.closest('[data-lab-panel]') || root;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const simple = () => reduced.matches || document.documentElement.dataset.motion === 'less';

  function mount() {
    root.innerHTML = `
      <div class="wash-scene">
        <img class="wash-room" alt="" src="assets/lab/clean/sofa-after.svg" draggable="false">
        <canvas width="1200" height="900" role="img" aria-label="Бирюзовый диван с пятнами"></canvas>
        <img class="wash-nozzle" alt="" src="assets/lab/clean/nozzle.svg" draggable="false">
      </div>
      <div class="wash-info">
        <h2>Отмойте диван</h2>
        <p class="wash-hint">Ведите насадку по пятнам мышью или пальцем. Следите, как меняется цвет обивки.</p>
        <div class="wash-progress"><span>Очищено</span><strong>0%</strong></div>
        <progress value="0" max="100" aria-label="Очищено"></progress>
        <div class="wash-actions">
          <button type="button" class="wash-auto" disabled>Очистить всё</button>
          <button type="button" class="wash-reset" disabled aria-label="Начать чистку заново" title="Начать заново">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 4v6h6M3 10a9 9 0 1 1 1.7 7.6"/></svg>
          </button>
        </div>
        <span class="sr" role="status"></span>
      </div>`;
    const scene = root.querySelector('.wash-scene');
    const nozzle = root.querySelector('.wash-nozzle');
    const canvas = root.querySelector('canvas');
    const ctx = canvas.getContext('2d');
    const meter = root.querySelector('progress');
    const percent = root.querySelector('strong');
    const live = root.querySelector('[role=status]');
    const auto = root.querySelector('.wash-auto');
    const reset = root.querySelector('.wash-reset');
    const stain = new Image();
    const clean = root.querySelector('.wash-room');
    stain.src = 'assets/lab/clean/sofa-before.svg';
    let last, pointer, points, total, frame, startedAt, foamAt = 0;
    let ready = false;
    const radius = 72;
    function move(x, y) {
      nozzle.style.left = x / 8 + '%';
      nozzle.style.top = y / 6 + '%';
    }
    function update(value) {
      meter.value = value;
      percent.textContent = value + '%';
    }
    function stop() {
      cancelAnimationFrame(frame);
      frame = 0;
      pointer = last = null;
      if (meter.value !== 100) auto.textContent = 'Очистить всё';
    }
    function start() {
      stop();
      scene.classList.remove('is-clean');
      root.querySelectorAll('.wash-foam').forEach(el => el.remove());
      ctx.setTransform(1.5, 0, 0, 1.5, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(stain, 0, 0, 800, 600);
      ctx.globalCompositeOperation = 'destination-out';
      // Сетка в координатах исходного SVG. Учитываем спинку, сиденье и подлокотники.
      points = [];
      for (let y = 210; y < 485; y += 10) {
        for (let x = 130; x < 675; x += 10) {
          if (y >= 286 || (x >= 175 && x <= 625)) points.push({ x, y });
        }
      }
      total = points.length;
      move(523, 375);
      update(0);
      auto.textContent = 'Очистить всё';
      canvas.setAttribute('aria-label', 'Бирюзовый диван с пятнами');
      auto.disabled = reset.disabled = false;
    }
    function finish() {
      stop();
      update(100);
      scene.classList.add('is-clean');
      canvas.setAttribute('aria-label', 'Чистый бирюзовый диван');
      live.textContent = 'Готово! Диван чистый.';
      auto.textContent = 'Ещё раз';
    }
    function wipe(x, y) {
      const from = last || { x, y };
      const dx = x - from.x, dy = y - from.y;
      const steps = Math.ceil(Math.hypot(dx, dy) / 24) || 1;
      const remaining = points.length;
      move(x, y);
      // След непрерывен и при редких событиях движения. Повторные проходы не считаются дважды.
      for (let i = 1; i <= steps; i++) {
        const px = from.x + dx * i / steps, py = from.y + dy * i / steps;
        if (px < 85 || px > 715 || py < 155 || py > 540) continue;
        ctx.beginPath();
        ctx.arc(px, py, radius, 0, Math.PI * 2);
        ctx.fill();
        points = points.filter(p => (p.x - px) ** 2 + (p.y - py) ** 2 > radius ** 2);
      }
      last = { x, y };
      if (points.length === remaining) return;
      const now = performance.now();
      if (!simple() && now - foamAt > 55 && scene.animate) {
        const foam = document.createElement('i');
        foam.className = 'wash-foam';
        foam.style.left = x / 8 + '%';
        foam.style.top = y / 6 + '%';
        scene.append(foam);
        const drift = 40 * (Math.random() - .5);
        foam.animate([
          { transform: 'scale(.55)' },
          { transform: 'translate(' + drift + 'px,-46px) scale(1.35)', opacity: 0 }
        ], { duration: 470, easing: 'ease-out' }).onfinish = () => foam.remove();
        foamAt = now;
      }
      if (points.length < total * .055) finish();
      else update(Math.floor((1 - points.length / total) * 100));
    }

    function scrub(e) {
      if (!ready || frame || meter.value === 100 || !e.isPrimary) return;
      const box = scene.getBoundingClientRect();
      const x = (e.clientX - box.left) / box.width * 800;
      const y = (e.clientY - box.top) / box.height * 600;
      if (x < 0 || x > 800 || y < 0 || y > 600) {
        last = null;
        return;
      }
      wipe(x, y);
    }
    canvas.addEventListener('pointerdown', e => {
      if (!e.isPrimary || e.button !== 0 || !ready || meter.value === 100) return;
      if (frame) stop();
      canvas.setPointerCapture(e.pointerId);
      pointer = e.pointerId;
      last = null;
      scrub(e);
    });
    canvas.addEventListener('pointermove', e => {
      if (pointer === e.pointerId || (e.pointerType === 'mouse' && e.buttons === 0)) scrub(e);
    });
    for (const event of ['pointerleave', 'lostpointercapture', 'pointercancel', 'pointerup']) {
      canvas.addEventListener(event, e => {
        if (!frame && (pointer == null || pointer === e.pointerId)) pointer = last = null;
      });
    }

    function sweep(now) {
      if (simple()) return finish();
      if (panel.hidden || document.hidden) return stop();
      startedAt ??= now;
      const t = Math.min(3, (now - startedAt) / 800);
      const row = Math.min(2, Math.floor(t));
      wipe(400 - 240 * Math.cos(t * Math.PI), 248 + 98 * row);
      if (t >= 3) finish();
      else if (meter.value < 100) frame = requestAnimationFrame(sweep);
    }
    auto.addEventListener('click', () => {
      if (meter.value === 100) return reset.click();
      if (simple() || frame) return finish();
      last = pointer = startedAt = null;
      auto.textContent = 'Завершить';
      frame = requestAnimationFrame(sweep);
    });
    reset.addEventListener('click', () => {
      start();
      live.textContent = 'Можно начать чистку заново.';
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting && frame) stop();
      }).observe(root);
    }
    new MutationObserver(() => { if (panel.hidden) stop(); }).observe(panel, { attributes: true, attributeFilter: ['hidden'] });
    Promise.all([stain.decode(), clean.decode()]).then(() => {
      ready = true;
      start();
    }).catch(() => {
      root.querySelector('.wash-hint').textContent = 'Не удалось загрузить рисунки. Обновите страницу.';
    });
  }

  // Не загружаем сцену, пока посетитель не откроет вкладку.
  if (!panel.hidden) mount();
  else {
    const show = new MutationObserver(() => {
      if (panel.hidden) return;
      show.disconnect();
      mount();
    });
    show.observe(panel, { attributes: true, attributeFilter: ['hidden'] });
  }
})();
