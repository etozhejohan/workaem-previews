const formatMoney = new Intl.NumberFormat('ru-RU', {
  style: 'currency',
  currency: 'RUB',
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
});
const plural = new Intl.PluralRules('ru-RU');
const visitNouns = { one: 'занятие', few: 'занятия', many: 'занятий', other: 'занятия' };

function visitCount(count) {
  return `${count.toLocaleString('ru-RU')} ${visitNouns[plural.select(count)]}`;
}

function getTelegramUrl(value) {
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && ['t.me', 'telegram.me'].includes(url.hostname)) {
      return url.href;
    }
  } catch {
    // The editor can leave the contact blank until the owner adds it.
  }
  return '';
}

export function mountCalculator(container, data) {
  if (!container) return;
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
            <legend>Количество занятий</legend>
            <div class="akc-options"></div>
          </fieldset>
        </div>
        <div class="akc-estimate">
          <span class="akc-cost-label">Стоимость пакета</span>
          <output class="akc-total" aria-live="off"></output>
          <p class="akc-unit"></p>
          <p class="akc-demo">Демонстрационные цены. Текущую стоимость уточните у тренера.</p>
        </div>
      </div>
      <div class="akc-empty" hidden>Тарифы уточняются. Тренер подскажет стоимость и поможет выбрать формат занятий.</div>
      <a class="akc-contact" target="_blank" rel="noopener noreferrer">
        <svg aria-hidden="true" focusable="false" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M20.5 11.6a8.6 8.6 0 0 1-8.6 8.6 9 9 0 0 1-3.9-.9L3.5 21l1.5-4.3a8.6 8.6 0 1 1 15.5-5.1Z"/><path d="M8.2 11.5h.1m3.6 0h.1m3.6 0h.1" stroke-width="2.5"/></svg>
        Уточнить в Telegram
      </a>
      <p class="akc-sr" role="status" aria-atomic="true"></p>
    </div>`;

  const find = selector => container.querySelector(selector);
  find('.akc-title').textContent = data.calculatorSection?.title || 'Калькулятор занятий';
  const description = find('.akc-description');
  description.textContent = data.calculatorSection?.description || '';
  description.hidden = !description.textContent;

  const contact = find('.akc-contact');
  const telegramUrl = getTelegramUrl(data.contact?.telegramUrl);
  if (telegramUrl) contact.href = telegramUrl;
  else contact.hidden = true;

  if (!programs.length) {
    find('.akc-body').hidden = true;
    find('.akc-empty').hidden = false;
    return;
  }

  const demo = data.settings?.ratesDemo !== false;
  find('.akc-demo').hidden = !demo;
  const select = find('.akc-select');
  const choices = find('.akc-options');
  const total = find('.akc-total');
  const unit = find('.akc-unit');
  const status = find('.akc-sr');

  for (const program of programs) {
    select.add(new Option(program.title || 'Направление', program.id));
  }

  function showRate(rate, announce) {
    const amount = formatMoney.format(rate.price);
    const perVisit = formatMoney.format(rate.price / rate.visits);
    total.textContent = amount;
    unit.textContent = `${visitCount(rate.visits)} · ${perVisit} за занятие`;
    if (announce) {
      status.textContent = `${select.selectedOptions[0].text}. ${unit.textContent}. Стоимость пакета ${amount}.`;
      if (total.animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        total.animate([{ opacity: 0.55, transform: 'translateY(3px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 180 });
      }
    }
  }

  function showProgram(announce) {
    const options = rates.filter(rate => String(rate.programId) === select.value)
      .sort((a, b) => a.visits - b.visits);
    const selected = options.find(rate => rate.visits === 4) || options[0];
    choices.replaceChildren();
    for (const rate of options) {
      const label = document.createElement('label');
      label.className = 'akc-option';
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = 'akrokindery-calculator-package';
      input.checked = rate === selected;
      const body = document.createElement('span');
      body.className = 'akc-option-body';
      const name = document.createElement('strong');
      name.textContent = visitCount(rate.visits);
      body.append(name);
      if (rate.title && rate.title.trim().toLowerCase() !== name.textContent.toLowerCase()) {
        const subtitle = document.createElement('span');
        subtitle.textContent = rate.title;
        body.append(subtitle);
      }
      label.append(input, body);
      choices.append(label);
      input.addEventListener('change', () => showRate(rate, true));
    }
    showRate(selected, announce);
  }

  select.addEventListener('change', () => showProgram(true));
  showProgram(false);
}
