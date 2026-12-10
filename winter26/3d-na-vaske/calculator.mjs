import { analyzeModel } from './model.mjs?v=582a63da2d3a0deb';
import { defaultPricing, estimate } from './pricing.mjs?v=582a63da2d3a0deb';
import { createViewer } from './viewer.mjs?v=582a63da2d3a0deb';
import { defaultEditorial } from './editorial.mjs?v=582a63da2d3a0deb';

const activeCalculators = new WeakMap();
const numbers = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 });
const prices = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });
const linePrices = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
const printerAxesAscending = [320, 340, 340];
let calculatorNumber = 0;

function fitsPrinter(dimensions) {
  const sorted = Array.from(dimensions).sort((a, b) => a - b);
  return sorted.every((value, i) => value <= printerAxesAscending[i] + 1e-6);
}

// A printable hexagonal spacer with a through-hole and two chamfered rims.
function makeExample() {
  const segments = 36;
  const points = [];
  const facets = ['solid spacer'];
  const rings = [[18, 0], [19, 1], [19, 11], [18, 12], [8, 12], [7, 11], [7, 1], [8, 0]];
  for (const [index, [radius, z]] of rings.entries()) {
    for (let n = 0; n < segments; n++) {
      const angle = n * 2 * Math.PI / segments;
      const section = angle % (Math.PI / 3) - Math.PI / 6;
      const r = index < 4 ? radius * Math.cos(Math.PI / 6) / Math.cos(section) : radius;
      points.push([r * Math.cos(angle), r * Math.sin(angle), z].map(x => Number((2.65 * x).toFixed(5))));
    }
  }
  function facet(a, b, c) {
    const ab = b.map((coordinate, i) => coordinate - a[i]);
    const ac = c.map((coordinate, i) => coordinate - a[i]);
    const normal = [ab[1]*ac[2] - ab[2]*ac[1], ab[2]*ac[0] - ab[0]*ac[2], ab[0]*ac[1] - ab[1]*ac[0]];
    const length = Math.hypot(...normal);
    facets.push('facet normal ' + normal.map(n => (n / length).toPrecision(7)).join(' '), 'outer loop',
      ...[a, b, c].map(p => 'vertex ' + p.join(' ')), 'endloop', 'endfacet');
  }
  for (let i = 0; i < rings.length; i++) {
    for (let n = 0; n < segments; n++) {
      const next = (n + 1) % segments;
      const row = i * segments;
      const nextRow = ((i + 1) % rings.length) * segments;
      facet(points[row + n], points[row + next], points[nextRow + next]);
      facet(points[row + n], points[nextRow + next], points[nextRow + n]);
    }
  }
  facets.push('endsolid spacer');
  return new File([facets.join('\n')], 'Втулка с фаской.stl', { type: 'model/stl' });
}

function prettyTime(hours) {
  const minutes = Math.max(1, Math.round(hours * 60));
  if (minutes < 60) return minutes + ' мин';
  return Math.floor(minutes / 60) + ' ч' + (minutes % 60 ? ' ' + minutes % 60 + ' мин' : '');
}

function contactUrl(value) {
  try {
    const url = new URL(value);
    if (url.origin === 'https://t.me' && !url.search && !url.hash && !url.username && !url.password && /^\/[a-z\d_]+\/?$/i.test(url.pathname)) {
      return url;
    }
  } catch { /* Missing contact information hides the order link. */ }
  return null;
}

export function mountCalculator(el, data = {}) {
  activeCalculators.get(el)?.();
  const aborter = new AbortController();
  const instanceId = 'vcalc-' + ++calculatorNumber;
  const { signal } = aborter;
  const listen = (element, event, callback) => element.addEventListener(event, callback, { signal });
  let generation = 0;
  let reading = null;
  let model = null;
  let selectedName = '';
  let viewerCleanup = null;
  let copyText = '';
  let copyFeedback = 0;
  let reportUrl = '';
  let isExample = false;
  const host = document.createElement('div');
  host.className = 'vcalc';
  host.innerHTML = `
    <div class="vcalc-stage" data-c="stage">
      <div class="vcalc-bar"><h3>Модель</h3><span data-c="format">STL / OBJ</span></div>
      <div class="vcalc-screen" data-c="drop">
        <span class="vcalc-chip" data-c="chip">Образец</span>
        <canvas data-c="canvas" aria-label="Трёхмерная модель детали"></canvas>
        <span class="vcalc-gesture" data-c="gesture">Поверните мышью, пальцем или стрелками</span>
        <span class="vcalc-drag-label" aria-hidden="true">Отпустите файл модели</span>
      </div>
      <div class="vcalc-file"><strong data-c="file">Подготовка модели…</strong><span data-c="size">Размеры в мм</span></div>
      <div class="vcalc-upload">
        <button class="vcalc-filebutton" type="button" data-c="choose" aria-describedby="${instanceId}-filehint"><i aria-hidden="true"></i>Загрузить модель</button>
        <button class="vcalc-textbutton" type="button" data-c="example">Открыть пример</button>
        <input type="file" accept=".stl,.obj" data-c="input" hidden>
      </div>
      <p class="vcalc-filehint" id="${instanceId}-filehint">Перетащите сюда STL или OBJ до 16 МБ. Размеры модели читаются в миллиметрах. Файл остаётся на вашем устройстве.</p>
      <a class="vcalc-download" data-c="sampleDownload">Скачать STL образца</a>
      <p class="vcalc-status" role="status" data-c="status"></p>
    </div>
    <div class="vcalc-settings">
      <div class="vcalc-bar"><h3>Параметры печати</h3><span>FDM</span></div>
      <div class="vcalc-fields">
        <label class="vcalc-field">Материал<span class="vcalc-select"><select data-c="material"></select></span></label>
        <div class="vcalc-field"><label class="vcalc-range-label"><span>Заполнение</span><strong data-c="infillLabel">20 %</strong><input data-c="infill" type="range" min="0" max="100" step="1" value="20" aria-label="Заполнение в процентах"></label></div>
        <div class="vcalc-field vcalc-quantity"><label for="${instanceId}-qty">Количество</label><span class="vcalc-stepper"><button type="button" data-c="minus" aria-label="Уменьшить количество">−</button><input id="${instanceId}-qty" data-c="qty" type="number" min="1" max="100" step="1" inputmode="numeric" required value="1"><button type="button" data-c="plus" aria-label="Увеличить количество">+</button></span></div>
      </div>
      <div class="vcalc-quote">
        <div class="vcalc-quote-label" id="${instanceId}-price" data-c="priceLabel">Ориентировочная цена за весь тираж</div>
        <output class="vcalc-total" data-c="total" aria-live="polite" aria-labelledby="${instanceId}-price">—</output>
        <p data-c="oversize" class="vcalc-costnote" role="status" hidden>Рабочее поле принтера — 340 × 320 × 340 мм. При поворотах на 90° модель выходит за его границы. Яков проверит другой угол или предложит разделить деталь на части.</p>
        <div class="vcalc-stats" data-c="stats"><span>Пластик <strong data-c="mass">—</strong></span><span>Печать <strong data-c="hours">—</strong></span></div>
        <details class="vcalc-breakdown" data-c="breakdown" hidden><summary>Как рассчитана цена</summary>
          <dl><dt>Подготовка заказа</dt><dd data-c="setup"></dd><dt>Материал</dt><dd data-c="materialCost"></dd><dt>Время принтера</dt><dd data-c="machineCost"></dd></dl>
          <p class="vcalc-costnote" data-c="costnote"></p>
        </details>
        <div class="vcalc-actions"><a data-c="telegram" class="vcalc-send" target="_blank" rel="noopener noreferrer" hidden>Обсудить в Telegram</a><button type="button" data-c="copy" class="vcalc-copy" disabled>Скопировать расчёт</button></div>
        <a class="vcalc-download" data-c="report" hidden>Скачать расчёт в TXT</a>
        <textarea class="vcalc-copybox" data-c="fallback" rows="4" aria-label="Текст расчёта для копирования" hidden readonly></textarea>
        <span class="vcalc-message" role="status" data-c="feedback"></span>
        <p data-c="pricingDisclaimer"></p>
      </div>
    </div>`;
  el.replaceChildren(host);
  const ui = Object.fromEntries([...host.querySelectorAll('[data-c]')].map(node => [node.dataset.c, node]));
  const sample = makeExample();
  const sampleUrl = URL.createObjectURL(sample);
  ui.sampleDownload.href = sampleUrl;
  ui.sampleDownload.download = sample.name;
  ui.pricingDisclaimer.textContent = data.editorial?.pricingDisclaimer ?? defaultEditorial.pricingDisclaimer;
  if (data.snapshotPriceNote) ui.pricingDisclaimer.append(' ' + data.snapshotPriceNote);
  const pricing = data.pricing || defaultPricing;
  for (const material of pricing.materials || []) {
    ui.material.add(new Option(material.name, material.name));
  }
  const telegram = contactUrl(data.contact?.telegram);
  let dragDepth = 0;

  function clearQuote() {
    for (const node of [ui.total, ui.mass, ui.hours]) node.textContent = '—';
    copyText = '';
    ui.copy.disabled = true;
    ui.copy.textContent = 'Скопировать расчёт';
    ui.telegram.hidden = true;
    ui.breakdown.hidden = true;
    ui.fallback.hidden = true;
    ui.feedback.textContent = '';
    clearTimeout(copyFeedback);
    if (reportUrl) URL.revokeObjectURL(reportUrl);
    reportUrl = '';
    ui.report.hidden = true;
    ui.report.removeAttribute('href');
    ui.priceLabel.textContent = 'Ориентировочная цена за весь тираж';
    ui.oversize.hidden = true;
    ui.total.hidden = false;
    ui.stats.hidden = false;
  }

  function enableDiscussion(quote) {
    const headline = quote ? 'Предварительный расчёт 3D-печати' : 'Запрос на проверку габаритов';
    const details = [
      (isExample ? 'Демонстрационная модель: ' : 'Файл модели: ') + selectedName,
      'Размеры: ' + ui.size.textContent,
      'Объём модели: ' + numbers.format(model.volumeCm3) + ' см³',
      'Материал: ' + ui.material.value + ' · заполнение ' + ui.infill.value + ' % · тираж ' + ui.qty.value + ' шт.'
    ];
    const outcome = quote ? [
      'Пластик на весь тираж: ' + ui.mass.textContent,
      'Время печати тиража: ' + ui.hours.textContent,
      'Ориентировочная стоимость тиража: ' + ui.total.textContent
    ] : [ui.oversize.textContent];
    copyText = ['Хочу обсудить 3D-печать.', ...details, ...outcome,
      ...(quote && data.snapshotPriceNote ? [data.snapshotPriceNote] : [])].join('\n');
    const report = [
      data.brand || '3D на Ваське', headline, new Date().toLocaleDateString('ru-RU'), '', ...details, '', ...outcome,
      ...(quote ? ['', 'Подготовка заказа: ' + ui.setup.textContent, 'Стоимость материала: ' + ui.materialCost.textContent,
        'Время принтера: ' + ui.machineCost.textContent, ui.costnote.textContent, '', ui.pricingDisclaimer.textContent] : []),
      ...(telegram ? ['', 'Обсудить с мастером: ' + telegram.href] : [])
    ].join('\r\n');
    reportUrl = URL.createObjectURL(new Blob(['\uFEFF', report], {type:'text/plain;charset=utf-8'}));
    ui.report.href = reportUrl;
    ui.report.download = headline + '.txt';
    ui.report.textContent = quote ? 'Скачать расчёт в TXT' : 'Скачать параметры в TXT';
    ui.report.hidden = false;
    ui.copy.disabled = false;
    if (telegram) {
      // Local filenames and estimates are only shared if the visitor pastes them.
      ui.telegram.href = telegram.href;
      ui.telegram.hidden = false;
    }
  }

  function updatePrice() {
    const infill = Number(ui.infill.value);
    ui.infillLabel.textContent = infill + ' %';
    ui.infill.style.setProperty('--vcalc-fill', infill + '%');
    ui.infill.setAttribute('aria-valuetext', infill + ' процентов');
    const quantity = ui.qty.valueAsNumber;
    ui.minus.disabled = !Number.isFinite(quantity) || quantity <= 1;
    ui.plus.disabled = !Number.isFinite(quantity) || quantity >= 100;
    clearQuote();
    if (!ui.qty.validity.valid || !Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
      ui.qty.setAttribute('aria-invalid', 'true');
      ui.feedback.textContent = 'Укажите целое количество от 1 до 100.';
      return;
    }
    ui.qty.removeAttribute('aria-invalid');
    if (!model) return;
    if (!fitsPrinter(model.dimensions)) {
      ui.priceLabel.textContent = 'Нужна проверка мастера';
      ui.oversize.hidden = false;
      ui.total.hidden = true;
      ui.stats.hidden = true;
      ui.copy.textContent = 'Скопировать параметры';
      enableDiscussion();
      return;
    }
    try {
      const material = ui.material.value;
      const quote = estimate(model, { material, quantity, infill }, pricing);
      const amount = prices.format(quote.total) + ' ₽';
      ui.total.textContent = amount;
      ui.mass.textContent = numbers.format(quote.massGrams) + ' г';
      ui.hours.textContent = prettyTime(quote.hours);
      for (const key of ['setup', 'materialCost', 'machineCost']) ui[key].textContent = linePrices.format(quote[key]) + ' ₽';
      ui.costnote.textContent = quote.minimumApplied
        ? 'Применена минимальная стоимость заказа — ' + linePrices.format(quote.minimum) + ' ₽.'
        : 'Итог округляется вверх до целого рубля.';
      ui.breakdown.hidden = false;
      enableDiscussion(quote);
    } catch (error) {
      ui.feedback.textContent = error.message || 'Расчёт недоступен. Проверьте параметры.';
    }
  }

  async function loadFile(file, example = false) {
    if (!file) return;
    const version = ++generation;
    reading?.abort();
    reading = new AbortController();
    viewerCleanup?.();
    viewerCleanup = null;
    model = null;
    clearQuote();
    ui.drop.setAttribute('aria-busy', 'true');
    ui.chip.textContent = example ? 'Образец' : 'Ваша модель';
    ui.file.textContent = file.name;
    ui.format.textContent = 'STL / OBJ';
    ui.size.textContent = '';
    ui.gesture.hidden = true;
    ui.canvas.hidden = true;
    ui.status.textContent = 'Проверяем геометрию модели…';
    ui.status.classList.remove('vcalc-error');
    try {
      const parsed = await analyzeModel(file, { signal: reading.signal });
      if (version !== generation) return;
      selectedName = file.name;
      isExample = example;
      model = parsed;
      ui.format.textContent = file.name.split('.').pop().toUpperCase();
      ui.size.textContent = Array.from(model.dimensions, value => numbers.format(value)).join(' × ') + ' мм';
      ui.canvas.hidden = false;
      try {
        viewerCleanup = createViewer(ui.canvas, model.preview);
        ui.gesture.hidden = false;
      } catch {
        ui.canvas.hidden = true;
      }
      ui.status.textContent = ui.canvas.hidden ? 'Предпросмотр недоступен в этом браузере. Размеры модели вычислены.' : '';
      updatePrice();
    } catch (error) {
      if (version !== generation) return;
      ui.chip.textContent = 'Файл не прочитан';
      ui.file.textContent = file.name;
      ui.status.classList.add('vcalc-error');
      ui.status.textContent = error.message || 'Не удалось прочитать модель. Попробуйте другой файл.';
    } finally {
      if (version === generation) {
        reading = null;
        ui.drop.removeAttribute('aria-busy');
      }
    }
  }

  listen(ui.choose, 'click', () => ui.input.click());
  listen(ui.input, 'change', () => { const file = ui.input.files[0]; ui.input.value = ''; loadFile(file); });
  listen(ui.example, 'click', () => loadFile(sample, true));
  listen(ui.report, 'click', () => {
    clearTimeout(copyFeedback);
    ui.feedback.textContent = 'TXT-файл можно приложить к сообщению мастеру.';
    copyFeedback = setTimeout(() => { ui.feedback.textContent = ''; }, 5000);
  });
  const dragFiles = event => [...(event.dataTransfer?.types || [])].includes('Files');
  listen(ui.stage, 'dragenter', event => { if (!dragFiles(event)) return; event.preventDefault(); dragDepth++; ui.drop.classList.add('vcalc-hover'); });
  listen(ui.stage, 'dragover', event => { if (dragFiles(event)) { event.preventDefault(); event.dataTransfer.dropEffect = 'copy'; } });
  listen(ui.stage, 'dragleave', event => { event.preventDefault(); dragDepth = Math.max(dragDepth - 1, 0); if (!dragDepth) ui.drop.classList.remove('vcalc-hover'); });
  listen(ui.stage, 'drop', event => {
    if (!dragFiles(event)) return;
    event.preventDefault();
    dragDepth = 0;
    ui.drop.classList.remove('vcalc-hover');
    if (event.dataTransfer.files.length !== 1) {
      ui.status.classList.add('vcalc-error');
      ui.status.textContent = 'Для одного расчёта перетащите один файл STL или OBJ.';
      return;
    }
    loadFile(event.dataTransfer.files[0]);
  });
  for (const [button, step] of [[ui.minus, -1], [ui.plus, 1]]) {
    listen(button, 'click', event => {
      event.preventDefault();
      ui.qty.value = String(Math.min(100, Math.max(1, (ui.qty.valueAsNumber || 1) + step)));
      updatePrice();
    });
  }
  listen(ui.qty, 'blur', () => {
    ui.qty.value = String(Math.max(1, Math.min(100, Math.round(ui.qty.valueAsNumber || 1))));
    updatePrice();
  });
  for (const element of [ui.qty, ui.infill, ui.material]) listen(element, 'input', updatePrice);
  listen(ui.copy, 'click', async () => {
    if (!copyText) return;
    clearTimeout(copyFeedback);
    try {
      await navigator.clipboard.writeText(copyText);
      if (signal.aborted) return;
      ui.feedback.textContent = 'Параметры скопированы. Их можно вставить в переписку.';
      copyFeedback = setTimeout(() => { ui.feedback.textContent = ''; }, 4500);
    } catch {
      if (signal.aborted) return;
      ui.fallback.value = copyText;
      ui.fallback.hidden = false;
      ui.fallback.focus();
      ui.fallback.select();
      ui.feedback.textContent = 'Выделенный текст можно скопировать вручную.';
    }
  });
  const cleanup = () => {
    generation++;
    reading?.abort();
    aborter.abort();
    clearTimeout(copyFeedback);
    viewerCleanup?.();
    URL.revokeObjectURL(sampleUrl);
    if (reportUrl) URL.revokeObjectURL(reportUrl);
    activeCalculators.delete(el);
  };
  activeCalculators.set(el, cleanup);
  updatePrice();
  loadFile(sample, true);
  return cleanup;
}
