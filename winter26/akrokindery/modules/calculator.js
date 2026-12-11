const formatMoney = new Intl.NumberFormat('ru-RU', {
  style: 'currency',
  currency: 'RUB',
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
});
const plural = new Intl.PluralRules('ru-RU');
const visitNouns = { one: 'занятие', few: 'занятия', many: 'занятий', other: 'занятия' };
const mountedCalculators = new WeakMap();

function visitCount(count) {
  return `${count.toLocaleString('ru-RU')} ${visitNouns[plural.select(count)]}`;
}

function telegramContact(value) {
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && ['t.me', 'telegram.me'].includes(url.host) && !url.username && !url.password) {
      return url;
    }
  } catch {
    // The contact is optional while the owner is preparing the site.
  }
  return null;
}

function packLabel(rate) {
  const count = visitCount(rate.visits);
  const title = typeof rate.title === 'string' ? rate.title.trim() : '';
  return { count, title: title.toLocaleLowerCase('ru') === count ? '' : title };
}

function comparePackage(single, rate) {
  if (!single || rate.visits === 1) return null;
  // Compare amounts payable in kopecks, including zero-cost packages.
  const baseline = Math.round(single.price * 100) * rate.visits;
  const price = Math.round(rate.price * 100);
  if (!Number.isSafeInteger(baseline) || !Number.isSafeInteger(price)) return null;
  const max = Math.max(baseline, price);
  return {
    baseline: baseline / 100,
    delta: (baseline - price) / 100,
    packageScale: max ? price / max : 0,
    baselineScale: max ? baseline / max : 0,
  };
}

export function mountCalculator(container, data) {
  if (!container) return;
  const previous = mountedCalculators.get(container);
  const choice = previous?.choice();
  previous?.dispose();
  mountedCalculators.delete(container);
  const rates = (Array.isArray(data.rates) ? data.rates : []).filter(rate =>
    rate && Number.isSafeInteger(rate.visits) && rate.visits > 0 &&
    Number.isFinite(rate.price) && rate.price >= 0
  );
  const programs = (Array.isArray(data.programs) ? data.programs : []).filter(program =>
    program && rates.some(rate => rate.programId === program.id)
  );

  container.innerHTML = `
    <div class="akc-island">
      <header class="akc-heading">
        <h2 class="akc-title"></h2>
        <p class="akc-description"></p>
      </header>
      <div class="akc-body">
        <div class="akc-controls">
          <label class="akc-label">
            Направление
            <span class="akc-select-wrap"><select class="akc-select"></select></span>
          </label>
          <fieldset class="akc-packages">
            <legend>Пакет занятий</legend>
            <div class="akc-options"></div>
          </fieldset>
          <div class="akc-comparison" hidden>
            <h3>Сравнение с разовыми занятиями</h3>
            <div class="akc-row"><span>Пакет</span><strong class="akc-pack-sum"></strong></div>
            <div class="akc-track" aria-hidden="true"><i class="akc-pack-bar"></i></div>
            <div class="akc-row"><span class="akc-ref-label"></span><strong class="akc-ref-sum"></strong></div>
            <div class="akc-track" aria-hidden="true"><i class="akc-ref-bar"></i></div>
          </div>
        </div>
        <div class="akc-estimate">
          <div class="akc-receipt-head">
            <div class="akc-cost-label">Стоимость пакета</div>
            <span class="akc-receipt-mark" aria-hidden="true"></span>
          </div>
          <output class="akc-total" aria-live="off"></output>
          <p class="akc-unit"></p>
          <p class="akc-saving" hidden></p>
          <p class="akc-demo">Демонстрационные цены. Текущую стоимость уточните у тренера.</p>
          <div class="akc-action"></div>
        </div>
      </div>
      <div class="akc-empty" hidden><p>Тарифы уточняются. Тренер подскажет стоимость и поможет выбрать формат занятий.</p></div>
      <p class="akc-sr" role="status" aria-atomic="true"></p>
    </div>`;

  const find = selector => container.querySelector(selector);
  find('.akc-title').textContent = data.calculatorSection?.title || 'Калькулятор занятий';
  const description = find('.akc-description');
  description.textContent = data.calculatorSection?.description || '';
  description.hidden = !description.textContent;
  const telegram = telegramContact(data.contact?.telegramUrl);
  const contact = document.createElement('a');
  contact.className = 'akc-contact';
  contact.target = '_blank';
  contact.rel = 'noopener noreferrer';
  contact.innerHTML = `<svg aria-hidden="true" focusable="false" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M20.5 11.6a8.6 8.6 0 0 1-8.6 8.6 9 9 0 0 1-3.9-.9L3.5 21l1.5-4.3a8.6 8.6 0 1 1 15.5-5.1Z"/><path d="M8.2 11.5h.1m3.6 0h.1m3.6 0h.1" stroke-width="2.5"/></svg><span>Написать в Telegram</span>`;
  if (telegram) contact.href = telegram.href;

  if (!programs.length) {
    find('.akc-body').hidden = true;
    const empty = find('.akc-empty');
    empty.hidden = false;
    if (telegram) empty.append(contact);
    return;
  }

  const demo = data.settings?.ratesDemo !== false;
  find('.akc-demo').hidden = !demo;
  const select = find('.akc-select');
  const choices = find('.akc-options');
  const total = find('.akc-total');
  const unit = find('.akc-unit');
  const comparison = find('.akc-comparison');
  const saving = find('.akc-saving');
  const status = find('.akc-sr');
  const hasDraft = telegram && /^\/(?:[A-Za-z][A-Za-z_0-9]{0,31}|\+\d+)\/?$/.test(telegram.pathname);
  const action = find('.akc-action');
  if (telegram) {
    action.append(contact);
    if (hasDraft) {
      contact.querySelector('span').textContent = 'Обсудить пакет в Telegram';
      const hint = document.createElement('p');
      hint.className = 'akc-hint';
      hint.textContent = 'Откроется черновик с вашим выбором.';
      action.append(hint);
    }
  } else action.hidden = true;

  for (const program of programs) {
    select.add(new Option(program.title || 'Направление', program.id));
  }

  function showRate(rate, single, announce) {
    const amount = formatMoney.format(rate.price);
    const perVisit = formatMoney.format(rate.price / rate.visits);
    const name = select.selectedOptions[0].text;
    const { count, title } = packLabel(rate);
    total.textContent = amount;
    unit.textContent = `${count} · ${perVisit} за занятие`;

    const result = comparePackage(single, rate);
    comparison.hidden = !result;
    saving.hidden = !result;
    saving.textContent = '';
    if (result) {
      find('.akc-pack-sum').textContent = amount;
      find('.akc-ref-label').textContent = `${rate.visits} × ${formatMoney.format(single.price)}`;
      find('.akc-ref-sum').textContent = formatMoney.format(result.baseline);
      find('.akc-pack-bar').style.transform = `scaleX(${result.packageScale})`;
      find('.akc-ref-bar').style.transform = `scaleX(${result.baselineScale})`;
      saving.classList.toggle('is-positive', result.delta > 0);
      if (result.delta > 0) saving.textContent = `Экономия ${formatMoney.format(result.delta)}`;
      else if (result.delta < 0) saving.textContent = `Разовые занятия дешевле на ${formatMoney.format(-result.delta)}`;
      else saving.textContent = 'Стоимость совпадает с разовыми занятиями';
    }

    if (hasDraft) {
      const url = new URL(telegram);
      const selection = title ? `${title} (${count})` : count;
      const price = demo ? `На сайте указана примерная стоимость ${amount}.` : `Стоимость на сайте — ${amount}.`;
      url.searchParams.delete('profile');
      url.searchParams.set('text', `Здравствуйте! Меня интересуют занятия по направлению «${name}». Мой выбор — ${selection}. ${price} Подскажите, пожалуйста, условия и ближайшее время.`);
      contact.href = url.href;
    }

    if (announce) {
      status.textContent = `${name}. ${unit.textContent}. Стоимость пакета ${amount}. ${saving.textContent}`;
      total.classList.remove('akc-recalculate');
      if (!container.closest('[data-motion="paused"]') && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        // Restart the short CSS accent when switching quickly between packages.
        void total.offsetWidth;
        total.classList.add('akc-recalculate');
      }
    }
  }

  function showProgram(announce, preferredRate) {
    const options = rates.filter(rate => String(rate.programId) === select.value)
      .sort((a, b) => a.visits - b.visits || a.price - b.price);
    const single = options.find(rate => rate.visits === 1);
    const selected = options.find(rate => String(rate.id ?? rate.visits) === preferredRate)
      || options.find(rate => rate.visits === 4) || options[0];
    choices.replaceChildren();
    for (const rate of options) {
      const label = document.createElement('label');
      label.className = 'akc-option';
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = 'akrokindery-calculator-package';
      input.value = String(rate.id ?? rate.visits);
      input.checked = rate === selected;
      const body = document.createElement('span');
      body.className = 'akc-option-body';
      const { count, title } = packLabel(rate);
      const name = document.createElement('strong');
      name.textContent = count;
      body.append(name);
      if (title) {
        const subtitle = document.createElement('span');
        subtitle.textContent = title;
        body.append(subtitle);
      }
      const price = document.createElement('small');
      price.textContent = formatMoney.format(rate.price);
      body.append(price);
      label.append(input, body);
      choices.append(label);
      input.addEventListener('change', () => showRate(rate, single, true));
    }
    showRate(selected, single, announce);
  }

  let edited = false;
  find('.akc-controls').addEventListener('change', () => { edited = true; });
  select.addEventListener('change', () => showProgram(true));

  function scheduleProgram() {
    const prefix = '#schedule?';
    if (!location.hash.startsWith(prefix)) return null;
    return new URLSearchParams(location.hash.slice(prefix.length)).get('program');
  }
  const available = id => programs.some(program => String(program.id) === id);
  function syncScheduleProgram() {
    const id = scheduleProgram();
    if (!available(id)) return;
    if (id !== select.value) {
      select.value = id;
      edited = false;
      showProgram(false);
    }
  }

  const routed = scheduleProgram();
  if (choice?.edited && available(choice.program)) {
    select.value = choice.program;
    edited = true;
  } else if (available(routed)) select.value = routed;
  else if (choice && available(choice.program)) select.value = choice.program;
  showProgram(false, select.value === choice?.program ? choice.rate : undefined);
  window.addEventListener('hashchange', syncScheduleProgram);
  mountedCalculators.set(container, {
    choice: () => ({ program: select.value, rate: choices.querySelector(':checked')?.value, edited }),
    dispose: () => window.removeEventListener('hashchange', syncScheduleProgram),
  });
}
