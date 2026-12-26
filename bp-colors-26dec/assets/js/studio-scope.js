/* One feature selection is shared by the three format panels and the brief. */
(() => {
  'use strict';
  const planner = document.querySelector('[data-scope-planner]');
  if (!planner) return;
  const choices = planner.querySelector('.studio-services__choices');
  const reset = planner.querySelector('[data-scope-reset]');
  const buttons = [...planner.querySelectorAll('[data-scope-need]')];
  const summaries = [...planner.querySelectorAll('[data-scope-summary]')]
    .map(node => ({ node, initial: node.textContent }));
  if (!choices || !reset || !buttons.length || !summaries.length) return;

  const phrases = new Map([
    ['каталог с ценами', 'каталогом'],
    ['форма заявки', 'формой заявки'],
    ['онлайн-запись', 'онлайн-записью'],
    ['оплата на сайте', 'оплатой на сайте'],
    ['калькулятор', 'калькулятором'],
    ['кабинет владельца', 'кабинетом владельца']
  ]);
  const names = buttons.map(button => button.dataset.scopeNeed);
  const questions = new Map([
    ['каталог с ценами','Сколько позиций в каталоге и есть ли таблица с ценами?'],
    ['форма заявки','Куда должны приходить заявки?'],
    ['онлайн-запись','Где вы ведёте расписание для записи клиентов?'],
    ['оплата на сайте','Какой платёжный сервис планируете подключить?'],
    ['калькулятор','Какие параметры меняют сумму в калькуляторе?'],
    ['кабинет владельца','Что будете менять сами и кому нужен доступ в кабинет?']
  ]);
  const notes = [...planner.querySelectorAll('[data-estimate-items]')];
  const chosen = new Set();

  function render() {
    const selected = names.filter(name => chosen.has(name));
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(chosen.has(names[i]))));
    reset.disabled = !selected.length;
    const useCase = selected.every(name => phrases.has(name));
    const words = useCase ? selected.map(name => phrases.get(name)) : selected;
    const list = words.length > 1 ? words.slice(0, -1).join(', ') + ' и ' + words[words.length - 1] : words[0];
    for (const {node, initial} of summaries) {
      const text = list ? (useCase ? 'с ' : 'плюс ') + list + '.' : initial;
      if (node.textContent !== text) node.textContent = text;
    }
    for (const list of notes) {
      const lines = selected.filter(name => questions.has(name)).map(name => {
        const li = document.createElement('li');
        li.textContent = questions.get(name);
        return li;
      });
      list.replaceChildren(...lines);
      list.hidden = !lines.length;
    }
    return selected;
  }

  function publish() {
    document.dispatchEvent(new CustomEvent('bp:plan', { detail: render() }));
  }
  buttons.forEach((button, i) => {
    button.addEventListener('click', () => {
      if (chosen.has(names[i])) chosen.delete(names[i]);
      else chosen.add(names[i]);
      publish();
    });
  });
  reset.addEventListener('click', () => {
    if (document.activeElement === reset) buttons[0].focus({ preventScroll: true });
    chosen.clear();
    publish();
  });
  document.addEventListener('bp:needs', event => {
    if (!Array.isArray(event.detail)) return;
    chosen.clear();
    for (const name of names) if (event.detail.includes(name)) chosen.add(name);
    render();
  });
  choices.hidden = false;
})();
