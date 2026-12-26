(() => {
  'use strict';
  const root = document.querySelector('[data-lab-car]');
  if (!root) return;
  const script = new URL(document.currentScript.src);
  const local = file => new URL('../lab/' + file + script.search, script).href;
  const parts = {
    hood: 'Капот', engine: 'Двигатель', door_left: 'Левая дверь', door_right: 'Правая дверь',
    trunk: 'Крышка багажника', interior: 'Салон', body: 'Каркас кузова', glass: 'Остекление',
    bumper_front: 'Передний бампер', bumper_rear: 'Задний бампер', exhaust: 'Выхлопная система',
    headlight_left: 'Левая фара', headlight_right: 'Правая фара',
    taillight_left: 'Левый фонарь', taillight_right: 'Правый фонарь',
    fender_left: 'Левое крыло', fender_right: 'Правое крыло',
    wheel_fl: 'Переднее левое колесо', wheel_fr: 'Переднее правое колесо',
    wheel_rl: 'Заднее левое колесо', wheel_rr: 'Заднее правое колесо'
  };
  const phases = [[0, 'В сборе'], [32, 'Открыть'], [66, 'Панели'], [100, 'Все узлы']];
  const colors = [['Медь', '#ca6723'], ['Бирюза', '#168275'], ['Серебро', '#adb6c5'], ['Рубин', '#ad1633']];
  const images = phases.map(([n]) => local('stage-' + n + '.webp'));
  const icon = path => '<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + path + '"/></svg>';
  const stack = icon('M12 2 2 7l10 5 10-5zM2 12l10 5 10-5M2 17l10 5 10-5');
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', 'Интерактивная модель BMW 1M');
  root.innerHTML =
    '<div class="bp-car-scene">' +
      '<div class="bp-car-visual"><img src="' + images[0] + '" alt="BMW 1M в сборе" decoding="async">' +
        '<canvas tabindex="0" aria-label="Вращайте машину перетаскиванием или стрелками. Нажмите на деталь, чтобы снять её."></canvas></div>' +
      '<div class="bp-car-top"><div class="bp-car-name">BMW 1M <small>21 деталь</small></div>' +
        '<div class="bp-car-finishes" role="group" aria-label="Цвет кузова">' +
          colors.map(([label, color], i) => '<button type="button" aria-label="' + label + '" aria-pressed="' + (i === 0) + '" title="' + label + '" data-finish="' + i + '" style="--finish:' + color + '"></button>').join('') +
        '</div><button type="button" class="bp-car-round" data-car-reset title="Исходный вид" aria-label="Вернуть исходный вид">' +
          icon('M3 4v6h6M3.3 10A9 9 0 1 1 6 19') + '</button>' +
      '</div>' +
      '<button type="button" class="bp-car-round" data-turn="-1" aria-label="Повернуть влево">' + icon('m14 5-7 7 7 7') + '</button>' +
      '<button type="button" class="bp-car-round" data-turn="1" aria-label="Повернуть вправо">' + icon('m10 5 7 7-7 7') + '</button>' +
      '<div class="bp-car-instruction" role="status">Загружаем 3D-модель…</div>' +
    '</div>' +
    '<div class="bp-car-bar">' +
      '<button class="bp-car-action" type="button">' + stack + '<span>Разобрать</span></button>' +
      '<div class="bp-car-track">' +
        '<input type="range" min="0" max="100" step="1" value="0" aria-label="Степень разборки автомобиля">' +
        '<div class="bp-car-stops">' + phases.map(([n, label]) => '<button type="button" data-car-step="' + n + '" aria-pressed="' + (n === 0) + '">' + label + '</button>').join('') + '</div>' +
      '</div>' +
      '<select aria-label="Снять деталь"><option value="">По деталям</option>' +
        Object.entries(parts).map(([id, label]) => '<option value="' + id + '">' + label + '</option>').join('') +
      '</select>' +
    '</div>';
  const q = sel => root.querySelector(sel);
  const canvas = q('canvas'), image = q('img'), slider = q('input'), select = q('select');
  const message = q('.bp-car-instruction'), action = q('.bp-car-action');
  const options = Array.from(root.querySelectorAll('[data-car-step]'));
  const swatches = Array.from(root.querySelectorAll('[data-finish]'));
  let car, index = 0, progress = 0, mode = 'loading', selection = '', playing = false, go = 1;
  let previousHint = '', nextPaint = 0;
  const phrase = (text) => {
    if (previousHint === text) return;
    previousHint = text;
    message.textContent = text;
  };

  function update(amount, moving = false, part = '') {
    progress = amount;
    playing = moving;
    selection = part;
    const value = Math.round(progress * 100);
    const step = part ? -1 : value < 16 ? 0 : value < 49 ? 1 : value < 83 ? 2 : 3;
    if (index !== step) {
      options[index]?.setAttribute('aria-pressed', 'false');
      options[step]?.setAttribute('aria-pressed', 'true');
      index = step;
    }
    if (mode === 'ready') {
      image.hidden = true;
      phrase(part ? 'Отдельно · ' + parts[part] : 'Вращайте машину и нажимайте на детали');
    } else {
      image.src = images[step];
      image.alt = 'BMW 1M · ' + phases[step][1];
    }
    if (select.value !== part) select.value = part;
    slider.value = value;
    slider.style.setProperty('--pos', value + '%');
    const label = moving ? 'Пауза' : go === null ? 'Продолжить' : selection ? 'Вернуть' : value ? 'Собрать' : 'Разобрать';
    if (label !== action.lastElementChild.textContent) {
      action.innerHTML = (moving ? icon('M8 5v14m8-14v14') : go === null ? icon('M7 4v16l13-8Z') : stack) + '<span>' + label + '</span>';
    }
  }

  function display(next, animate = false) {
    go = next;
    if (!car) return update(next);
    car.set(next, animate);
  }
  function paint(i) {
    nextPaint = i;
    swatches.forEach((b, j) => b.setAttribute('aria-pressed', String(i === j)));
    car?.paint(colors[i][1]);
  }
  function turn(sign) { car?.rotate(sign * Math.PI / 5); }
  function fallback() {
    mode = root.dataset.carMode = 'fallback';
    car = null;
    canvas.hidden = true;
    image.hidden = false;
    paint(0);
    phrase('3D недоступно · Посмотрите четыре этапа разборки');
    update(phases[Math.max(index, 0)][0] / 100);
  }
  const controls = Array.from(root.querySelectorAll('[data-turn], [data-finish], [data-car-reset], select'));
  controls.forEach(button => { button.disabled = true; });
  root.dataset.carMode = mode;
  select.addEventListener('change', () => {
    go = 0;
    car?.pick(select.value);
  });
  let resume = 0;
  action.addEventListener('click', () => {
    if (playing) {
      resume = go;
      car.set(progress);
      go = null;
      return;
    }
    display(go === null ? resume : progress > 0 || selection ? 0 : 1, true);
  });
  slider.addEventListener('input', () => display(Number(slider.value) / 100));
  options.forEach(button => button.addEventListener('click', () => display(Number(button.dataset.carStep) / 100, true)));
  swatches.forEach((button, i) => button.addEventListener('click', () => paint(i)));
  root.querySelectorAll('[data-turn]').forEach(button => button.addEventListener('click', () => turn(Number(button.dataset.turn))));
  q('[data-car-reset]').addEventListener('click', () => {
    go = 0;
    paint(0);
    car?.reset();
  });
  canvas.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      turn(e.key === 'ArrowRight' ? 1 : -1);
    }
  });

  async function init() {
    try {
      const { createCar } = await import(local('view.js'));
      car = await createCar(canvas, {
        color: colors[nextPaint][1],
        fallback,
        change: (k, moving, name) => {
          if (!car) return;
          if (name) go = 0;
          if (mode !== 'ready') {
            mode = root.dataset.carMode = 'ready';
            controls.forEach(button => { button.disabled = false; });
          }
          update(k, moving, name);
        }
      });
      car.set(progress);
    } catch { fallback(); }
  }
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      init();
    });
    observer.observe(root);
  } else init();
})();
