/* Вычисления изолированы от страницы и доступны тестам без браузера. */
(function () {
  'use strict';

  function estimate({ blocks, items, formulas, extras = [] }) {
    const numbers = [blocks, items, formulas].map((v, i) => {
      const n = Number(v);
      if (!/^\d+$/.test(String(v)) || n > 999 || n < (i ? 0 : 1)) {
        throw new Error('Укажите целые числа до 999. Нужен хотя бы один блок.');
      }
      return n;
    });
    const additional = [];
    if (numbers[0] > 6) additional.push('больше 6 блоков');
    if (numbers[1] > 10) additional.push('больше 10 позиций');
    if (numbers[2] > 1) additional.push('несколько формул');
    additional.push(...extras);
    return { base: 25000, additional, fixed: !additional.length };
  }

  // Не создаём DOM из чужой страницы. Даже при наличии iframe, img и script
  // разбор не создаёт запросов и не исполняет содержимое файла.
  function audit(html) {
    if (typeof html !== 'string' || html.length > 3 * 1024 * 1024) throw new Error('Нужен HTML до 3 МБ.');
    const tags = /<!--|<([a-z][\w:-]*)\b/ig;
    const attrs = /([^\s"'=<>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
    let m, h1 = 0, missingAlt = 0, images = 0, lang = false, title = false, description = false, viewport = false, recognised = false;
    while ((m = tags.exec(html))) {
      if (!m[1]) {
        const close = html.indexOf('-->', tags.lastIndex);
        if (close < 0) break;
        tags.lastIndex = close + 3;
        continue;
      }
      const name = m[1].toLowerCase();
      const start = tags.lastIndex;
      let cursor = start, quote = '';
      while (cursor < html.length) {
        const char = html[cursor];
        if (quote) { if (char === quote) quote = ''; }
        else if (char === '"' || char === "'") quote = char;
        else if (char === '>') break;
        cursor++;
      }
      tags.lastIndex = cursor + 1;
      if (cursor >= html.length) break;
      if (['script','style','textarea','title','template','noscript','iframe'].includes(name)) {
        const end = new RegExp('</' + name + '\\s*>', 'ig');
        end.lastIndex = tags.lastIndex;
        const close = end.exec(html);
        if (!close) break;
        if (name === 'title') title ||= !!html.slice(tags.lastIndex, close.index).trim();
        tags.lastIndex = end.lastIndex;
        continue;
      }
      if (!['html','meta','h1','img','body','head'].includes(name)) continue;
      recognised = true;
      const a = Object.create(null);
      for (const pair of html.slice(start, cursor).matchAll(attrs)) {
        a[pair[1].toLowerCase()] = (pair[2] ?? pair[3] ?? pair[4] ?? '').trim();
      }
      if (name === 'html') lang = !!a.lang;
      if (name === 'meta') {
        if (a.name?.toLowerCase() === 'description') description ||= !!a.content;
        if (a.name?.toLowerCase() === 'viewport') viewport ||= /width\s*=\s*device-width/i.test(a.content || '');
      }
      if (name === 'h1') h1++;
      if (name === 'img') { images++; if (!('alt' in a)) missingAlt++; }
    }
    if (!recognised) throw new Error('Не удалось прочитать HTML. Сохраните страницу в кодировке UTF-8.');
    const checks = [
      ['Название вкладки', title, 'Добавьте в title название услуги и компании.'],
      ['Описание для поиска', description, 'Заполните meta description. Укажите, что найдёт клиент на странице.'],
      ['Ширина экрана', viewport, 'В meta viewport укажите width=device-width и проверьте страницу на телефоне.'],
      ['Основной заголовок H1', h1 === 1, h1 ? 'Найдено заголовков H1 — ' + h1 + '. Для разделов используйте H2.' : 'Добавьте H1 с названием услуги.'],
      ['Язык страницы', lang, 'Укажите язык текста в атрибуте lang тега html.'],
      ['Атрибут alt у изображений', !missingAlt, 'Без alt — ' + missingAlt + ' из ' + images + '. Опишите значимые фото, для декора оставьте alt пустым.']
    ].map(([label, ok, tip]) => ({label, ok, tip}));
    return { checks, h1, missingAlt };
  }

  function speed(json) {
    const report = json?.lighthouseResult ?? json;
    const score = report?.categories?.performance?.score;
    function metric(key) {
      const n = report?.audits?.[key]?.numericValue;
      return Number.isFinite(n) && n >= 0 ? n : null;
    }
    const values = {
      score: Number.isFinite(score) && score >= 0 && score <= 1 ? Math.round(score * 100) : null,
      lcp: metric('largest-contentful-paint'), cls: metric('cumulative-layout-shift'), tbt: metric('total-blocking-time')
    };
    if (Object.values(values).every(n => n === null)) throw new Error('Нет данных о производительности. Проверьте тип отчёта Lighthouse.');
    return values;
  }

  function compare(ours, theirs) {
    const result = { ours: 0, theirs: 0, known: 0, gaps: [] };
    ours.forEach((value, i) => {
      if (![0, 1].includes(value) || ![0, 1].includes(theirs[i])) return;
      result.known++;
      result.ours += value;
      result.theirs += theirs[i];
      if (!value && theirs[i]) result.gaps.push(i);
    });
    return result;
  }

  function makeBrief({company, task, features = [], materials = '', comment = ''}) {
    if (!company?.trim() || !task?.trim()) throw new Error('Укажите бизнес и главную задачу сайта.');
    return [
      'Техническое задание на сайт', 'Бизнес и аудитория\n' + company.trim(), 'Задача\n' + task.trim(),
      'Функции\n' + (features.map(f => f.trim()).filter(Boolean).join('\n') || 'Обсудить с разработчиком'),
      'Материалы\n' + (materials.trim() || 'Уточнить до начала работы'),
      'Пожелания и сроки\n' + (comment.trim() || 'По согласованию'),
      'Проверка перед сдачей\nПройти путь клиента на телефоне и компьютере. Проверить цены, ссылки и получение тестовой заявки.'
    ].join('\n\n');
  }

  function pick(sector, goal) {
    const advice = {
      rental: {
        price: 'Показать тариф за сутки. Умножить его на срок проката и отдельно указать залог.',
        choice: 'Сравнить модели по назначению, размеру и комплектации. Показать, что входит в аренду.',
        request: 'Передать в заявку модель, дату и срок проката. Наличие подтвердит сотрудник.'
      },
      studio: {
        price: 'Показать прайс по мастерам, длительность процедуры и стоимость дополнительных услуг.',
        choice: 'Объединить примеры работ, описание процедуры и имя мастера в одной карточке.',
        request: 'Дать выбрать услугу, мастера и желаемое время. Отправить выбор администратору для подтверждения.'
      },
      travel: {
        price: 'Посчитать стоимость поездки по числу гостей и показать, входит ли трансфер.',
        choice: 'Сопоставить маршруты по сезону, длительности и нагрузке. Показать остановки на карте.',
        request: 'Добавить в заявку маршрут, дату и число участников. Гид подтвердит места и точку сбора.'
      },
      retail: {
        price: 'Показать цену за единицу, сумму за выбранное количество и условия доставки.',
        choice: 'Сравнить габариты, материал и наличие вариантов по фотографиям и характеристикам.',
        request: 'Передать продавцу артикул, количество и способ получения заказа.'
      },
      service: {
        price: 'Показать прайс и примеры смет. Если нужен осмотр, перечислить параметры, от которых зависит итог.',
        choice: 'Дать выбрать проблему, показать примеры похожих работ и объяснить разницу между вариантами.',
        request: 'Добавить в заявку тип работы, описание неисправности и удобное время для связи.'
      }
    };
    return advice[sector][goal];
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { estimate, audit, speed, compare, makeBrief, pick };
  if (typeof document === 'undefined') return;
  const kit = document.querySelector('#tools.kit');
  if (!kit) return;
  const one = q => kit.querySelector(q);
  const all = q => Array.from(kit.querySelectorAll(q));
  const field = name => one('[name="' + name + '"]');
  const tabs = all('[data-tool]');
  const panels = all('.kit-panel');
  function show(id, focus = false) {
    const active = panels.find(el => el.id === id) || panels[0];
    panels.forEach(el => { el.hidden = el !== active; });
    tabs.forEach(el => {
      if (el.dataset.tool === active.id) el.setAttribute('aria-current', 'location');
      else el.removeAttribute('aria-current');
    });
    if (focus) {
      active.querySelector('h2').focus({preventScroll:true});
      active.scrollIntoView({block:'start'});
    }
  }
  function openTool(id) {
    // <base href="../"> указывает на главную. Не теряем путь раздела.
    if (location.hash !== '#' + id) history.pushState(null, '', location.pathname + location.search + '#' + id);
    show(id, true);
  }
  tabs.forEach(tab => tab.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    event.stopPropagation();
    openTool(tab.dataset.tool);
  }));
  window.addEventListener('hashchange', () => show(location.hash.slice(1), !!location.hash));
  show(location.hash.slice(1));

  function quote() {
    const {price, term} = one('.kit-total').dataset;
    const link = one('[data-quote-link]');
    const total = one('.kit-total strong');
    try {
      const result = estimate({
        blocks:field('blocks').value, items:field('items').value, formulas:field('formulas').value,
        extras:all('[name="extra"]:checked').map(el => el.value.toLowerCase())
      });
      total.textContent = price;
      one('[data-quote-label]').textContent = result.fixed ? 'Сайт под ключ' : 'Базовая часть';
      one('[data-quote-term]').textContent = result.fixed ? term + ' после предоплаты и получения материалов' : 'Итог и срок уточним до начала работы';
      one('[data-quote-info]').textContent = result.fixed ?
        'Заявка в мессенджере, правки в рамках задачи и помощь после запуска входят в стоимость.' :
        'Отдельно оценим ' + result.additional.join(', ') + '.';
      link.setAttribute('href', result.fixed ? '?brief=sites&package=site#contact' : '?brief=sites#contact');
      link.firstChild.textContent = result.fixed ? 'Обсудить сайт ' : 'Уточнить стоимость ';
      link.hidden = false;
    } catch (error) {
      total.textContent = '—';
      one('[data-quote-label]').textContent = 'Проверьте данные';
      one('[data-quote-term]').textContent = error.message;
      one('[data-quote-info]').textContent = '';
      link.hidden = true;
    }
    all('[data-step]').forEach(button => {
      const input = button.parentNode.querySelector('input');
      button.disabled = input.value !== '' && (button.dataset.step === '1' ? input.valueAsNumber >= +input.max : input.valueAsNumber <= +input.min);
    });
  }
  all('[data-step]').forEach(button => button.addEventListener('click', () => {
    const input = button.parentNode.querySelector('input');
    if (button.dataset.step === '1') input.stepUp(); else input.stepDown();
    quote();
  }));
  one('#estimate').addEventListener('input', quote);
  quote();

  const brief = one('#brief-maker');
  const output = one('[data-output]');
  function advise() { one('[data-advice]').textContent = pick(field('sector').value, field('goal').value); }
  one('#picker').addEventListener('change', advise);
  advise();
  one('[data-add]').addEventListener('click', () => {
    const idea = one('[data-advice]').textContent;
    const features = field('features');
    if (!features.value.includes(idea)) features.value = [features.value, idea].filter(Boolean).join('\n');
    if (!field('company').value.trim()) field('company').value = field('sector').selectedOptions[0].text;
    one('[data-export]').hidden = true;
    openTool('brief-maker');
  });
  brief.addEventListener('input', event => { event.target.setCustomValidity(''); one('[data-export]').hidden = true; });
  one('[data-generate]').addEventListener('click', () => {
    for (const input of brief.querySelectorAll('[required]')) {
      input.setCustomValidity(input.value.trim() ? '' : 'Заполните это поле.');
      if (!input.reportValidity()) return;
    }
    output.value = makeBrief({
      company:field('company').value, task:field('task').value, features:field('features').value.split('\n'),
      materials:field('materials').value, comment:field('comment').value
    });
    one('[data-export]').hidden = false;
    output.focus();
    output.select();
  });
  one('[data-save]').addEventListener('click', () => {
    const url = URL.createObjectURL(new Blob(['\uFEFF', output.value], {type:'text/plain;charset=utf-8'}));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'BlackPromt-brief.txt';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  });

  const rows = all('[data-criterion]');
  function compareSites() {
    const values = n => rows.map(row => +row.querySelectorAll('select')[n].value);
    const { ours, theirs, known, gaps } = compare(values(0), values(1));
    const result = one('[data-comparison]');
    result.textContent = !known ? 'Выберите ответы хотя бы по одному пункту для двух сайтов.' :
      'Проверено у обоих — ' + known + '. У вас выполнено ' + ours + ', у конкурента — ' + theirs + '.';
    gaps.forEach(i => {
      const line = document.createElement('p');
      line.textContent = 'Только у конкурента · ' + rows[i].firstElementChild.textContent;
      result.append(line);
    });
  }
  one('#compare').addEventListener('change', compareSites);
  compareSites();

  function resultRow(target, name, description) {
    const row = document.createElement('p');
    const label = document.createElement('strong');
    label.textContent = name;
    row.append(label, document.createTextNode(description));
    target.append(row);
  }
  function speedReport(target, json) {
    const {score, lcp, cls, tbt} = speed(json);
    const value = (n, suffix) => n === null ? 'Нет замера' : n.toLocaleString('ru-RU') + suffix;
    resultRow(target, 'Оценка производительности', value(score, ' из 100'));
    resultRow(target, 'Появление основного содержимого · LCP', value(lcp, ' мс'));
    resultRow(target, 'Суммарное время блокировки · TBT', value(tbt, ' мс'));
    resultRow(target, 'Сдвиги элементов при загрузке · CLS', value(cls, ''));
    resultRow(target, 'Что проверить', 'Для LCP проверьте вес главного изображения. Для TBT отложите лишние скрипты, для CLS задайте размеры фото до загрузки.');
  }
  all('input[type=file]').forEach(input => input.addEventListener('change', async () => {
    const report = input.closest('.kit-panel').querySelector('[data-results]');
    report.replaceChildren();
    const file = input.files[0];
    if (!file) return;
    const isHtml = input.name === 'audit-file';
    try {
      if (file.size > (isHtml ? 3 : 15) * 1024 * 1024) throw new Error('Файл слишком большой. Выберите файл меньшего размера.');
      const text = await file.text();
      if (file !== input.files[0]) return;
      if (isHtml) {
        const {checks} = audit(text);
        checks.forEach(row => resultRow(report, row.label, row.ok ? 'Проверка пройдена' : row.tip));
      } else speedReport(report, JSON.parse(text));
    } catch (error) {
      if (file !== input.files[0]) return;
      report.textContent = error instanceof SyntaxError ? 'Не удалось прочитать JSON. Выберите отчёт Lighthouse.' : error.message;
    }
  }));
})();
