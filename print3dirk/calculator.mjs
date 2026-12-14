import { analyzeModel, MODEL_FORMATS } from './model.mjs';
import { defaultPricing, estimate } from './pricing.mjs';
import { createViewer } from './viewer.mjs';
import { defaultEditorial } from './editorial.mjs';

const activeCalculators = new WeakMap();
const numbers = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 });
const millimeters = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 3 });
const prices = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });
const linePrices = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
// These are limits for the online estimate, not the dimensions of a specific machine.
const largePartMm = 300;
const quoteLimitMm = 1000;
const supportedExtensions = Object.keys(MODEL_FORMATS);
const formatList = supportedExtensions.map(extension => extension.toUpperCase()).join(' / ');
const supportsStep = Object.hasOwn(MODEL_FORMATS, 'step') || Object.hasOwn(MODEL_FORMATS, 'stp');
const cadExportTip = supportsStep
  ? 'Экспортируйте деталь в STEP или в STL с единицами «миллиметры».'
  : 'Экспортируйте деталь в STL с единицами «миллиметры» или в 3MF.';
const cadExtensions = new Set(['step','stp','iges','igs','x_t','x_b','sldprt','sldasm','f3d','f3z','fcstd','ipt','iam','3dm','sat','catpart','catproduct','dwg','dxf','prt']);
const bedReview = 'В демоверсии автоматический расчёт доступен до 1000 мм по каждой оси. Проверьте единицы или запросите индивидуальную оценку.';
let calculatorNumber = 0;

function formatLimits() {
  const grouped = new Map();
  for (const [extension, { maxBytes }] of Object.entries(MODEL_FORMATS)) {
    if (!grouped.has(maxBytes)) grouped.set(maxBytes, []);
    grouped.get(maxBytes).push(extension.toUpperCase());
  }
  return Array.from(grouped, ([bytes, names]) =>
    names.join(', ') + ' — до ' + numbers.format(bytes / 1024 ** 2) + ' МиБ').join('. ') + '.';
}

function unsupportedHint(extension) {
  if (cadExtensions.has(extension)) {
    return 'Для этого CAD-формата нужен экспорт. ' + cadExportTip + ' Исходный файл также можно обсудить с мастером.';
  }
  return 'Для автоматического расчёта выберите ' + formatList + '. Если у вас другой формат, исходный файл можно обсудить с мастером.';
}

function formatDimension(value) {
  if (value > 0 && value < 0.001) return '< 0,001';
  return millimeters.format(value);
}

function convertedModel(source, factor) {
  if (factor === 1) return source;
  const scalePart = part => ({
    ...part, volumeCm3: part.volumeCm3 * factor ** 3, areaCm2: part.areaCm2 * factor ** 2,
  });
  // The viewer fits an arbitrary model into the same viewport. Reuse its mesh.
  return {
    ...scalePart(source),
    dimensions: Array.from(source.dimensions, value => value * factor),
    parts: source.parts?.map(scalePart),
  };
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

// Shared between mounts. Only our public sample is cached, never local uploads.
let exampleTask;
async function prepareExample() {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);
  try {
    const response = await fetch(new URL('./assets/gear.stl', import.meta.url), {
      signal: controller.signal, credentials: 'omit', referrerPolicy: 'no-referrer'
    });
    const limit = MODEL_FORMATS.stl.maxBytes;
    if (!response.ok || Number(response.headers.get('content-length')) > limit) throw new Error();
    const blob = await response.blob();
    if (!blob.size || blob.size > limit || blob.type.startsWith('text/html')) throw new Error();
    const file = new File([blob], 'Шестерня.stl', { type: 'model/stl' });
    const parsed = await analyzeModel(file, { signal: controller.signal });
    if (parsed.reviewReason) throw new Error();
    return { file, parsed };
  } catch {
    // The local example also works offline or on hosts serving an HTML error page.
    return { file: makeExample(), parsed: null };
  } finally {
    clearTimeout(timeout);
  }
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
  let sourceModel = null;
  let selectedName = '';
  let viewerCleanup = null;
  let copyText = '';
  let copyFeedback = 0;
  let reportUrl = '';
  let isExample = false;
  let fileError = false;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let measureTimer = 0;
  let measureObserver;
  const host = document.createElement('div');
  host.className = 'vcalc';
  host.innerHTML = `
    <div class="vcalc-stage" data-c="stage">
      <div class="vcalc-bar"><h3>Модель</h3><span data-c="format"></span></div>
      <div class="vcalc-screen" data-c="drop">
        <span class="vcalc-chip" data-c="chip">Образец</span>
        <canvas data-c="canvas" aria-label="Трёхмерная модель детали"></canvas>
        <div class="vcalc-measure" data-c="measure" aria-hidden="true" hidden>
          <i class="vcalc-measure-rule"></i><span class="vcalc-measure-readout"><small>Ш × Г × В</small><b data-c="measurement"></b></span>
        </div>
        <span class="vcalc-gesture" data-c="gesture">Поверните мышью, пальцем или стрелками</span>
        <span class="vcalc-drag-label" aria-hidden="true">Отпустите файл модели</span>
      </div>
      <div class="vcalc-file"><strong data-c="file">Подготовка модели…</strong><span data-c="size" aria-live="polite">Размеры в мм</span></div>
      <label class="vcalc-units" data-c="unitRow" hidden>Единицы исходного файла
        <span class="vcalc-select"><select data-c="unit">
          <option value="1">мм</option><option value="10">см</option><option value="1000">м</option><option value="25.4">дюймы</option>
        </select></span>
      </label>
      <p class="vcalc-scale-note" role="status" data-c="scaleNote" hidden></p>
      <div class="vcalc-upload">
        <button class="vcalc-filebutton" type="button" data-c="choose" aria-describedby="${instanceId}-filehint"><i aria-hidden="true"></i>Загрузить модель</button>
        <button class="vcalc-textbutton" type="button" data-c="example">Открыть пример</button>
        <input type="file" data-c="input" hidden>
      </div>
      <button type="button" class="vcalc-jump" data-c="jump" aria-controls="${instanceId}-settings" hidden>
        <span data-c="jumpLabel"></span><strong data-c="jumpAmount"></strong><span aria-hidden="true">↓</span>
      </button>
      <p class="vcalc-status" role="status" data-c="status"></p>
      <a class="vcalc-download" data-c="fileContact" hidden>Обсудить исходный файл с мастером</a>
      <p class="vcalc-filehint" id="${instanceId}-filehint" data-c="fileHint"></p>
      <a class="vcalc-download" data-c="sampleDownload" hidden>Скачать STL образца</a>
      <details class="vcalc-filetypes"><summary>У меня другой формат или CAD-файл</summary>
        <p data-c="cadHint"></p>
        <a class="vcalc-download" data-c="cadContact">Обсудить CAD-файл</a>
      </details>
    </div>
    <div class="vcalc-settings" id="${instanceId}-settings" data-c="settings">
      <div class="vcalc-bar"><h3>Параметры печати</h3><span>FDM</span></div>
      <div class="vcalc-fields">
        <label class="vcalc-field">Материал<span class="vcalc-select"><select data-c="material"></select></span></label>
        <div class="vcalc-field"><label class="vcalc-range-label"><span>Заполнение</span><strong data-c="infillLabel">20 %</strong><input data-c="infill" type="range" min="0" max="100" step="1" value="20" aria-label="Заполнение в процентах"></label>
          <div class="vcalc-presets" role="group" aria-label="Выбрать заполнение">
            <button type="button" data-fill="10">10 %</button><button type="button" data-fill="20">20 %</button>
            <button type="button" data-fill="40">40 %</button><button type="button" data-fill="100">100 %</button>
          </div>
        </div>
        <div class="vcalc-field vcalc-quantity"><label for="${instanceId}-qty">Количество</label><span class="vcalc-stepper"><button type="button" data-c="minus" aria-label="Уменьшить количество">−</button><input id="${instanceId}-qty" data-c="qty" type="number" min="1" max="100" step="1" inputmode="numeric" required value="1"><button type="button" data-c="plus" aria-label="Увеличить количество">+</button></span></div>
      </div>
      <div class="vcalc-quote">
        <div class="vcalc-quote-label" id="${instanceId}-price" data-c="priceLabel">Ориентировочная цена за весь тираж</div>
        <output class="vcalc-total" data-c="total" aria-live="polite" aria-labelledby="${instanceId}-price">—</output>
        <p data-c="perPiece" class="vcalc-per-piece" hidden></p>
        <p data-c="oversize" class="vcalc-costnote" role="status" hidden></p>
        <div class="vcalc-stats" data-c="stats"><span>Пластик <strong data-c="mass">—</strong></span><span>Печать <strong data-c="hours">—</strong></span></div>
        <details class="vcalc-breakdown" data-c="breakdown" hidden><summary>Как рассчитана цена</summary>
          <dl><dt>Подготовка заказа</dt><dd data-c="setup"></dd><dt>Материал</dt><dd data-c="materialCost"></dd><dt>Время принтера</dt><dd data-c="machineCost"></dd></dl>
          <p class="vcalc-costnote" data-c="costnote"></p>
          <p class="vcalc-costnote" data-c="rates"></p>
        </details>
        <div class="vcalc-actions"><a data-c="telegram" class="vcalc-send" target="_blank" rel="noopener noreferrer" hidden>Обсудить в Telegram</a><button type="button" data-c="copy" class="vcalc-copy" disabled>Скопировать расчёт</button></div>
        <p class="vcalc-handoff" data-c="handoff" hidden></p>
        <a class="vcalc-download" data-c="report" hidden>Скачать расчёт в TXT</a>
        <textarea class="vcalc-copybox" data-c="fallback" rows="4" aria-label="Текст расчёта для копирования" hidden readonly></textarea>
        <span class="vcalc-message" role="status" data-c="feedback"></span>
        <p data-c="pricingDisclaimer"></p>
      </div>
    </div>`;
  el.replaceChildren(host);
  const ui = Object.fromEntries([...host.querySelectorAll('[data-c]')].map(node => [node.dataset.c, node]));
  ui.format.textContent = formatList;
  ui.input.accept = supportedExtensions.map(extension => '.' + extension).join(',');
  ui.fileHint.textContent = formatLimits() +
    ' Для STL и OBJ можно изменить единицы после загрузки. Для ' + (supportsStep ? '3MF и STEP/STP' : '3MF') +
    ' учитываются единицы файла. Файл остаётся на вашем устройстве.';
  ui.cadHint.textContent = 'Для IGES и исходников SolidWorks нужен экспорт. ' + cadExportTip +
    ' Можно передать исходник мастеру для проверки.';
  let sampleUrl = '';
  ui.pricingDisclaimer.textContent = data.editorial?.pricingDisclaimer ?? defaultEditorial.pricingDisclaimer;
  if (data.snapshotPriceNote) ui.pricingDisclaimer.append(' ' + data.snapshotPriceNote);
  const pricing = data.pricing || defaultPricing;
  for (const material of pricing.materials || []) {
    ui.material.add(new Option(material.name, material.name));
  }
  const telegram = contactUrl(data.contact?.telegram);
  for (const link of [ui.fileContact, ui.cadContact, ui.telegram]) {
    link.href = telegram?.href || '#contacts';
    if (telegram) {
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    } else {
      link.removeAttribute('target');
      link.textContent = 'Контакты мастерской';
    }
  }
  let dragDepth = 0;
  const presets = [...host.querySelectorAll('[data-fill]')];

  function clearQuote() {
    for (const node of [ui.total, ui.mass, ui.hours]) node.textContent = '—';
    copyText = '';
    ui.copy.disabled = true;
    ui.copy.textContent = 'Скопировать расчёт';
    ui.telegram.hidden = true;
    ui.telegram.removeAttribute('href');
    ui.handoff.hidden = true;
    ui.jump.hidden = true;
    ui.jumpAmount.textContent = '';
    ui.perPiece.hidden = true;
    ui.perPiece.textContent = '';
    ui.rates.textContent = '';
    ui.breakdown.hidden = true;
    ui.fallback.hidden = true;
    ui.fallback.value = '';
    for (const field of [ui.setup, ui.materialCost, ui.machineCost, ui.costnote]) field.textContent = '';
    ui.feedback.textContent = '';
    clearTimeout(copyFeedback);
    if (reportUrl) URL.revokeObjectURL(reportUrl);
    reportUrl = '';
    ui.report.hidden = true;
    ui.report.removeAttribute('href');
    ui.priceLabel.textContent = isExample ? 'Пример расчёта за весь тираж' : 'Ориентировочная цена за весь тираж';
    ui.oversize.hidden = true;
    ui.oversize.textContent = '';
    ui.total.hidden = false;
    ui.stats.hidden = false;
    ui.pricingDisclaimer.hidden = true;
  }

  function enableDiscussion(quote, reasons = []) {
    const headline = quote ? 'Предварительный расчёт 3D-печати' : 'Запрос на проверку модели';
    const details = [
      (isExample ? 'Демонстрационная модель: ' : 'Файл модели: ') + selectedName,
      'Размеры: ' + ui.size.textContent,
      ...(!ui.unitRow.hidden ? ['Единицы исходного файла: ' + ui.unit.selectedOptions[0].text] : []),
      ...(!model.reviewReason && Number.isFinite(model.volumeCm3) && model.volumeCm3 > 0
        ? ['Объём модели: ' + numbers.format(model.volumeCm3) + ' см³'] : []),
      'Материал: ' + ui.material.value + ' · заполнение ' + ui.infill.value + ' % · тираж ' + ui.qty.value + ' шт.'
    ];
    const outcome = quote ? [
      'Пластик на весь тираж: ' + ui.mass.textContent,
      'Время печати тиража: ' + ui.hours.textContent,
      'Ориентировочная стоимость тиража: ' + ui.total.textContent,
      ...(!ui.perPiece.hidden ? [ui.perPiece.textContent] : []),
      ...(!ui.scaleNote.hidden ? [ui.scaleNote.textContent] : [])
    ] : reasons;
    copyText = ['Хочу обсудить 3D-печать.', ...details, ...outcome,
      ...(quote && data.snapshotPriceNote ? [data.snapshotPriceNote] : [])].join('\n');
    const report = [
      data.brand || 'Азбука 3D', headline, new Date().toLocaleDateString('ru-RU'), '', ...details, '', ...outcome,
      ...(quote ? ['', 'Подготовка заказа: ' + ui.setup.textContent, 'Стоимость материала: ' + ui.materialCost.textContent,
        'Время принтера: ' + ui.machineCost.textContent, ui.costnote.textContent, ui.rates.textContent, '', ui.pricingDisclaimer.textContent] : []),
      ...(telegram ? ['', 'Обсудить с мастером: ' + telegram.href] : [])
    ].join('\r\n');
    reportUrl = URL.createObjectURL(new Blob(['\uFEFF', report], {type:'text/plain;charset=utf-8'}));
    ui.report.href = reportUrl;
    ui.report.download = headline + '.txt';
    ui.report.textContent = quote ? 'Скачать расчёт в TXT' : 'Скачать параметры в TXT';
    ui.report.hidden = false;
    ui.copy.disabled = false;
    ui.telegram.hidden = false;
    ui.telegram.href = telegram?.href || '#contacts';
    if (telegram) {
      // Only include the public estimate, never local file names or geometry.
      const request = [
        isExample && selectedName === 'Шестерня.stl' ? 'Здравствуйте! Хочу обсудить печать шестерни с вашего сайта.' :
        isExample ? 'Здравствуйте! Хочу обсудить пример печати с вашего сайта.' :
          quote ? 'Здравствуйте! Хочу уточнить стоимость 3D-печати.' : 'Здравствуйте! Нужна проверка модели.',
        ui.size.textContent + ', ' + ui.material.value + ', заполнение ' + ui.infill.value + ' %, ' + ui.qty.value + ' шт.',
        ...(quote ? ['Предварительная оценка на сайте — ' + ui.total.textContent + '.'] : []),
      ].join('\n');
      const url = new URL(telegram);
      url.searchParams.set('text', request);
      const withDraft = url.href.length <= 1900;
      ui.telegram.href = withDraft ? url.href : telegram.href;
      ui.handoff.textContent = withDraft
        ? 'Telegram откроет черновик с параметрами. Приложите файл вручную.'
        : 'Скопируйте параметры и приложите файл в Telegram.';
      ui.handoff.hidden = false;
    }
  }

  function updatePrice() {
    const infill = Number(ui.infill.value);
    ui.infillLabel.textContent = infill + ' %';
    ui.infill.style.setProperty('--vcalc-fill', infill + '%');
    ui.infill.setAttribute('aria-valuetext', infill + ' процентов');
    for (const button of presets) button.setAttribute('aria-pressed', String(Number(button.dataset.fill) === infill));
    const quantity = ui.qty.valueAsNumber;
    ui.minus.disabled = !Number.isFinite(quantity) || quantity <= 1;
    ui.plus.disabled = !Number.isFinite(quantity) || quantity >= 100;
    clearQuote();
    if (!model) {
      ui.priceLabel.textContent = fileError ? 'Для расчёта нужен другой файл' : 'Читаем модель…';
      ui.total.hidden = true;
      ui.stats.hidden = true;
      ui.qty.removeAttribute('aria-invalid');
      return;
    }
    const invalidQuantity = !ui.qty.validity.valid || !Number.isInteger(quantity) || quantity < 1 || quantity > 100;
    if (invalidQuantity) {
      ui.qty.setAttribute('aria-invalid', 'true');
      ui.feedback.textContent = 'Укажите целое количество от 1 до 100.';
    } else {
      ui.qty.removeAttribute('aria-invalid');
    }
    const review = [];
    if (model.reviewReason) review.push(model.reviewReason);
    const largest = Math.max(...model.dimensions);
    if (largest > quoteLimitMm + 1e-6) review.push(bedReview);
    const note = largest > largePartMm + 1e-6 && largest <= quoteLimitMm + 1e-6
      ? 'Крупная деталь. Мастер уточнит ориентацию или печать по частям.'
      : largest < 3 && !ui.unitRow.hidden ? 'Размер меньше 3 мм. Проверьте единицы исходного файла.' : '';
    ui.scaleNote.textContent = note;
    ui.scaleNote.hidden = !note;
    if (review.length) {
      ui.priceLabel.textContent = 'Нужна проверка мастера';
      ui.oversize.textContent = review.join(' ');
      ui.oversize.hidden = false;
      ui.total.hidden = true;
      ui.stats.hidden = true;
      ui.copy.textContent = 'Скопировать параметры';
      ui.jumpLabel.textContent = 'Нужна проверка мастера';
      ui.jump.hidden = false;
      if (!invalidQuantity) enableDiscussion(undefined, review);
      return;
    }
    if (invalidQuantity) {
      ui.total.hidden = true;
      ui.stats.hidden = true;
      return;
    }
    try {
      const material = ui.material.value;
      const quote = estimate(model, { material, quantity, infill }, pricing);
      const amount = prices.format(quote.total) + ' ₽';
      ui.total.textContent = amount;
      ui.jumpLabel.textContent = isExample ? 'Пример расчёта' : 'Оценка за ' + quantity + ' шт.';
      ui.jumpAmount.textContent = '≈ ' + amount;
      ui.jump.hidden = false;
      ui.perPiece.hidden = quantity < 2;
      if (quantity > 1) ui.perPiece.textContent = 'За одну деталь в партии ≈ ' + linePrices.format(quote.total / quantity) + ' ₽';
      ui.mass.textContent = (quote.massGrams > 0 && quote.massGrams < .05 ? '< 0,1' : numbers.format(quote.massGrams)) + ' г';
      ui.hours.textContent = prettyTime(quote.hours);
      for (const key of ['setup', 'materialCost', 'machineCost']) ui[key].textContent = linePrices.format(quote[key]) + ' ₽';
      ui.costnote.textContent = quote.minimumApplied
        ? 'Применена минимальная стоимость заказа — ' + linePrices.format(quote.minimum) + ' ₽.'
        : 'Итог округляется вверх до целого рубля.';
      const spec = pricing.materials.find(entry => entry.name === material);
      ui.rates.textContent = [
        spec.name + ' · ' + linePrices.format(spec.perGram) + ' ₽/г',
        linePrices.format(pricing.hourly) + ' ₽/ч',
        'стенка ' + linePrices.format(pricing.wall) + ' мм',
        'подача ' + linePrices.format(pricing.flow) + ' см³/ч',
      ].join(' · ');
      ui.breakdown.hidden = false;
      ui.pricingDisclaimer.hidden = false;
      enableDiscussion(quote);
    } catch (error) {
      ui.feedback.textContent = error.message || 'Расчёт недоступен. Проверьте параметры.';
    }
  }

  function hideMeasurement() {
    clearTimeout(measureTimer);
    measureObserver?.disconnect();
    measureObserver = undefined;
    ui.measure.hidden = true;
  }

  function showMeasurement() {
    if (reducedMotion.matches || document.hidden) return;
    const rect = ui.drop.getBoundingClientRect();
    if (rect.bottom <= 0 || rect.top >= window.innerHeight || !rect.width) return;
    ui.measurement.textContent = ui.size.textContent;
    ui.measure.hidden = false;
    if ('IntersectionObserver' in window) {
      measureObserver = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) hideMeasurement();
      });
      measureObserver.observe(ui.drop);
    }
    measureTimer = setTimeout(hideMeasurement, 1600);
  }

  listen(reducedMotion, 'change', () => { if (reducedMotion.matches) hideMeasurement(); });
  listen(document, 'visibilitychange', () => { if (document.hidden) hideMeasurement(); });
  listen(window, 'pagehide', hideMeasurement);

  function resetFile(name, example = false) {
    const version = ++generation;
    hideMeasurement();
    reading?.abort();
    reading = null;
    viewerCleanup?.();
    viewerCleanup = null;
    model = null;
    sourceModel = null;
    ui.unit.value = '1';
    ui.unitRow.hidden = true;
    ui.scaleNote.hidden = true;
    ui.scaleNote.textContent = '';
    selectedName = name;
    isExample = example;
    fileError = false;
    updatePrice();
    ui.breakdown.open = false;
    ui.drop.removeAttribute('aria-busy');
    ui.chip.textContent = example ? 'Образец' : 'Ваша модель';
    ui.file.textContent = name;
    ui.format.textContent = formatList;
    ui.size.textContent = '';
    ui.gesture.hidden = true;
    ui.canvas.hidden = true;
    ui.status.textContent = '';
    ui.status.classList.remove('vcalc-error');
    ui.fileContact.hidden = true;
    return version;
  }

  function showFileError(message, chip = 'Файл не прочитан') {
    fileError = true;
    model = null;
    ui.chip.textContent = chip;
    ui.size.textContent = '';
    ui.gesture.hidden = true;
    ui.canvas.hidden = true;
    ui.status.classList.add('vcalc-error');
    ui.status.textContent = message;
    ui.fileContact.hidden = false;
    updatePrice();
  }

  async function openExample() {
    const version = resetFile('Загружаем образец…', true);
    ui.drop.setAttribute('aria-busy', 'true');
    const { file, parsed } = await (exampleTask ??= prepareExample());
    if (signal.aborted) return;
    if (!sampleUrl) {
      sampleUrl = URL.createObjectURL(file);
      ui.sampleDownload.href = sampleUrl;
      ui.sampleDownload.download = file.name;
      ui.sampleDownload.textContent = parsed ? 'Скачать STL шестерни' : 'Скачать STL втулки';
      ui.sampleDownload.hidden = false;
    }
    // A user may already be viewing a local file when the download finishes.
    if (version === generation) loadFile(file, true, parsed);
  }

  async function loadFile(file, example = false, parsedSample = null) {
    if (!file) return;
    const version = resetFile(file.name, example);
    const extension = /\.([a-z0-9_]+)$/i.exec(file.name)?.[1].toLowerCase();
    if (!Object.hasOwn(MODEL_FORMATS, extension)) {
      showFileError(unsupportedHint(extension), cadExtensions.has(extension) ? 'Нужен экспорт из CAD' : 'Другой формат');
      return;
    }
    ui.format.textContent = extension.toUpperCase();
    if (!file.size || file.size > MODEL_FORMATS[extension].maxBytes) {
      const max = numbers.format(MODEL_FORMATS[extension].maxBytes / 1024 ** 2);
      showFileError(file.size ? 'Для ' + extension.toUpperCase() + ' предел — ' + max + ' МиБ. Сохраните упрощённую модель или обсудите исходный файл с мастером.'
        : 'Файл пуст. Экспортируйте модель заново и проверьте размер файла.');
      return;
    }
    reading = new AbortController();
    ui.drop.setAttribute('aria-busy', 'true');
    ui.status.textContent = 'Проверяем геометрию модели…';
    try {
      const parsed = parsedSample ?? await analyzeModel(file, { signal: reading.signal });
      if (version !== generation) return;
      sourceModel = model = parsed;
      ui.unitRow.hidden = example || !['obj','stl'].includes(extension);
      // Round the sample's tessellated tooth tips for display only.
      ui.size.textContent = Array.from(model.dimensions, parsedSample ? numbers.format : formatDimension).join(' × ') + ' мм';
      ui.canvas.classList.toggle('vcalc-gear', Boolean(parsedSample));
      ui.canvas.hidden = false;
      try {
        viewerCleanup = createViewer(ui.canvas, model.preview);
        ui.gesture.hidden = false;
      } catch {
        ui.canvas.hidden = true;
      }
      ui.status.textContent = ui.canvas.hidden ? 'Предпросмотр недоступен в этом браузере. Размеры модели вычислены.' : '';
      if (!example && !ui.canvas.hidden) showMeasurement();
      updatePrice();
    } catch (error) {
      if (version !== generation) return;
      showFileError(error.message || 'Не удалось прочитать модель. Экспортируйте её заново или обсудите исходный файл с мастером.');
    } finally {
      if (version === generation) {
        reading = null;
        ui.drop.removeAttribute('aria-busy');
      }
    }
  }

  listen(ui.choose, 'click', () => ui.input.click());
  listen(ui.jump, 'click', () => {
    ui.material.focus({ preventScroll: true });
    ui.settings.scrollIntoView({ block: 'start', behavior: reducedMotion.matches ? 'instant' : 'smooth' });
  });
  listen(ui.unit, 'change', () => {
    if (ui.unitRow.hidden || !sourceModel) return;
    model = convertedModel(sourceModel, Number(ui.unit.value));
    ui.size.textContent = Array.from(model.dimensions, formatDimension).join(' × ') + ' мм';
    hideMeasurement();
    if (!ui.canvas.hidden) showMeasurement();
    updatePrice();
  });
  for (const button of presets) listen(button, 'click', () => {
    ui.infill.value = button.dataset.fill;
    updatePrice();
  });
  listen(ui.input, 'change', () => { const file = ui.input.files[0]; ui.input.value = ''; loadFile(file); });
  listen(ui.example, 'click', openExample);
  listen(window, 'azbuka:gear-example', openExample);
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
      resetFile('Несколько файлов');
      showFileError('Для одного расчёта перетащите один файл ' + formatList + '.', 'Нужен один файл');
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
    const text = copyText;
    const version = generation;
    clearTimeout(copyFeedback);
    try {
      await navigator.clipboard.writeText(text);
      if (signal.aborted || generation !== version || text !== copyText) return;
      ui.feedback.textContent = 'Параметры скопированы. Их можно вставить в переписку.';
      copyFeedback = setTimeout(() => { ui.feedback.textContent = ''; }, 4500);
    } catch {
      if (signal.aborted || generation !== version || text !== copyText) return;
      ui.fallback.value = text;
      ui.fallback.hidden = false;
      ui.fallback.focus();
      ui.fallback.select();
      ui.feedback.textContent = 'Выделенный текст можно скопировать вручную.';
    }
  });
  const cleanup = () => {
    if (activeCalculators.get(el) !== cleanup) return;
    delete el.dataset.ready;
    generation++;
    hideMeasurement();
    reading?.abort();
    aborter.abort();
    clearTimeout(copyFeedback);
    viewerCleanup?.();
    if (sampleUrl) URL.revokeObjectURL(sampleUrl);
    if (reportUrl) URL.revokeObjectURL(reportUrl);
    activeCalculators.delete(el);
  };
  activeCalculators.set(el, cleanup);
  openExample();
  el.dataset.ready = 'true';
  return cleanup;
}
