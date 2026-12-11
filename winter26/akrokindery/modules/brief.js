const briefButtons = new WeakMap();
const goals = ['Познакомиться с акробатикой', 'Освоить новый элемент', 'Улучшить общую физическую подготовку', 'Подобрать цель вместе'];
const times = ['Любое время', 'Утром', 'Днём', 'Вечером'];

function make(tag, className, value) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (value) node.textContent = value;
  return node;
}

function choice(labelText, options) {
  const label = make('label', 'akb-field');
  const select = make('select', 'akb-select');
  for (const value of options) {
    const option = make('option', '', value);
    option.value = value;
    select.append(option);
  }
  label.append(make('span', 'akb-label', labelText), select);
  return { label, select };
}

function chatAddress(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || !['t.me', 'telegram.me'].includes(url.host)) return null;
    if (url.username || url.password || !/^\/(?:[A-Za-z0-9_]+|\+\d+)\/?$/.test(url.pathname)) return null;
    url.search = '';
    url.hash = '';
    return url;
  } catch {
    return null;
  }
}

export function openBrief(trigger, data, selectedProgram = '') {
  const dialog = make('dialog', 'akb-dialog');
  dialog.setAttribute('aria-labelledby', 'akb-title');
  const inner = make('div', 'akb-inner');
  const close = make('button', 'akb-close');
  close.type = 'button';
  close.setAttribute('aria-label', 'Закрыть');
  close.addEventListener('click', () => dialog.close());
  const title = make('h2', 'akb-title', 'Первое занятие');
  title.id = 'akb-title';
  const intro = make('p', 'akb-intro', 'Выберите, что вам подходит. Черновик можно изменить в Telegram перед отправкой тренеру.');
  const controls = make('div', 'akb-controls');
  const programs = (data?.programs ?? []).map(item => item?.title).filter(Boolean);
  const program = choice('Направление', ['Подобрать с тренером', ...programs]);
  if (programs.includes(selectedProgram)) program.select.value = selectedProgram;
  program.select.autofocus = true;
  const goal = choice('Цель занятия', goals);
  const timeGroup = make('fieldset', 'akb-time');
  timeGroup.append(make('legend', 'akb-label', 'Удобное время'));
  const chips = make('div', 'akb-chips');
  const timeInputs = times.map((value, i) => {
    const label = make('label', 'akb-chip');
    const input = make('input');
    input.type = 'radio';
    input.name = 'akb-time';
    input.value = value;
    input.checked = i === 0;
    label.append(input, make('span', '', value));
    chips.append(label);
    return input;
  });
  timeGroup.append(chips);
  controls.append(program.label, goal.label, timeGroup);
  const result = make('div', 'akb-result');
  const draft = make('p', 'akb-draft');
  result.append(make('p', 'akb-label', 'Ваше сообщение'), draft);
  const actions = make('div', 'akb-actions');
  const chat = make('a', 'akb-chat', 'Открыть Telegram');
  chat.target = '_blank';
  chat.rel = 'noopener noreferrer';
  const endpoint = chatAddress(data?.contact?.telegramUrl);
  if (endpoint) actions.append(chat);
  const copy = make('button', 'akb-copy', 'Скопировать');
  copy.type = 'button';
  const status = make('p', 'akb-status');
  status.setAttribute('role', 'status');
  actions.append(copy);
  function update() {
    const time = timeInputs.find(input => input.checked).value;
    draft.textContent = [
      'Здравствуйте! Хочу записаться на первое занятие.',
      'Направление — ' + program.select.value.toLocaleLowerCase('ru') + '.',
      'Цель — ' + goal.select.value.toLocaleLowerCase('ru') + '.',
      'По времени — ' + time.toLocaleLowerCase('ru') + '.',
      'Подскажите, когда можно прийти и сколько стоит занятие?',
    ].join(' ');
    if (endpoint) {
      endpoint.searchParams.set('text', draft.textContent);
      chat.href = endpoint.href;
    }
    status.textContent = endpoint ? '' : 'Ссылка на чат пока не указана. Сообщение можно скопировать.';
  }
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(draft.textContent);
      status.textContent = 'Сообщение скопировано.';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(draft);
      const selection = document.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      status.textContent = 'Текст выделен. Выберите «Копировать» в меню браузера.';
    }
  });
  controls.addEventListener('change', update);
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => {
    dialog.remove();
    const hiddenMenuTrigger = trigger.matches('#main-nav .mobile-nav-book') && !trigger.getClientRects().length;
    const returnTo = hiddenMenuTrigger ? document.getElementById('menu-toggle') : trigger;
    returnTo?.focus({ preventScroll: true });
  }, { once: true });
  inner.append(close, title, intro, controls, result, actions, status);
  dialog.append(inner);
  document.body.append(dialog);
  update();
  dialog.showModal();
}

export function initBrief(buttons, data) {
  if (!buttons) return;
  const triggers = buttons instanceof Element ? [buttons] : buttons;
  for (const trigger of triggers) {
    const previous = briefButtons.get(trigger);
    if (previous) trigger.removeEventListener('click', previous);
    const open = event => {
      event.preventDefault();
      openBrief(trigger, data);
    };
    briefButtons.set(trigger, open);
    trigger.setAttribute('aria-haspopup', 'dialog');
    trigger.addEventListener('click', open);
  }
}
