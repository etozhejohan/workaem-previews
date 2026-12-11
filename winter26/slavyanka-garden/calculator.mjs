import { telegramProfile } from './contact.mjs';
import {telegramDraft} from './inquiry.mjs?v=atelier8';
import { printEstimate } from './calculator-print.mjs';
import { animateEstimateTransfer, cancelEstimateTransfer } from './estimate-transition.mjs?v=atelier7';
import { isVideoFrame, projectImages } from './project-media.mjs?v=atelier5';
import { projectHash } from './project-link.mjs?v=atelier7';

const currency = new Intl.NumberFormat('ru-RU', {
  style: 'currency', currency: 'RUB', minimumFractionDigits: 0, maximumFractionDigits: 2,
});
const decimal = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
const mounted = new WeakMap();
const directions = ['architecture', 'interior', 'landscape'];

export function selectEstimateDirection(direction) {
  if (!directions.includes(direction)) return false;
  const event = new CustomEvent('studio:direction', { cancelable: true, detail: { direction } });
  return !document.dispatchEvent(event);
}

function studioPage(page, hash, state) {
  document.dispatchEvent(new CustomEvent('studio:page', {detail: {page, hash, state, scroll: false}}));
}

function studioProjectHref(project, query) {
  const target = new URL('./projects.html', document.baseURI);
  if (query.get('demo') === '1') target.searchParams.set('demo', '1');
  if (query.get('edition') === 'start') target.searchParams.set('edition', 'start');
  if (!query.has('draft-preview')) target.hash = project?.returnHref || '#projects';
  return target.href;
}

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

function safeUrl(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password) return null;
    return url.href;
  } catch { /* Missing contact stays unpublished. */ }
  return null;
}

function referenceImageUrl(value) {
  const raw = value instanceof HTMLImageElement ? value.currentSrc || value.src : value;
  if (typeof raw !== 'string' || !raw.trim()) return '';
  try {
    const url = new URL(raw, document.baseURI);
    if (url.username || url.password) return '';
    if (url.protocol === 'https:' || (url.origin === location.origin && ['http:', 'blob:'].includes(url.protocol))) return url.href;
    if (/^data:image\/(?:png|jpeg|webp|avif);base64,[a-z\d+/=]+$/i.test(raw)) return raw;
  } catch { /* An incomplete reference can still show its project title. */ }
  return '';
}

function projectReferenceFrom(detail, projects) {
  const title = detail.projectTitle.trim();
  const list = (Array.isArray(projects) ? projects : []).filter(item => item && typeof item === 'object');
  const index = Number.isInteger(detail.index) && list[detail.index]?.title === title ? detail.index : list.findIndex(item => item.title === title);
  const project = list[index];
  const frameIndex = Number.isInteger(detail.frameIndex) && detail.frameIndex >= 0 ? detail.frameIndex : 0;
  const frame = project?.frames?.[frameIndex];
  const fallbackImage = frame?.src && !isVideoFrame(frame) ? frame.src : projectImages(project)[0]?.src;
  const candidate = referenceImageUrl(detail.image ?? fallbackImage);
  const clip = isVideoFrame({src:candidate}) || project?.frames?.some(item => isVideoFrame(item) && referenceImageUrl(item.src) === candidate);
  const image = clip ? '' : candidate;
  let href = '#project-detail';
  if (typeof detail.returnHref === 'string') {
    try {
      const {hash} = new URL(detail.returnHref, document.baseURI);
      if (/^#(?:project\/[^?#\s]+|project-detail|projects)$/.test(hash)) href = hash;
    } catch { /* Older project cards have only a section anchor. */ }
  }
  return {projectTitle:title, category:detail.category ?? project?.category, source:safeUrl(detail.source || project?.source), index, frameIndex, image, returnHref:href};
}

function restoreReference(projects, state) {
  if (!Array.isArray(projects) || typeof state.returnHref !== 'string' || !state.returnHref.startsWith('#project/')) return null;
  const catalog = projects.filter(item => item && typeof item === 'object');
  const matches = index => projectHash(catalog, index) === state.returnHref;
  const index = matches(state.projectIndex) ? state.projectIndex : catalog.findIndex((_, position) => matches(position));
  const project = catalog[index];
  if (!project?.title) return null;
  const frameIndex = project.frames?.[state.frameIndex] ? state.frameIndex : 0;
  return projectReferenceFrom({projectTitle:project.title, index, frameIndex, returnHref:state.returnHref}, catalog);
}

function getRates(value) {
  if (!Array.isArray(value)) return [];
  return value.flatMap(item => {
    if (!item || typeof item.name !== 'string' || !item.name.trim() || item.rate === '' || item.rate == null) return [];
    const rate = Number(item.rate);
    const minimum = Number(item.minimum ?? 0);
    if (!Number.isFinite(rate) || rate <= 0 || !Number.isFinite(minimum) || minimum < 0) return [];
    return [{ id: String(item.id ?? '').trim(), name: item.name.trim(), rate, minimum, startingAt: item.startingAt === true, source: safeUrl(item.source), description: String(item.description ?? '') }];
  });
}

function rateKey(rate) {
  // Older packages have no ID. Keep their key independent of price, description and list order.
  const identity = rate.id || rate.name.normalize('NFC').toLowerCase();
  let hash = 2166136261;
  for (const point of identity) hash = Math.imul(hash ^ point.codePointAt(0), 16777619);
  return (hash >>> 0).toString(36);
}

function initialArea(value) {
  const text = String(value ?? '').trim().replace(',', '.');
  const number = Number(text);
  return /^\d+(\.\d{1,2})?$/.test(text) && number >= .01 && number <= 100000 ? String(number) : '10';
}

function estimate(item, area) {
  const subtotal = Math.round(area * item.rate * 100) / 100;
  const total = Math.max(subtotal, item.minimum);
  const minimumApplies = item.minimum > subtotal;
  return {
    total, minimumApplies,
    displayTotal: `${item.startingAt ? 'от ' : ''}${currency.format(total)}`,
    calculation: `${decimal.format(area)} сот. × ${currency.format(item.rate)} = ${currency.format(subtotal)}`,
  };
}

function makeComparison(rates, id, choose) {
  const section = node('section', 'mc-comparison');
  section.id = `${id}-comparison`;
  section.tabIndex = -1;
  const title = node('h3', 'mc-comparison-title', 'Сравнение пакетов');
  title.id = `${id}-comparison-title`;
  section.setAttribute('aria-labelledby', title.id);
  const status = node('p', 'mc-comparison-status');
  const axis = node('div', 'mc-comparison-axis');
  const maximumLabel = node('span');
  axis.append(node('span', '', '0 ₽'), maximumLabel);
  const list = node('ul', 'mc-comparison-list');
  const items = rates.map((item, index) => {
    const row = node('li', 'mc-comparison-item');
    const button = node('button', 'mc-offer');
    button.type = 'button';
    button.setAttribute('aria-label', item.name);
    button.dataset.mcControl = `package-${item.id || item.name}`;
    const label = node('span', 'mc-offer-label', item.name);
    const total = node('strong', 'mc-offer-total');
    const track = node('span', 'mc-track');
    track.setAttribute('aria-hidden', 'true');
    const bar = node('span', 'mc-bar');
    track.append(bar);
    button.append(label, total, track);
    const details = node('div', 'mc-offer-details');
    const formula = node('span', 'mc-offer-formula');
    const threshold = node('span', 'mc-threshold');
    details.append(formula, threshold);
    if (item.source) {
      const link = node('a', 'mc-offer-source', 'Источник тарифа');
      link.href = item.source;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.setAttribute('aria-label', `Источник тарифа ${item.name}`);
      details.append(link);
    }
    details.id = `${id}-rate-details-${index}`;
    total.id = `${id}-rate-total-${index}`;
    button.setAttribute('aria-describedby', `${total.id} ${details.id}`);
    button.addEventListener('click', () => choose(index));
    row.append(button, details);
    list.append(row);
    return { row, button, total, bar, formula, threshold };
  });
  section.append(title, status, axis, list);
  function update(area, selected, statusText) {
    const valid = Number.isFinite(area) && area > 0;
    const estimates = valid ? rates.map(item => estimate(item, area)) : [];
    const maximum = estimates.reduce((max, quote) => Math.max(max, quote.total), 0);
    const magnitude = maximum ? 10 ** Math.floor(Math.log10(maximum)) : 1;
    const bound = [1, 2, 2.5, 5, 10].map(unit => unit * magnitude).find(value => value >= maximum) ?? maximum;
    axis.hidden = !maximum;
    maximumLabel.textContent = currency.format(bound);
    status.textContent = valid ? `${statusText} · ${decimal.format(area)} сот.` : 'Укажите площадь для сравнения стоимости.';
    items.forEach((parts, index) => {
      const rate = rates[index];
      const quote = estimates[index];
      const cutoff = Math.floor((rate.minimum / rate.rate + 1e-10) * 100) / 100;
      parts.button.setAttribute('aria-pressed', String(index === selected));
      parts.row.classList.toggle('mc-selected', index === selected);
      parts.total.textContent = quote?.displayTotal ?? '—';
      parts.bar.style.setProperty('--share', String(maximum ? quote.total / bound : 0));
      parts.formula.textContent = quote?.calculation ?? `${currency.format(rate.rate)} за сотку`;
      parts.threshold.hidden = !rate.minimum;
      if (rate.minimum) {
        parts.threshold.textContent = `${quote?.minimumApplies ? 'Действует минимум' : 'Минимум'} ${currency.format(rate.minimum)}${cutoff >= .01 ? ` до ${decimal.format(cutoff)} сот.` : ''}`;
      }
    });
  }
  return { section, items, update };
}

function makeAreaDiagram(motion) {
  const figure = node('figure', 'mc-diagram');
  const grid = node('div', 'mc-grid');
  grid.setAttribute('aria-hidden', 'true');
  const square = node('span', 'mc-square');
  const dimensionLine = node('span', 'mc-measure-line');
  const marker = node('span', 'mc-measure-marker');
  const sizeLabel = node('span', 'mc-measure-value');
  const scan = node('span', 'mc-scan');
  const mask = node('span', 'mc-scan-window');
  mask.append(scan);
  square.append(mask);
  marker.append(sizeLabel);
  dimensionLine.append(marker);
  grid.append(node('span', 'mc-projection-x'), node('span', 'mc-projection-y'), square, dimensionLine);
  const caption = node('figcaption', 'mc-diagram-caption');
  const area = node('strong', 'mc-diagram-area');
  const dimension = node('span');
  const scale = node('span', 'mc-diagram-scale');
  caption.append(node('span', 'mc-diagram-label', 'Условный квадрат'), area, dimension, scale);
  figure.append(grid, caption);
  let lastArea = 0;
  let lastCell = 0;
  function update(squareMetres) {
    figure.hidden = !(squareMetres > 0);
    if (figure.hidden) { lastArea = 0; return; }
    if (squareMetres === lastArea) return;
    // Five grid cells span the drawing. Keep their real-world size readable as the scale changes.
    const side = Math.sqrt(squareMetres);
    const order = 10 ** Math.floor(Math.log10(side / 5));
    const cell = [1, 2, 5, 10].map(n => n * order).find(size => size * 5 >= side) ?? 10 * order;
    const ratio = Math.min(1, side / (5 * cell));
    grid.style.setProperty('--ratio', String(ratio));
    grid.style.setProperty('--extent', `${ratio * 100}%`);
    area.textContent = `${decimal.format(squareMetres)} м²`;
    sizeLabel.textContent = `${decimal.format(side)} м`;
    dimension.textContent = `При такой площади сторона квадрата ≈ ${decimal.format(side)} м. Контур объекта может отличаться.`;
    scale.textContent = `Сторона клетки · ${decimal.format(cell)} м`;
    if (lastArea) {
      motion.play(scan, [
        {transform:'translateX(-104%)', opacity:.4},
        {opacity:1, offset:.32},
        {transform:'translateX(104%)', opacity:0},
      ], 550);
      if (cell !== lastCell) motion.reveal(scale);
    }
    lastArea = squareMetres;
    lastCell = cell;
  }
  return { element: figure, update };
}

function calculatorMotion(signal) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const running = new Map();
  function stop() {
    for (const animation of running.values()) animation.cancel();
    running.clear();
  }
  reduced.addEventListener('change', stop, {signal});
  signal.addEventListener('abort', stop, {once:true});
  function play(element, frames, duration) {
    // A drag can deliver an input every frame. Update the real value immediately
    // and let a single gesture finish rather than restarting its first frame.
    if (reduced.matches || document.hidden || !element.animate || running.has(element)) return;
    const animation = element.animate(frames, {duration, easing:'cubic-bezier(.2,.74,.24,1)'});
    running.set(element, animation);
    animation.onfinish = animation.oncancel = () => {
      if (running.get(element) === animation) running.delete(element);
    };
  }
  function reveal(element) {
    play(element, [
      {opacity:.67, transform:'translateY(.32rem)'},
      {opacity:1, transform:'translateY(0)'},
    ], 250);
  }
  function price(element, direction) {
    play(element, [
      {opacity:.76, transform:`translateY(${direction * .16}em) scale(.972)`},
      {opacity:1, transform:`translateY(${direction * -.014}em) scale(1.007)`, offset:.7},
      {opacity:1, transform:'translateY(0) scale(1)'},
    ], 390);
  }
  return {play, reveal, price};
}

export function mountCalculator(root, data = {}, inquiry = null) {
  if (!root) return;
  const oldMount = mounted.get(root);
  const previous = oldMount?.snapshot();
  oldMount?.listeners.abort();
  if (oldMount) cancelEstimateTransfer();
  const listeners = new AbortController();
  const motion = calculatorMotion(listeners.signal);
  const studio = document.body.hasAttribute('data-studio');
  const id = root.id || 'garden-calculator';
  const rates = getRates(data.rates);
  const copy = data.copy || {};
  const current = copy.calculatorTariffStatus === 'current';
  const period = String(copy.calculatorPeriod ?? '').trim() || (current ? '' : 'июль 2023');
  const tariffLabel = [current ? 'Действующий тариф' : 'Архивный ориентир', period].filter(Boolean).join(' · ');
  const ownerName = String(data.profile?.name ?? '').trim();
  const recipient = ownerName ? `Для: ${ownerName}.` : '';
  const defaultArea = initialArea(copy.calculatorDefaultArea);
  const panel = node('div', 'marina-calculator');
  const wrap = node('div', 'wrap mc-wrap');
  const heading = node('div', 'mc-heading');
  heading.append(node(studio ? 'h1' : 'h2', 'mc-title', copy.calculatorTitle || 'Сколько стоит проект?'),
    node('p', 'mc-intro', copy.calculatorIntro || 'Сравните расчёты для сада или подготовьте запрос по другой задаче.'));

  const layout = node('div', 'mc-layout');
  const controls = node('div', 'mc-controls');
  const projectReference = node('div', 'mc-project-reference');
  projectReference.tabIndex = -1;
  projectReference.setAttribute('role', 'group');
  const referenceImage = node('img', 'mc-reference-image');
  referenceImage.alt = '';
  referenceImage.width = 120;
  referenceImage.height = 96;
  const referenceBody = node('div', 'mc-reference-body');
  const referenceTitle = node('span', 'mc-reference-title');
  referenceTitle.id = `${id}-reference-title`;
  projectReference.setAttribute('aria-labelledby', referenceTitle.id);
  const referenceLinks = node('div', 'mc-reference-links');
  const backToProject = node('a', 'mc-reference-back', 'К проекту');
  const clearReference = node('button', 'mc-reference-clear', 'Убрать');
  clearReference.type = 'button';
  clearReference.setAttribute('aria-label', 'Убрать проект-ориентир');
  referenceLinks.append(backToProject, clearReference);
  referenceBody.append(referenceTitle, referenceLinks);
  projectReference.append(referenceImage, referenceBody);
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
  areaInput.value = previous?.customArea ?? defaultArea;
  areaInput.required = true;
  areaBox.append(areaInput, node('span', 'mc-unit', 'сот.'));
  areaLabel.append(areaTitle, areaBox);
  const quickAreas = node('div', 'mc-quick-areas');
  quickAreas.setAttribute('role', 'group');
  quickAreas.setAttribute('aria-label', 'Готовые значения площади');
  const areaPresets = [6, 10, 15].map(value => {
    const preset = node('button', 'mc-area-preset', `${value} сот.`);
    preset.type = 'button';
    preset.value = String(value);
    preset.dataset.mcControl = `area-${value}`;
    return preset;
  });
  quickAreas.append(...areaPresets);
  const scaleLabel = node('label', 'mc-scale');
  scaleLabel.append(node('span', 'mc-sr', 'Быстрый выбор площади в сотках'));
  const range = node('input', 'mc-range');
  range.type = 'range';
  range.min = '0.01';
  range.max = '60';
  range.step = '0.01';
  range.value = areaInput.value;
  const scaleMarks = node('span', 'mc-scale-marks');
  const lastMark = node('span', '', '60 сот.');
  scaleMarks.append(node('span', '', '0,01 сот.'), lastMark);
  scaleLabel.append(range, scaleMarks);
  const comparison = makeComparison(rates, id, index => { selected = index; display(); saveGardenSelection(); });
  const rateLabel = node('label', 'mc-rate-label');
  const rateSelect = node('select', 'mc-rate-select');
  rates.forEach((rate, index) => {
    const option = node('option', '', rate.name);
    option.value = String(index);
    rateSelect.append(option);
  });
  rateLabel.append(node('span', 'mc-label', 'Пакет проекта'), rateSelect);
  const packageDetail = node('p', 'mc-detail');
  const packageLabel = node('p', 'mc-included-title', 'Состав пакета');
  garden.append(areaLabel, quickAreas, scaleLabel, rateLabel);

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
  floor.value = previous?.floor ?? '';
  floor.placeholder = '—';
  floorBox.append(floor, node('span', 'mc-unit', 'м²'));
  floorLabel.append(node('span', 'mc-label', 'Площадь, если известна'), floorBox);
  const taskLabel = node('label', 'mc-other-label');
  taskLabel.append(node('span', 'mc-label', 'Что хотите обсудить?'));
  const task = node('textarea', 'mc-task');
  task.rows = 4;
  task.maxLength = 1000;
  task.value = previous?.task ?? '';
  task.placeholder = 'Опишите задачу, желаемый результат и сроки';
  taskLabel.append(task);
  other.append(categorySet, floorLabel, taskLabel);
  controls.append(projectReference, modes, garden, other);

  const result = node('div', 'mc-result');
  result.tabIndex = -1;
  result.id = `${id}-estimate`;
  const live = node('div', 'mc-result-live');
  live.setAttribute('aria-live', 'polite');
  live.setAttribute('aria-atomic', 'true');
  const time = node('p', 'mc-date');
  const amount = node('p', 'mc-amount');
  const equation = node('p', 'mc-equation');
  const selectedName = node('p', 'mc-estimate-name');
  live.append(time, selectedName, amount);
  const diagram = makeAreaDiagram(motion);
  const note = node('p', 'mc-note');
  const source = node('a', 'mc-source', current ? 'Посмотреть тариф' : 'Посмотреть тариф в архиве');
  source.target = '_blank';
  source.rel = 'noopener noreferrer';
  const actions = node('div', 'mc-actions');
  const copyButton = node('button', 'mc-copy', 'Скопировать запрос');
  copyButton.type = 'button';
  const printButton = node('button', 'mc-print', 'Распечатать расчёт');
  printButton.type = 'button';
  printButton.title = 'Открыть печать или сохранить расчёт в PDF средствами браузера';
  const link = node('a', 'mc-telegram', 'Открыть Telegram');
  const address = telegramProfile(data.contact?.telegram);
  const query = new URLSearchParams(location.search);
  const publicEdition = query.get('demo') !== '1' && !query.has('draft-preview');
  if (address) {
    link.href = address;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
  }
  actions.append(copyButton, printButton);
  if (address) actions.append(link);
  const feedback = node('p', 'mc-feedback');
  feedback.setAttribute('role', 'status');
  const manual = node('textarea', 'mc-manual');
  manual.readOnly = true;
  manual.rows = 4;
  manual.hidden = true;
  manual.setAttribute('aria-label', 'Готовый текст запроса для копирования');
  const toCompare = node('a', 'mc-compare-link', 'Сравнить пакеты');
  toCompare.href = `#${comparison.section.id}`;
  const toEstimate = node('a', 'mc-compare-link');
  toEstimate.href = `#${result.id}`;
  comparison.section.append(toEstimate);
  const draftBox = node('details', 'mc-draft-box');
  const draftSummary = node('summary', '', 'Текст запроса');
  const draftPreview = node('p', 'mc-draft-preview');
  draftBox.append(draftSummary, draftPreview);
  const savedBar = node('div', 'mc-selection');
  savedBar.hidden = true;
  const pickProjects = node('a', 'mc-selection-pick', 'Выбрать проекты к расчёту');
  pickProjects.hidden = true;
  const canPick = studio && inquiry && Array.isArray(data.projects) && data.projects.some(item => item && typeof item === 'object');
  if (canPick) {
    pickProjects.href = studioProjectHref(null, query);
    pickProjects.dataset.mcControl = 'pick-projects';
    pickProjects.addEventListener('click', event => {
      if (event.defaultPrevented || event.button || event.ctrlKey || event.shiftKey || event.altKey || event.metaKey) return;
      event.preventDefault();
      saveGardenSelection();
      document.dispatchEvent(new CustomEvent('studio:page', {detail:{page:'projects'}}));
    });
  }
  const attachLabel = node('label', 'mc-attach');
  const attach = node('input');
  attach.type = 'checkbox';
  const attachText = node('span');
  attachLabel.append(attach, attachText);
  const review = node('button', 'mc-selection-review');
  review.type = 'button';
  review.setAttribute('aria-haspopup', 'dialog');
  review.setAttribute('aria-label', 'Открыть и изменить подборку');
  const thumbnails = node('span', 'mc-selection-thumbs');
  review.append(thumbnails, node('span', '', 'Изменить'));
  savedBar.append(attachLabel, review);
  if (inquiry) {
    attach.addEventListener('change', () => inquiry.setAttached(attach.checked));
    review.addEventListener('click', () => document.dispatchEvent(new Event('studio:review-selection')));
  }
  result.append(live, savedBar, equation, packageLabel, packageDetail, toCompare, diagram.element, note, source);
  if (canPick) equation.after(pickProjects);
  if (studio) result.append(draftBox);
  result.append(actions, feedback, manual);
  layout.append(controls, result, comparison.section);
  wrap.append(heading, layout);
  panel.append(wrap);
  root.replaceChildren(panel);

  let gardenMode = Boolean(rates.length) && (previous?.gardenMode ?? true);
  let selected = Math.max(0, rates.findIndex(rate => previous?.rateId && rate.id ? rate.id === previous.rateId : rate.name === previous?.rateName));
  let category = previous?.category ?? 0;
  let project = previous?.project ?? null;
  let customArea = previous?.customArea;
  for (const [element, key] of [[areaInput, 'area'], [range, 'range'], [rateSelect, 'package-select'], [floor, 'floor'], [task, 'task'], [gardenButton, 'garden'], [otherButton, 'other'], [copyButton, 'copy'], [printButton, 'print'], [toCompare, 'compare'], [toEstimate, 'estimate'], [projectReference, 'project-reference'], [backToProject, 'back-project'], [clearReference, 'clear-project']]) {
    element.dataset.mcControl = key;
  }
  categoryButtons.forEach((element, index) => { element.dataset.mcControl = `category-${index}`; });
  mounted.set(root, { listeners, snapshot: () => ({
    customArea, floor: floor.value, task: task.value, rateId: rates[selected]?.id, rateName: rates[selected]?.name,
    category, gardenMode, project, focus: panel.contains(document.activeElement) ? document.activeElement.dataset.mcControl : null,
    caret: document.activeElement === task ? [task.selectionStart, task.selectionEnd] : null,
  }) });
  let draft = '';
  let revision = 0;
  let activeMode = gardenMode;
  let lastTotal;
  let projectList;
  function showMessage({fromCalculator, projects, attached, combined}) {
    if (draft !== fromCalculator) {
      revision++;
      feedback.textContent = '';
      manual.hidden = true;
    }
    draft = fromCalculator;
    if (projectList !== projects) {
      projectList = projects;
      savedBar.hidden = !projects.length;
      pickProjects.hidden = !canPick || projects.length > 0;
      attachText.textContent = 'Приложить подборку · ' + projects.length;
      thumbnails.replaceChildren();
      for (const work of projects.slice(0, 3)) {
        if (!work.image) continue;
        const thumb = node('img');
        thumb.alt = '';
        thumb.loading = 'lazy';
        thumb.src = work.image;
        thumb.addEventListener('error', () => thumb.remove(), {once:true});
        thumbnails.append(thumb);
      }
    }
    attach.checked = attached;
    if (studio) {
      draftBox.hidden = !draft;
      draftSummary.textContent = combined ? 'Текст сообщения с подборкой' : 'Текст запроса';
      draftPreview.textContent = draft;
    }
    copyButton.disabled = !draft;
    if (!address) return;
    const wantsDraft = publicEdition && (gardenMode || combined) && Boolean(draft);
    const href = wantsDraft ? telegramDraft(address, draft) : '';
    link.href = href || address;
    link.textContent = href ? (combined ? 'В Telegram одним сообщением' : 'Открыть Telegram с расчётом') : 'Открыть Telegram';
    link.classList.toggle('mc-telegram-quote', Boolean(href));
    if (href && link.parentElement !== result) result.insertBefore(link, equation);
    if (!href && link.parentElement !== actions) actions.append(link);
    if (wantsDraft && !href) feedback.textContent = 'Скопируйте длинное сообщение и вставьте его в чат.';
  }
  if (inquiry) {
    inquiry.subscribe(showMessage, listeners.signal);
    document.addEventListener('studio:edit-estimate', () => {
      const target = gardenMode ? areaInput : floor;
      controls.scrollIntoView({block:'start', behavior:'instant'});
      target.focus({preventScroll:true});
      motion.reveal(savedBar);
    }, {signal:listeners.signal});
  }
  function display() {
    let total;
    let request = '';
    let forSelection = '';
    let summary = '';
    let nextAmount = '—';
    const oldPackage = selectedName.textContent;
    const oldDetail = packageDetail.textContent;
    revision++;
    feedback.textContent = '';
    const reference = project ? `Ориентир — ${project.projectTitle}` : '';
    projectReference.hidden = !reference;
    referenceTitle.textContent = reference;
    panel.classList.toggle('mc-referenced', Boolean(project));
    if (project?.image && referenceImage.getAttribute('src') !== project.image) {
      referenceImage.hidden = false;
      referenceImage.src = project.image;
    } else if (!project?.image) {
      referenceImage.hidden = true;
      referenceImage.removeAttribute('src');
    }
    backToProject.href = studio ? studioProjectHref(project, query) : (project?.returnHref || '#projects');
    manual.hidden = true;
    garden.hidden = !gardenMode;
    comparison.section.hidden = !gardenMode;
    other.hidden = gardenMode;
    gardenButton.setAttribute('aria-pressed', String(gardenMode));
    otherButton.setAttribute('aria-pressed', String(!gardenMode));
    amount.classList.toggle('mc-word', !gardenMode);
    source.hidden = true;
    packageDetail.hidden = !gardenMode;
    selectedName.hidden = !gardenMode;
    toCompare.hidden = !gardenMode;
    if (!gardenMode) {
      nextAmount = 'По задаче';
      categoryButtons.forEach((button, index) => button.setAttribute('aria-pressed', String(index === category)));
      const direction = categories[category];
      if (studio) {
        task.placeholder = [
          'Например, одноэтажный дом с террасой и тремя спальнями. Есть план участка.',
          'Например, нужно объединить кухню и гостиную. Есть обмерный план квартиры.',
          'Опишите задачу, желаемый результат и сроки',
        ][category];
      }
      const valid = floor.validity.valid;
      floor.setAttribute('aria-invalid', String(!valid));
      const footage = Number.isFinite(floor.valueAsNumber) && valid ? `${decimal.format(floor.valueAsNumber)} м²` : '';
      diagram.update(valid ? floor.valueAsNumber : 0);
      equation.textContent = valid ? [direction, footage].filter(Boolean).join(' · ') : 'Введите площадь от 0,01 до 10 000 000 м² или оставьте поле пустым.';
      note.textContent = studio ? 'Добавьте детали и проверьте текст запроса перед отправкой.' : 'Добавьте детали, скопируйте запрос и отправьте его удобным способом.';
      const description = task.value.trim();
      if (valid && (description || footage || reference)) {
        const greeting = 'Добрый день! Хочу обсудить проект.';
        const details = [footage && `Площадь: ${footage}.`, description,
          'Подскажите, пожалуйста, какой состав работ подойдёт и как рассчитать стоимость?'];
        request = [recipient, greeting, `Направление: ${direction}.`, reference, ...details].filter(Boolean).join('\n');
        forSelection = [greeting, direction, ...details].filter(Boolean).join('\n');
        summary = [direction, footage].filter(Boolean).join(' · ');
      }
    } else {
      const item = rates[selected];
      const area = areaInput.valueAsNumber;
      const valid = areaInput.validity.valid && Number.isFinite(area);
      rateSelect.value = String(selected);
      for (const preset of areaPresets) preset.setAttribute('aria-pressed', String(valid && area === Number(preset.value)));
      diagram.update(valid ? area * 100 : 0);
      areaInput.setAttribute('aria-invalid', String(!valid));
      comparison.update(valid ? area : NaN, selected, tariffLabel);
      if (oldPackage !== `Пакет ${item.name}`) selectedName.textContent = `Пакет ${item.name}`;
      toEstimate.textContent = `К расчёту пакета ${item.name}`;
      packageDetail.textContent = item.description;
      packageDetail.hidden = !item.description;
      note.textContent = current ? 'Предварительная стоимость по действующему тарифу. Итог зависит от согласованного состава проекта.' : 'Расчёт по опубликованным ранее тарифам. Действующие условия и стоимость уточните перед заказом.';
      if (item.source) {
        source.href = item.source;
        source.hidden = false;
      }
      if (valid) {
        const quote = estimate(item, area);
        total = quote.total;
        nextAmount = quote.displayTotal;
        equation.textContent = quote.minimumApplies ? `${quote.calculation}. Действует минимум ${currency.format(item.minimum)}.` : quote.calculation;
        const greeting = `Добрый день! Хочу обсудить проект сада площадью ${decimal.format(area)} сот. Интересует пакет ${item.name}.`;
        const costs = `${tariffLabel}. В калькуляторе получилось ${quote.displayTotal}.`;
        const question = 'Подскажите, пожалуйста, какой состав работ и стоимость актуальны для моего участка?';
        request = [recipient, greeting, reference, costs, question].filter(Boolean).join('\n');
        forSelection = [greeting, costs, question].join('\n');
        summary = `${decimal.format(area)} сот. · ${item.name} · ${quote.displayTotal}`;
        if (area > Number(range.max)) range.max = String(Math.ceil(area));
        range.value = String(area);
        lastMark.textContent = `${decimal.format(Number(range.max))} сот.`;
      } else {
        equation.textContent = 'Введите площадь от 0,01 до 100 000 соток с точностью до сотой.';
      }
    }
    // Only mutate the live region if its spoken content has actually changed.
    const status = gardenMode ? tariffLabel : 'Индивидуальный запрос';
    if (time.textContent !== status) time.textContent = status;
    const changed = amount.textContent !== nextAmount;
    if (changed) amount.textContent = nextAmount;
    packageLabel.hidden = !studio || packageDetail.hidden;
    if (inquiry) inquiry.setQuote({text:request, forSelection, summary, caption:status});
    else showMessage({fromCalculator:request, projects:[], attached:false, combined:false});
    printButton.hidden = !gardenMode;
    printButton.disabled = !gardenMode || !areaInput.validity.valid;
    if (!gardenMode && !draft) note.textContent = address ? 'Укажите площадь или опишите задачу, чтобы скопировать запрос. Можно также сразу написать в Telegram.' : 'Укажите площадь или опишите задачу, чтобы подготовить текст запроса.';
    if (revision > 1) {
      if (activeMode !== gardenMode) motion.reveal(gardenMode ? garden : other);
      if (changed && nextAmount !== '—') motion.price(amount, total < lastTotal ? -1 : 1);
      if (gardenMode && oldPackage !== selectedName.textContent) motion.reveal(selectedName);
      if (oldDetail !== packageDetail.textContent && gardenMode) motion.reveal(packageDetail);
    }
    lastTotal = total;
    activeMode = gardenMode;
  }

  function gardenSelection() {
    if (!gardenMode || (project && project.category !== 'landscape') || !areaInput.validity.valid || !Number.isFinite(areaInput.valueAsNumber)) return {};
    return {gardenArea:areaInput.valueAsNumber, gardenRate:rateKey(rates[selected])};
  }
  function saveGardenSelection() {
    if (!studio || document.body.dataset.studio !== 'estimate') return;
    const state = history.state;
    if (project && (state?.estimateReference !== id || state.returnHref !== project.returnHref)) return;
    const selection = gardenSelection();
    if (!selection.gardenRate || (state?.gardenArea === selection.gardenArea && state?.gardenRate === selection.gardenRate)) return;
    history.replaceState({...state, ...selection}, '', location.href);
  }
  function restoreGardenSelection(state) {
    // History stores only the numeric area and package key, never the quote or brief.
    if (!rates.length || typeof state?.gardenArea !== 'number' || typeof state.gardenRate !== 'string') return false;
    const area = initialArea(state.gardenArea);
    if (Number(area) !== state.gardenArea) return false;
    customArea = areaInput.value = area;
    selected = Math.max(0, rates.findIndex(rate => rateKey(rate) === state.gardenRate));
    return true;
  }
  gardenButton.addEventListener('click', () => { gardenMode = true; display(); });
  otherButton.addEventListener('click', () => { gardenMode = false; display(); });
  rateSelect.addEventListener('change', () => { selected = rateSelect.selectedIndex; display(); saveGardenSelection(); });
  for (const preset of areaPresets) preset.addEventListener('click', () => { customArea = areaInput.value = preset.value; display(); saveGardenSelection(); });
  categoryButtons.forEach((button, index) => button.addEventListener('click', () => { category = index; display(); }));
  range.addEventListener('input', () => { customArea = areaInput.value = range.value; display(); });
  range.addEventListener('change', saveGardenSelection);
  areaInput.addEventListener('input', () => { customArea = areaInput.value; display(); saveGardenSelection(); });
  task.addEventListener('input', display);
  floor.addEventListener('input', display);
  function applyDirection(direction) {
    gardenMode = direction === 'landscape' && Boolean(rates.length);
    if (!gardenMode) category = direction === 'architecture' ? 0 : direction === 'interior' ? 1 : 2;
  }
  document.addEventListener('studio:direction', event => {
    const direction = event.detail?.direction;
    if (!directions.includes(direction)) return;
    if (event.cancelable) event.preventDefault();
    const alreadySelected = direction === 'landscape' ? gardenMode : !gardenMode && directions[category] === direction;
    if (!project && alreadySelected) return;
    cancelEstimateTransfer();
    project = null;
    applyDirection(direction);
    display();
  }, {signal: listeners.signal});
  function showReference() {
    projectReference.scrollIntoView({block:'start', behavior:'instant'});
    projectReference.focus({preventScroll:true});
    // Measure after the new card has painted. Keep the synchronous focus and first scroll intact.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (location.hash !== `#${id}` || document.activeElement !== projectReference) return;
      const header = document.querySelector('.mast');
      if (!header || !['sticky', 'fixed'].includes(getComputedStyle(header).position)) return;
      const top = projectReference.getBoundingClientRect().top;
      const clearance = header.getBoundingClientRect().bottom + 8;
      if (top >= 0 && top < clearance) window.scrollBy({top:top - clearance, behavior:'instant'});
    }));
  }
  document.addEventListener('studio:estimate', event => {
    const detail = event.detail;
    if (typeof detail?.projectTitle !== 'string' || !detail.projectTitle.trim()) return;
    if (event.cancelable) event.preventDefault();
    cancelEstimateTransfer();
    project = projectReferenceFrom(detail, data.projects);
    applyDirection(project.category);
    display();
    const state = studio
      ? {estimateReference:id, projectIndex:project.index, frameIndex:project.frameIndex, returnHref:project.returnHref, ...gardenSelection()}
      : {...history.state, estimateReference:id};
    if (studio) studioPage('estimate', `#${id}`, state);
    else if (location.hash !== `#${id}`) history.pushState(state, '', `#${id}`);
    else history.replaceState(state, '', `#${id}`);
    showReference();
    if (project.image && !referenceImage.hidden) animateEstimateTransfer(detail, referenceImage);
  }, { signal: listeners.signal });
  if (studio) document.addEventListener('studio:route', event => {
    const {page, hash, restore, state, direction} = event.detail || {};
    if (page !== 'estimate') {
      cancelEstimateTransfer();
      return;
    }
    inquiry?.visit();
    if (!state?.estimateReference) {
      if (direction && direction !== 'landscape') return;
      if (restoreGardenSelection(state)) {
        project = null;
        gardenMode = true;
        display();
      } else if (!project && (customArea !== undefined || selected !== 0)) {
        // A return via the selection panel creates a new history entry.
        saveGardenSelection();
      }
      return;
    }
    if (state?.estimateReference !== id || hash !== `#${id}`) return;
    if (!restore && project) return;
    if (project?.returnHref !== state.returnHref || project?.frameIndex !== state.frameIndex) {
      project = restoreReference(data.projects, state);
      if (project) applyDirection(project.category);
      if (project?.category === 'landscape' && gardenMode) restoreGardenSelection(state);
      display();
    }
    if (!project) return;
    // On history traversal the browser can restore the fragment's scroll and focus after popstate.
    const restored = project;
    requestAnimationFrame(() => {
      if (project !== restored || !root.isConnected || root.closest('[hidden]') || location.hash !== hash) return;
      if (document.activeElement === document.body || !root.contains(document.activeElement)) showReference();
    });
  }, {signal:listeners.signal});
  else window.addEventListener('popstate', event => {
    cancelEstimateTransfer();
    if (project && event.state?.estimateReference === id && location.hash === `#${id}`) showReference();
  }, { signal: listeners.signal });
  referenceImage.addEventListener('error', () => { referenceImage.hidden = true; });
  backToProject.addEventListener('click', event => {
    if (!project || event.ctrlKey || event.shiftKey || event.altKey || event.metaKey || event.button !== 0) return;
    cancelEstimateTransfer();
    if (studio) studioPage('projects', project.returnHref);
    const handled = !document.dispatchEvent(new CustomEvent('studio:project', { cancelable:true, detail:{...project, instant:studio} }));
    if (handled) {
      event.preventDefault();
      if (!studio && location.hash !== project.returnHref) history.pushState(null, '', project.returnHref);
    }
  });
  clearReference.addEventListener('click', () => {
    cancelEstimateTransfer();
    if (studio && history.state?.estimateReference === id) {
      const state = {...history.state};
      for (const key of ['estimateReference', 'projectIndex', 'frameIndex', 'returnHref', 'gardenArea', 'gardenRate']) delete state[key];
      history.replaceState(state, '', location.href);
    }
    project = null;
    display();
    saveGardenSelection();
    (gardenMode ? areaInput : task).focus({ preventScroll: true });
  });
  printButton.addEventListener('click', () => {
    if (!gardenMode || !areaInput.validity.valid) return;
    const item = rates[selected];
    const area = areaInput.valueAsNumber;
    const quote = estimate(item, area);
    const minimum = item.minimum ? `${currency.format(item.minimum)}${quote.minimumApplies ? ' · применяется к этому расчёту' : ''}` : 'В тарифе не указан минимум.';
    try {
      printEstimate({
        owner: ownerName, status: tariffLabel, name: item.name,
        area: `${decimal.format(area)} сот. (${decimal.format(area * 100)} м²)`,
        calculation: quote.calculation, minimum, total: quote.displayTotal,
        description: item.description, source: item.source, note: note.textContent, projectTitle:project?.projectTitle,
      });
    } catch {
      feedback.textContent = 'Браузер не открыл окно печати. Можно скопировать расчёт кнопкой рядом.';
    }
  });
  copyButton.addEventListener('click', async () => {
    if (!draft) return;
    const copiedRevision = revision;
    try {
      await navigator.clipboard.writeText(draft);
      if (revision === copiedRevision) feedback.textContent = 'Запрос скопирован. Его можно вставить в сообщение.';
    } catch {
      if (revision !== copiedRevision) return;
      manual.hidden = false;
      manual.value = draft;
      manual.focus();
      manual.select();
      feedback.textContent = 'Текст выделен. Выберите «Копировать» в меню устройства.';
    }
  });
  const initialDirection = query.get('direction');
  if (studio && !previous && directions.includes(initialDirection) && location.pathname.endsWith('/estimate.html')) {
    applyDirection(initialDirection);
  }
  display();
  if (previous?.focus) {
    const control = Array.from(panel.querySelectorAll('[data-mc-control]')).find(el => el.dataset.mcControl === previous.focus && !el.closest('[hidden]'));
    (control ?? (gardenMode ? comparison.items[selected]?.button : task))?.focus({ preventScroll: true });
    if (control === task && previous.caret) task.setSelectionRange(...previous.caret);
  }
}
