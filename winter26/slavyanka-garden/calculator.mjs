const currency = new Intl.NumberFormat('ru-RU', {
  style: 'currency', currency: 'RUB', maximumFractionDigits: 0,
});
const decimal = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });

function node(tag, className, value) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (value !== undefined) element.textContent = value;
  return element;
}

function choice(label) {
  const button = node('button', 'mc-choice', label);
  button.type = 'button';
  return button;
}

function safeUrl(value, telegramOnly = false) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password) return null;
    if (telegramOnly && !['t.me', 'telegram.me'].includes(url.hostname)) return null;
    if (telegramOnly) { url.search = ''; url.hash = ''; }
    return url.href;
  } catch { /* Missing contact stays unpublished. */ }
  return null;
}

function getRates(value) {
  if (!Array.isArray(value)) return [];
  return value.flatMap(item => {
    if (!item || typeof item.name !== 'string' || !item.name.trim() || item.rate === '' || item.rate == null) return [];
    const rate = Number(item.rate);
    const minimum = Number(item.minimum ?? 0);
    if (!Number.isFinite(rate) || rate <= 0 || !Number.isFinite(minimum) || minimum < 0) return [];
    return [{ name: item.name, rate, minimum, startingAt: item.startingAt === true, source: safeUrl(item.source), description: String(item.description ?? '') }];
  });
}

function makeAreaDiagram() {
  const figure = node('figure', 'mc-diagram');
  const grid = node('div', 'mc-grid');
  grid.setAttribute('aria-hidden', 'true');
  const square = node('span', 'mc-square');
  grid.append(square);
  const caption = node('figcaption', 'mc-diagram-caption');
  const area = node('strong', 'mc-diagram-area');
  const dimension = node('span');
  const scale = node('span', 'mc-diagram-scale');
  caption.append(area, dimension, scale);
  figure.append(grid, caption);
  function update(squareMetres) {
    figure.hidden = !(squareMetres > 0);
    if (figure.hidden) return;
    // Five grid cells span the drawing. Keep their real-world size readable as the scale changes.
    const side = Math.sqrt(squareMetres);
    const order = 10 ** Math.floor(Math.log10(side / 5));
    const cell = [1, 2, 5, 10].map(n => n * order).find(size => size * 5 >= side) ?? 10 * order;
    square.style.setProperty('--extent', String(Math.min(1, side / (5 * cell))));
    area.textContent = `${decimal.format(squareMetres)} м²`;
    dimension.textContent = `Сторона квадрата такой площади ≈ ${decimal.format(side)} м`;
    scale.textContent = `Сторона клетки · ${decimal.format(cell)} м`;
  }
  return { element: figure, update };
}

function animateUpdate(element) {
  if (!element.animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (element.getAnimations().length) return;
  element.animate([
    { opacity: 0.6, transform: 'translateY(.32rem)' },
    { opacity: 1, transform: 'translateY(0)' },
  ], { duration: 230, easing: 'cubic-bezier(.2,.8,.2,1)' });
}

export function mountCalculator(root, data = {}) {
  if (!root) return;
  const rates = getRates(data.rates);
  const copy = data.copy || {};
  const period = copy.calculatorPeriod?.trim() || 'июль 2023';
  const panel = node('div', 'marina-calculator');
  const wrap = node('div', 'wrap mc-wrap');
  const heading = node('div', 'mc-heading');
  heading.append(node('h2', 'mc-title', copy.calculatorTitle || 'Сколько стоит проект?'),
    node('p', 'mc-intro', copy.calculatorIntro || 'Посмотрите архивный расчёт для сада или подготовьте свой вопрос Марине.'));

  const layout = node('div', 'mc-layout');
  const controls = node('div', 'mc-controls');
  const modes = node('div', 'mc-modes');
  modes.setAttribute('role', 'group');
  modes.setAttribute('aria-label', 'Тип запроса');
  const gardenButton = choice('Проект сада');
  const otherButton = choice('Другая задача');
  if (rates.length) modes.append(gardenButton, otherButton);
  const garden = node('div', 'mc-garden');
  const areaLabel = node('label', 'mc-area');
  const areaTitle = node('span', 'mc-label', 'Площадь участка');
  const areaBox = node('span', 'mc-area-box');
  const areaInput = node('input', 'mc-number');
  areaInput.type = 'number';
  areaInput.inputMode = 'decimal';
  areaInput.min = '0.01';
  areaInput.max = '100000';
  areaInput.step = '0.01';
  areaInput.value = '10';
  areaInput.required = true;
  areaBox.append(areaInput, node('span', 'mc-unit', 'сот.'));
  areaLabel.append(areaTitle, areaBox);
  const scaleLabel = node('label', 'mc-scale');
  scaleLabel.append(node('span', 'mc-sr', 'Быстрый выбор площади в сотках'));
  const range = node('input', 'mc-range');
  range.type = 'range';
  range.min = '0.01';
  range.max = '60';
  range.step = '0.01';
  range.value = '10';
  const scaleMarks = node('span', 'mc-scale-marks');
  const lastMark = node('span', '', '60 сот.');
  scaleMarks.append(node('span', '', '0,01 сот.'), lastMark);
  scaleLabel.append(range, scaleMarks);
  const packages = node('fieldset', 'mc-packages');
  packages.append(node('legend', 'mc-label', 'Состав проекта'));
  const packagesList = node('div', 'mc-package-list');
  const packageButtons = rates.map(item => choice(item.name));
  packagesList.append(...packageButtons);
  const packageDetail = node('p', 'mc-detail');
  packages.append(packagesList, packageDetail);
  garden.append(areaLabel, scaleLabel, packages);

  const other = node('div', 'mc-other');
  const categories = ['Частный дом', 'Интерьер', 'Иная задача'];
  const categorySet = node('fieldset', 'mc-packages');
  const categoryList = node('div', 'mc-package-list');
  const categoryButtons = categories.map(choice);
  categoryList.append(...categoryButtons);
  categorySet.append(node('legend', 'mc-label', 'Направление'), categoryList);
  const floorLabel = node('label', 'mc-area');
  const floorBox = node('span', 'mc-area-box');
  const floor = node('input', 'mc-number');
  floor.type = 'number';
  floor.inputMode = 'decimal';
  floor.min = '0.01';
  floor.max = '10000000';
  floor.step = '0.01';
  floor.placeholder = '—';
  floorBox.append(floor, node('span', 'mc-unit', 'м²'));
  floorLabel.append(node('span', 'mc-label', 'Площадь, если известна'), floorBox);
  const taskLabel = node('label', 'mc-other-label');
  taskLabel.append(node('span', 'mc-label', 'Что хотите обсудить?'));
  const task = node('textarea', 'mc-task');
  task.rows = 4;
  task.maxLength = 1000;
  task.placeholder = 'Опишите задачу, желаемый результат и сроки';
  taskLabel.append(task);
  other.append(categorySet, floorLabel, taskLabel);
  controls.append(modes, garden, other);

  const result = node('div', 'mc-result');
  const live = node('div', 'mc-result-live');
  live.setAttribute('aria-live', 'polite');
  live.setAttribute('aria-atomic', 'true');
  const time = node('p', 'mc-date');
  const amount = node('p', 'mc-amount');
  const equation = node('p', 'mc-equation');
  live.append(time, amount, equation);
  const diagram = makeAreaDiagram();
  const note = node('p', 'mc-note');
  const source = node('a', 'mc-source', 'Посмотреть тариф в архиве');
  source.target = '_blank';
  source.rel = 'noopener noreferrer';
  const actions = node('div', 'mc-actions');
  const copyButton = node('button', 'mc-copy', 'Скопировать запрос');
  copyButton.type = 'button';
  const link = node('a', 'mc-telegram', 'Открыть Telegram');
  const address = safeUrl(data.contact?.telegram, true);
  if (address) {
    link.href = address;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
  }
  actions.append(copyButton);
  if (address) actions.append(link);
  const feedback = node('p', 'mc-feedback');
  feedback.setAttribute('role', 'status');
  const manual = node('textarea', 'mc-manual');
  manual.readOnly = true;
  manual.rows = 4;
  manual.hidden = true;
  manual.setAttribute('aria-label', 'Готовый текст запроса для копирования');
  result.append(live, diagram.element, note, source, actions, feedback, manual);
  layout.append(controls, result);
  wrap.append(heading, layout);
  panel.append(wrap);
  root.replaceChildren(panel);

  let gardenMode = Boolean(rates.length);
  let selected = 0;
  let category = 0;
  let draft = '';
  let revision = 0;
  let activeMode = gardenMode;
  function display() {
    const oldAmount = amount.textContent;
    const oldDetail = packageDetail.textContent;
    revision++;
    feedback.textContent = '';
    manual.hidden = true;
    garden.hidden = !gardenMode;
    other.hidden = gardenMode;
    gardenButton.setAttribute('aria-pressed', String(gardenMode));
    otherButton.setAttribute('aria-pressed', String(!gardenMode));
    amount.classList.toggle('mc-word', !gardenMode);
    source.hidden = true;
    if (!gardenMode) {
      time.textContent = 'Индивидуальный запрос';
      amount.textContent = 'По задаче';
      categoryButtons.forEach((button, index) => button.setAttribute('aria-pressed', String(index === category)));
      const direction = categories[category];
      const valid = floor.validity.valid;
      floor.setAttribute('aria-invalid', String(!valid));
      const footage = Number.isFinite(floor.valueAsNumber) && valid ? `${decimal.format(floor.valueAsNumber)} м²` : '';
      diagram.update(valid ? floor.valueAsNumber : 0);
      equation.textContent = valid ? [direction, footage].filter(Boolean).join(' · ') : 'Введите площадь от 0,01 до 10 000 000 м² или оставьте поле пустым.';
      note.textContent = 'Добавьте детали, скопируйте запрос и отправьте его удобным способом.';
      const description = task.value.trim();
      draft = valid && (description || footage) ? [
        'Марина, добрый день! Хочу обсудить проект.', `Направление: ${direction}.`,
        footage && `Площадь: ${footage}.`, description, 'Подскажите, пожалуйста, какой состав работ подойдёт и как рассчитать стоимость?',
      ].filter(Boolean).join('\n') : '';
    } else {
      const item = rates[selected];
      const area = areaInput.valueAsNumber;
      const valid = areaInput.validity.valid && Number.isFinite(area);
      diagram.update(valid ? area * 100 : 0);
      areaInput.setAttribute('aria-invalid', String(!valid));
      packageButtons.forEach((button, index) => button.setAttribute('aria-pressed', String(index === selected)));
      packageDetail.textContent = item.description;
      time.textContent = `Архивный ориентир · ${period}`;
      note.textContent = 'Расчёт по опубликованным ранее тарифам. Действующие условия и стоимость уточните у Марины.';
      if (item.source) {
        source.href = item.source;
        source.hidden = false;
      }
      if (valid) {
        const total = Math.max(area * item.rate, item.minimum);
        const from = item.startingAt ? 'от ' : '';
        amount.textContent = `${from}${currency.format(total)}`;
        const calculation = `${decimal.format(area)} сот. × ${currency.format(item.rate)}`;
        equation.textContent = item.minimum ? `${calculation} · минимум ${currency.format(item.minimum)}` : calculation;
        draft = `Марина, добрый день! Хочу обсудить проект сада площадью ${decimal.format(area)} сот. Интересует пакет ${item.name}.\n\nВ калькуляторе по архивному тарифу (${period}) получилось ${amount.textContent}. Какой состав работ и стоимость актуальны сейчас?`;
        if (area > Number(range.max)) range.max = String(Math.ceil(area));
        range.value = String(area);
        lastMark.textContent = `${decimal.format(Number(range.max))} сот.`;
      } else {
        amount.textContent = '—';
        equation.textContent = 'Введите площадь от 0,01 до 100 000 соток с точностью до сотой.';
        draft = '';
      }
    }
    copyButton.disabled = !draft;
    if (!gardenMode && !draft) note.textContent = address ? 'Укажите площадь или опишите задачу, чтобы скопировать запрос. Можно также сразу написать Марине в Telegram.' : 'Укажите площадь или опишите задачу, чтобы подготовить текст запроса.';
    if (revision > 1) {
      if (activeMode !== gardenMode) animateUpdate(gardenMode ? garden : other);
      if (oldAmount !== amount.textContent) animateUpdate(amount);
      if (oldDetail !== packageDetail.textContent && gardenMode) animateUpdate(packageDetail);
    }
    activeMode = gardenMode;
  }

  gardenButton.addEventListener('click', () => { gardenMode = true; display(); });
  otherButton.addEventListener('click', () => { gardenMode = false; display(); });
  packageButtons.forEach((button, index) => button.addEventListener('click', () => { selected = index; display(); }));
  categoryButtons.forEach((button, index) => button.addEventListener('click', () => { category = index; display(); }));
  range.addEventListener('input', () => { areaInput.value = range.value; display(); });
  areaInput.addEventListener('input', display);
  task.addEventListener('input', display);
  floor.addEventListener('input', display);
  copyButton.addEventListener('click', async () => {
    if (!draft) return;
    const copiedRevision = revision;
    try {
      await navigator.clipboard.writeText(draft);
      if (revision === copiedRevision) feedback.textContent = 'Запрос скопирован. Его можно вставить в сообщение Марине.';
    } catch {
      if (revision !== copiedRevision) return;
      manual.hidden = false;
      manual.value = draft;
      manual.focus();
      manual.select();
      feedback.textContent = 'Текст выделен. Выберите «Копировать» в меню устройства.';
    }
  });
  display();
}
