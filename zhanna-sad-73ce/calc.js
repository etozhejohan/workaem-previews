// Resting expenditure: Mifflin et al., Am J Clin Nutr 1990, doi:10.1093/ajcn/51.2.241.
// Multipliers: phes.appstate.edu/laboratories/chfa/metabolic-fitness-testing.
const activities = [
  [1.2, 'Почти без тренировок'],
  [1.375, '1–3 лёгкие тренировки'],
  [1.55, '3–5 умеренных тренировок'],
  [1.725, '6–7 интенсивных тренировок'],
  [1.9, 'Тяжёлый труд и тренировки']
];

const fields = [
  { key: 'age', label: 'Возраст, лет', example: 35, min: 19, max: 78 },
  { key: 'height', label: 'Рост, см', example: 168, min: 120, max: 240 },
  { key: 'weight', label: 'Вес, кг', example: 65, min: 35, max: 300 }
];

function readNumber(field, raw) {
  const text = String(raw).trim().replace(',', '.');
  const pattern = field.key === 'age' ? /^\d{2}$/ : /^\d{2,3}(?:\.\d{1,2})?$/;
  const value = Number(text);
  return pattern.test(text) && value >= field.min && value <= field.max ? value : null;
}

export function estimateEnergy({ sex, activity, ...input }) {
  const factor = activities.find(([value]) => value === Number(activity))?.[0];
  const [age, height, weight] = fields.map(field => readNumber(field, input[field.key]));
  if (!factor || !age || !height || !weight || !['f', 'm'].includes(sex)) return null;
  const resting = 10 * weight + 6.25 * height - 5 * age + (sex === 'f' ? -161 : 5);
  return { resting: Math.round(resting), total: Math.round(resting * factor), factor };
}

const number = new Intl.NumberFormat('ru-RU', { useGrouping: 'always' });
const instances = new WeakMap();
const radius = 145;
const perimeter = 2 * Math.PI * radius;

function dialTemplate() {
  // One graduation for every percent, with longer marks at multiples of five and ten.
  const marks = ['', '', ''];
  for (let i = 0; i < 100; i++) {
    const level = i % 10 === 0 ? 2 : i % 5 === 0 ? 1 : 0;
    const angle = 2 * Math.PI * i / 100;
    const point = r => (Math.sin(angle) * r).toFixed(2) + ' ' + (-Math.cos(angle) * r).toFixed(2);
    marks[level] += 'M' + point(162) + 'L' + point([166, 170, 175][level]);
  }
  return `<svg class="calc-dial" viewBox="-180 -180 360 360" aria-hidden="true" focusable="false" fill="none">
    <g class="calc-ticks">${marks.map(d => '<path d="' + d + '"/>').join('')}</g>
    <circle class="calc-inner" r="127"/>
    <g class="calc-sectors" transform="rotate(-90)">
      <circle class="calc-empty" r="${radius}"/>
      <circle class="calc-arc-rest" r="${radius}" stroke-dashoffset="-3"/>
      <circle class="calc-arc-extra" r="${radius}" stroke-dashoffset="-3" transform="scale(1 -1)"/>
      <g class="calc-traces" stroke-dasharray="36 ${perimeter}" opacity="0">
        <circle r="${radius}"/>
        <circle r="${radius}" transform="scale(1 -1)"/>
      </g>
    </g>
    <g class="calc-index">
      <circle cy="-145" r="12"/>
      <circle cy="-145" r="5"/>
    </g>
  </svg>`;
}

// Only the decorative arcs interpolate. Text and accessibility output always contain the calculation.
function bindDial(root, reduced) {
  const svg = root.querySelector('.calc-dial');
  const base = svg.querySelector('.calc-arc-rest');
  const extra = svg.querySelector('.calc-arc-extra');
  const marker = svg.querySelector('.calc-index');
  const ticks = svg.querySelector('.calc-ticks');
  const traces = svg.querySelector('.calc-traces');
  let rest = 0, active = 0, target = 0, frame = 0, signal, observer;
  let visible = !('IntersectionObserver' in window);
  let entered = visible;

  function draw(a, b) {
    rest = a;
    active = b;
    base.setAttribute('stroke-dasharray', Math.max(0, a * perimeter - 6) + ' ' + perimeter);
    extra.setAttribute('stroke-dasharray', Math.max(0, b * perimeter - 6) + ' ' + perimeter);
    marker.setAttribute('transform', 'rotate(' + a * 360 + ')');
    marker.setAttribute('opacity', Math.max(0, (a + b - .91) / .09));
  }
  function settle() {
    cancelAnimationFrame(frame);
    signal?.cancel();
    traces.setAttribute('opacity', '0');
    draw(target, target ? 1 - target : 0);
  }
  function transition(initial) {
    if (!target || reduced.matches || !visible) return settle();
    cancelAnimationFrame(frame);
    signal?.cancel();
    const a = initial ? 0 : rest, b = initial ? 0 : active;
    const goal = target;
    const start = performance.now(), duration = initial ? 1100 : 610;
    function tick(now) {
      const progress = Math.max(0, Math.min(1, (now - start) / duration));
      const blend = 1 - (1 - progress) ** 3;
      draw(a + (goal - a) * blend, b + (1 - goal - b) * blend);
      // Changing weight can alter the total while leaving the split nearly unchanged.
      // A brief highlight follows each existing arc to the new division.
      if (a && b) {
        const distance = 1 - (1 - progress) ** 2;
        traces.setAttribute('opacity', progress < 1 ? Math.sin(Math.PI * progress) * .85 : 0);
        traces.firstElementChild.setAttribute('stroke-dashoffset', -6 - (rest * perimeter - 55) * distance);
        traces.lastElementChild.setAttribute('stroke-dashoffset', -6 - (active * perimeter - 55) * distance);
      }
      if (progress < 1) frame = requestAnimationFrame(tick);
    }
    tick(start);
    signal = ticks.animate?.([
      { transform: initial ? 'rotate(-36deg) scale(.91)' : 'rotate(-3.6deg) scale(.985)', opacity: .36 },
      { transform: 'rotate(0) scale(1)', opacity: 1 }
    ], { duration, easing: 'cubic-bezier(.16,.78,.28,1)' });
  }
  if (!visible) {
    observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !entered) {
        entered = true;
        transition(true);
      } else if (!visible) settle();
    }, { threshold: .12 });
    observer.observe(svg);
  }
  reduced.addEventListener('change', settle);
  return {
    set(energy) {
      target = energy ? energy.resting / energy.total : 0;
      transition(false);
    },
    destroy() {
      observer?.disconnect();
      reduced.removeEventListener('change', settle);
      settle();
    }
  };
}

function fieldTemplate({ key, label, example, min, max }) {
  return `<div class="calc-field">
    <label for="calc-${key}">${label}</label>
    <input id="calc-${key}" data-key="${key}" type="text" inputmode="${key === 'age' ? 'numeric' : 'decimal'}"
      enterkeyhint="${key === 'weight' ? 'done' : 'next'}" autocomplete="off" spellcheck="false"
      value="${example}" aria-describedby="calc-${key}-note">
    <span class="calc-hint" id="calc-${key}-note">${min}–${max}</span>
  </div>`;
}

// All markup comes from this module. No form action, storage or outbound request.
export function mountCalc(root) {
  instances.get(root)?.();
  root.innerHTML = `
    <div class="calc-layout">
      <div class="calc-inputs">
        <div class="calc-head">
          <fieldset class="calc-sex">
            <legend class="calc-visually-hidden">Пол</legend>
            <label><input type="radio" name="calc-sex" value="f" autocomplete="off" checked><span>Женщина</span></label>
            <label><input type="radio" name="calc-sex" value="m" autocomplete="off"><span>Мужчина</span></label>
          </fieldset>
          <button type="button" class="calc-clear" aria-label="Очистить данные калькулятора">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor"
              stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M4 4v6h6M4 10a8.2 8.2 0 1 1 1.4 7"/>
            </svg>
            <span>Очистить</span>
          </button>
        </div>
        <div class="calc-fields">${fields.map(fieldTemplate).join('')}</div>
        <label class="calc-week" for="calc-activity">Активность за неделю</label>
        <div class="calc-choice">
          <select id="calc-activity" autocomplete="off">
            ${activities.map(([value, name], i) => `<option value="${value}" ${i === 1 ? 'selected' : ''}>${name}</option>`).join('')}
          </select>
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor"
            stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
            <path d="M4 7 10 13 16 7"/>
          </svg>
        </div>
        <p class="calc-local">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor"
            stroke-width="1.6" stroke-linecap="round" aria-hidden="true">
            <rect x="4.5" y="10" width="15" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v1"/>
          </svg>
          Данные остаются в этой вкладке
        </p>
      </div>
      <div class="calc-result">
        <output class="calc-output" for="calc-age calc-height calc-weight calc-activity" aria-live="polite" aria-atomic="true">
          ${dialTemplate()}
          <span class="calc-caption"></span>
          <span class="calc-figure"><span class="calc-value"></span><span class="calc-unit">ккал в день</span></span>
        </output>
        <div class="calc-composition">
          <div class="calc-track" aria-hidden="true"><div class="calc-base"></div></div>
          <div class="calc-legend">
            <span>В покое <b class="calc-rest"></b><small class="calc-rest-pct"></small></span>
            <span>Дополнительно <b class="calc-extra"></b><small class="calc-extra-pct"></small></span>
          </div>
        </div>
        <div class="calc-actions">
        <details class="calc-method">
          <summary>Как это считается?</summary>
          <p>По формуле Миффлина — Сан Жеора мы оцениваем расход в покое с учётом пола, возраста, роста и веса. Затем умножаем его на коэффициент активности<span class="calc-factor"></span> и округляем результат.</p>
          <p>Оценка для взрослых от 19 до 78 лет. Фактический расход может отличаться. Во время беременности и грудного вскармливания расчёт не подходит.</p>
        </details>
        <a class="calc-discuss" href="#contacts">Обсудить с Жанной
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h16M14 6l6 6-6 6"/></svg>
        </a>
        </div>
      </div>
    </div>`;

  const find = selector => root.querySelector(selector);
  const controls = fields.map(field => ({ field, input: find('#calc-' + field.key) }));
  const activity = find('#calc-activity');
  const figure = find('.calc-value');
  const result = find('.calc-result');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const dial = bindDial(root, reduced);
  let animation;
  let example = true;
  const release = () => { animation?.cancel(); dial.destroy(); };
  instances.set(root, release);

  function validate({ input, field }) {
    const invalid = readNumber(field, input.value) === null;
    input.setAttribute('aria-invalid', String(invalid));
    const range = `${field.min}–${field.max}`;
    find('#' + input.id + '-note').textContent = invalid ? 'Укажите ' + range : range;
  }

  function refresh() {
    const values = Object.fromEntries(controls.map(({ input, field }) => [field.key, input.value]));
    const energy = estimateEnergy({
      ...values, sex: find('input[name="calc-sex"]:checked')?.value, activity: activity.value
    });
    result.classList.toggle('calc-incomplete', !energy);
    const caption = !energy ? 'Укажите возраст, рост и вес'
      : example ? 'Пример суточного расхода энергии' : 'Примерный расход энергии';
    const value = energy ? number.format(energy.total) : '—';
    if (find('.calc-caption').textContent !== caption) find('.calc-caption').textContent = caption;
    if (figure.textContent !== value) {
      animation?.cancel();
      if (figure.textContent && !reduced.matches && energy && figure.animate) {
        animation = figure.animate(
          [{ opacity: 0.6, transform: 'translateY(0.06em)' }, { opacity: 1, transform: 'translateY(0)' }],
          { duration: 230, easing: 'cubic-bezier(.16,1,.3,1)' }
        );
      }
      figure.textContent = value;
    }
    find('.calc-rest').textContent = energy ? number.format(energy.resting) + ' ккал' : '—';
    find('.calc-extra').textContent = energy ? number.format(energy.total - energy.resting) + ' ккал' : '—';
    const share = energy ? energy.resting / energy.total : 0;
    const percentage = Math.round(100 * share);
    find('.calc-rest-pct').textContent = energy ? percentage + ' %' : '';
    find('.calc-extra-pct').textContent = energy ? (100 - percentage) + ' %' : '';
    find('.calc-base').style.transform = 'scaleX(' + share + ')';
    find('.calc-factor').textContent = energy ? ' ' + number.format(energy.factor) : '';
    dial.set(energy);
  }

  for (const [index, control] of controls.entries()) {
    const { input } = control;
    input.addEventListener('blur', () => validate(control));
    input.addEventListener('keydown', event => {
      if (event.key !== 'Enter' || event.isComposing) return;
      event.preventDefault();
      validate(control);
      if (input.getAttribute('aria-invalid') === 'true') return;
      const next = controls[index + 1]?.input;
      if (next) {
        next.focus();
        next.select();
      } else {
        input.blur();
      }
    });
    input.addEventListener('input', () => {
      if (input.hasAttribute('aria-invalid')) validate(control);
      example = false;
      refresh();
    });
  }
  for (const input of root.querySelectorAll('input[type="radio"], select')) {
    input.addEventListener('change', () => { example = false; refresh(); });
  }
  find('.calc-clear').addEventListener('click', () => {
    for (const { input, field } of controls) {
      input.value = '';
      input.removeAttribute('aria-invalid');
      find('#' + input.id + '-note').textContent = `${field.min}–${field.max}`;
    }
    find('input[value="f"]').checked = true;
    activity.selectedIndex = 1;
    example = false;
    refresh();
    controls[0].input.focus();
  });
  refresh();
  return release;
}
