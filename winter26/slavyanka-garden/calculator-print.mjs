let clearPrintCard;

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function detail(list, title, value) {
  const row = element('div', 'mc-paper-row');
  row.append(element('dt', '', title), element('dd', '', value));
  list.append(row);
}

/** Freeze the selected quote before the native print preview opens. */
export function printEstimate(estimate) {
  clearPrintCard?.();
  const card = element('article', 'mc-print-card');
  if (estimate.owner) card.append(element('p', 'mc-paper-owner', estimate.owner));
  card.append(element('h1', '', 'Расчёт проекта сада'), element('p', 'mc-paper-status', estimate.status));
  const summary = element('div', 'mc-paper-summary');
  summary.append(element('span', '', `Пакет ${estimate.name}`), element('strong', '', estimate.total));
  const facts = element('dl', 'mc-paper-facts');
  if (estimate.projectTitle) detail(facts, 'Проект-ориентир', estimate.projectTitle);
  detail(facts, 'Площадь', estimate.area);
  detail(facts, 'Расчёт по ставке', estimate.calculation);
  detail(facts, 'Минимальная стоимость', estimate.minimum);
  detail(facts, 'Состав пакета', estimate.description || 'Уточняется при обсуждении проекта.');
  if (estimate.source) {
    const source = element('a', '', estimate.source);
    source.href = estimate.source;
    const row = element('div', 'mc-paper-row');
    const value = element('dd');
    value.append(source);
    row.append(element('dt', '', 'Источник тарифа'), value);
    facts.append(row);
  }
  card.append(summary, facts, element('p', 'mc-paper-note', estimate.note));
  document.body.append(card);
  document.body.classList.add('mc-is-printing');
  function clear() {
    card.remove();
    document.body.classList.remove('mc-is-printing');
    window.removeEventListener('afterprint', clear);
    clearPrintCard = undefined;
  }
  clearPrintCard = clear;
  window.addEventListener('afterprint', clear, { once: true });
  try {
    window.print();
  } catch (error) {
    clear();
    throw error;
  }
}
