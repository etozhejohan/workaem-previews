(() => {
  'use strict';
  const root = document.querySelector('[data-lab-compare]');
  if (!root) return;

  // Парные снимки из галереи сайта «Сатурн PDR».
  const jobs = [
    ['fender', 'Переднее крыло', 'Залом металла над колесом', 'Ровные блики на восстановленном крыле'],
    ['door', 'Передняя дверь', 'Вмятина в нижней части двери', 'Выровненная дверь без вмятины'],
    ['arch', 'Заднее крыло', 'Вмятина под задним фонарём', 'Восстановленный изгиб крыла']
  ];
  const script = new URL(document.currentScript.src);
  const photo = (id, side) => new URL('../lab/compare/' + id + '-' + side + '.webp' + script.search, script).href;
  root.innerHTML = `
    <div class="bp-compare-view">
      ${jobs.map(([id, , before, after], i) => `
        <div data-pair="${id}"${i ? ' hidden' : ''}>
          <img class="bp-compare-after" loading="lazy" src="${photo(id, 'after')}" alt="${after}">
          <div class="bp-compare-mask">
            <img loading="lazy" src="${photo(id, 'before')}" alt="${before}">
          </div>
        </div>`).join('')}
      <span class="bp-compare-tag" aria-hidden="true">До</span>
      <span class="bp-compare-tag" aria-hidden="true">После</span>
      <span class="bp-compare-line" aria-hidden="true"></span>
      <span class="bp-compare-grip" aria-hidden="true">
        <svg viewBox="0 0 32 24" width="32" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="m10 6-6 6 6 6m12-12 6 6-6 6M16 4v16"/>
        </svg>
      </span>
      <input type="range" min="0" max="100" value="56" aria-label="Сравнение до и после ремонта">
    </div>
    <div class="bp-compare-info">
      <h2>Ремонт вмятин</h2>
      <div class="bp-compare-options" role="group" aria-label="Выберите работу">
        ${jobs.map(([id, label]) => `
          <button type="button">
            <img loading="lazy" src="${photo(id, 'before')}" alt="">
            <span>${label}</span>
          </button>`).join('')}
      </div>
      <small>Фото из отзывов о «Сатурн PDR» в 2ГИС</small>
    </div>`;

  const view = root.querySelector('.bp-compare-view');
  const slider = view.querySelector('input');
  const pairs = view.querySelectorAll('[data-pair]');
  const options = root.querySelectorAll('button');
  function update() {
    const split = slider.valueAsNumber;
    view.style.setProperty('--bp-split', split + '%');
    view.dataset.edge = split < 22 ? 'left' : split > 72 ? 'right' : '';
    slider.setAttribute('aria-valuetext', 'До ремонта ' + split + ' %, после ' + (100 - split) + ' %');
  }
  function choose(index) {
    options.forEach((button, i) => {
      button.setAttribute('aria-pressed', String(i === index));
      pairs[i].hidden = i !== index;
    });
    slider.setAttribute('aria-label', jobs[index][1] + ' до и после ремонта');
    slider.value = slider.defaultValue;
    update();
  }
  options.forEach((button, i) => button.addEventListener('click', () => choose(i)));
  slider.addEventListener('input', update);
  // Один проход показывает жест. При первом действии управление сразу у посетителя.
  if (window.CSS?.registerProperty) {
    const stopHint = () => view.removeAttribute('data-hint');
    view.setAttribute('data-hint', '');
    view.addEventListener('animationend', e => {
      if (e.animationName === 'bp-compare-hint') stopHint();
    });
    root.addEventListener('pointerdown', stopHint, { once: true });
    root.addEventListener('focusin', stopHint, { once: true });
  }
  choose(0);
})();
