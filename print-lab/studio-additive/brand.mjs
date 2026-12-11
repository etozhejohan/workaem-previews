const rubles = new Intl.NumberFormat('ru-RU', {
  style: 'currency', currency: 'RUB', minimumFractionDigits: 0, maximumFractionDigits: 2,
});

function mountPresets(input) {
  const group = document.createElement('div');
  group.className = 'batch-presets';
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', 'Быстрый выбор тиража');
  for (const count of [1, 10, 50, 100]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.qty = String(count);
    button.textContent = count + ' шт.';
    button.addEventListener('click', () => {
      input.valueAsNumber = count;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    group.append(button);
  }
  input.closest('.vcalc-quantity').after(group);

  const comparison = document.createElement('div');
  comparison.className = 'batch-comparison';
  comparison.setAttribute('aria-live', 'polite');
  comparison.setAttribute('aria-atomic', 'true');
  const unit = document.createElement('strong');
  const singleOrder = document.createElement('span');
  comparison.append(unit, singleOrder);
  input.closest('.vcalc-settings').querySelector('[data-c="total"]').after(comparison);
  return quote => {
    for (const button of group.children) {
      button.setAttribute('aria-pressed', String(input.valueAsNumber === Number(button.dataset.qty)));
    }
    comparison.hidden = !quote || quote.quantity === 1;
    if (comparison.hidden) return;
    unit.textContent = rubles.format(quote.total / quote.quantity) + ' за штуку в тираже';
    singleOrder.textContent = 'При заказе одной детали — ' + rubles.format(quote.single);
  };
}

export function mountBrand(content) {
  let input;
  let update;
  // The calculator loads on demand. It also clears the quote while parsing a new file.
  content.onQuote = quote => {
    if (!input?.isConnected) {
      input = document.querySelector('#calculator-body [data-c="qty"]');
      if (!input) return;
      update = mountPresets(input);
    }
    update(quote);
  };
}
