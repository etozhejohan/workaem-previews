const DAY = 86_400_000;
const weekdays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const dateFormat = options => new Intl.DateTimeFormat('ru-RU', { timeZone: 'UTC', ...options });
const displayDay = dateFormat({ day: 'numeric', month: 'long', weekday: 'long' });
const displayDate = dateFormat({ day: 'numeric', month: 'long' });
const kazanClock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Moscow', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
});
const activeMounts = new WeakMap();

function nowInKazan() {
  const parts = Object.fromEntries(kazanClock.formatToParts(new Date()).map(({ type, value }) => [type, value]));
  return { date: Date.UTC(+parts.year, +parts.month - 1, +parts.day), time: parts.hour + ':' + parts.minute };
}

function isoDay(date) {
  return (new Date(date).getUTCDay() + 6) % 7 + 1;
}

function startOfWeek(date) {
  return date - (isoDay(date) - 1) * DAY;
}

function weekRange(date) {
  const end = new Date(date + 6 * DAY);
  const start = new Date(date);
  if (start.getUTCFullYear() !== end.getUTCFullYear()) {
    return displayDate.format(start) + ' ' + start.getUTCFullYear() + ' — ' + displayDate.format(end) + ' ' + end.getUTCFullYear();
  }
  const first = start.getUTCMonth() === end.getUTCMonth() ? start.getUTCDate() : displayDate.format(start);
  return first + ' — ' + displayDate.format(end) + ' ' + end.getUTCFullYear();
}

function node(tag, className = '', text = '') {
  const el = document.createElement(tag);
  if (className) el.className = className;
  el.textContent = text;
  return el;
}

function makeButton(className, label, name = label) {
  const btn = node('button', className, label);
  btn.type = 'button';
  btn.setAttribute('aria-label', name);
  return btn;
}

function trainerLink(base, message) {
  try {
    const url = new URL(base);
    if (url.protocol !== 'https:' || !['t.me', 'telegram.me'].includes(url.hostname) || !/^\/[A-Za-z0-9_]+\/?$/.test(url.pathname)) return '';
    url.search = '';
    url.hash = '';
    url.searchParams.set('text', message);
    return url.href;
  } catch {
    return '';
  }
}

export function mountSchedule(container, data) {
  activeMounts.get(container)?.();
  const programs = new Map((data.programs || []).filter(p => p?.id && p.title).map(p => [p.id, p.title]));
  const sessions = (data.schedule || []).filter(slot => slot && programs.has(slot.programId)
    && Number.isInteger(+slot.weekday) && +slot.weekday >= 1 && +slot.weekday <= 7
    && /^([01]\d|2[0-3]):[0-5]\d$/.test(slot.time)).sort((a, b) => a.time.localeCompare(b.time));
  const sessionsByDay = weekdays.map((_, index) => sessions.filter(slot => +slot.weekday === index + 1));
  const isDemo = data.settings?.scheduleDemo !== false;
  let filter = '';
  let selected = nowInKazan().date;
  let week = startOfWeek(selected);
  let renderedFilter;
  let renderedToday;

  const wrap = node('div', 'ak-schedule');
  const intro = node('div', 'ak-schedule__intro');
  const title = node('h2', '', data.scheduleSection?.title || 'Расписание занятий');
  const summary = node('p', '', data.scheduleSection?.description || 'Выберите день и направление.');
  intro.append(title, summary);

  const board = node('div', 'ak-schedule__board');
  const toolbar = node('div', 'ak-schedule__toolbar');
  const weekGroup = node('div', 'ak-schedule__weekgroup');
  const weekName = node('p', 'ak-schedule__week');
  const prev = makeButton('ak-schedule__chevron ak-schedule__chevron--prev', '', 'Предыдущая неделя');
  const next = makeButton('ak-schedule__chevron', '', 'Следующая неделя');
  const todayButton = makeButton('ak-schedule__today-button', 'Сегодня', 'Показать расписание на сегодня');
  weekGroup.append(weekName, prev, next, todayButton);

  const selectWrap = node('label', 'ak-schedule__filter');
  const filterLabel = node('span', 'ak-schedule__sr', 'Направление занятий');
  const filterSelect = node('select', '');
  filterSelect.add(new Option('Все направления', ''));
  for (const [id, name] of programs) filterSelect.add(new Option(name, id));
  selectWrap.append(filterLabel, filterSelect);
  toolbar.append(weekGroup, selectWrap);

  const strip = node('div', 'ak-schedule__strip');
  const days = node('div', 'ak-schedule__days');
  strip.append(days);
  days.setAttribute('role', 'group');
  days.setAttribute('aria-label', 'Дни выбранной недели');
  const dayButtons = weekdays.map((day, i) => {
    const btn = makeButton('ak-schedule__day', '');
    const name = node('span', 'ak-schedule__weekday', day);
    const number = node('span', 'ak-schedule__number');
    const indicator = node('span', 'ak-schedule__dot');
    indicator.setAttribute('aria-hidden', 'true');
    btn.append(name, number, indicator);
    btn.addEventListener('click', () => selectDate(week + i * DAY));
    btn.addEventListener('keydown', event => {
      const offset = { ArrowRight: DAY, ArrowLeft: -DAY, Home: -i * DAY, End: (6 - i) * DAY }[event.key];
      if (offset === undefined) return;
      event.preventDefault();
      const target = Math.max(startOfWeek(nowInKazan().date), selected + offset);
      selectDate(target);
      dayButtons[isoDay(target) - 1].btn.focus();
    });
    days.append(btn);
    return { btn, number };
  });

  const body = node('div', 'ak-schedule__body');
  const bodyHead = node('div', 'ak-schedule__bodyhead');
  const heading = node('h3');
  const timezone = node('span', 'ak-schedule__timezone', 'Время Казани');
  bodyHead.append(heading, timezone);
  const list = node('div', 'ak-schedule__list');
  const live = node('div', 'ak-schedule__sr');
  live.setAttribute('role', 'status');
  body.append(bodyHead, list, live);
  board.append(toolbar, strip, body);
  if (isDemo) {
    board.append(node('p', 'ak-schedule__note', 'Пример расписания. Актуальное время занятий подскажет Андрей в Telegram.'));
  }
  wrap.append(intro, board);
  container.replaceChildren(wrap);

  function slotsOn(date) {
    const slots = sessionsByDay[isoDay(date) - 1];
    return filter ? slots.filter(slot => slot.programId === filter) : slots;
  }

  function closestDay(from) {
    const now = nowInKazan();
    for (let n = 0; n <= 7; n++) {
      const date = from + DAY * n;
      if (slotsOn(date).some(slot => date > now.date || (date === now.date && slot.time > now.time))) return date;
    }
    return null;
  }

  function selectDate(date) {
    const now = nowInKazan();
    const firstRender = renderedFilter === undefined;
    const filterChanged = renderedFilter !== filter;
    const calendarChanged = renderedToday !== now.date;
    if (!filterChanged && !calendarChanged && selected === date) return;
    const nextWeek = startOfWeek(date);
    const weekChanged = nextWeek !== week;
    const direction = Math.sign(date - selected);
    days.toggleAttribute('data-week-turn', weekChanged || firstRender);
    days.style.setProperty('--selected-day', isoDay(date) - 1);
    if (!firstRender) {
      list.dataset.changed = '';
      list.style.setProperty('--schedule-shift-x', direction * (weekChanged ? 18 : 10) + 'px');
      list.style.setProperty('--schedule-shift-y', direction ? '0px' : '5px');
    }
    selected = date;
    week = nextWeek;
    renderedFilter = filter;
    renderedToday = now.date;
    refresh(now, firstRender || weekChanged || calendarChanged, filterChanged);
  }

  function showSession(slot, now) {
    const name = programs.get(slot.programId);
    const row = node('article', 'ak-schedule__row');
    const timing = node('div', 'ak-schedule__timing');
    timing.append(node('strong', '', slot.time));
    if (+slot.duration > 0) timing.append(node('span', '', slot.duration + ' мин'));
    const info = node('div', 'ak-schedule__class');
    info.append(node('h4', '', name));
    if (slot.location) info.append(node('span', '', slot.location));
    row.append(timing, info);
    if (selected < now.date || (selected === now.date && slot.time <= now.time)) {
      row.append(node('span', 'ak-schedule__past', 'Время прошло'));
    } else {
      const msg = 'Здравствуйте, Андрей! Хочу уточнить занятие «' + name + '» ' + displayDate.format(selected) + ' в ' + slot.time + '.';
      const url = trainerLink(data.contact?.telegramUrl, msg);
      if (url) {
        const link = node('a', 'ak-schedule__ask', 'Уточнить в Telegram');
        link.href = url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.setAttribute('aria-label', 'Уточнить в Telegram занятие «' + name + '» в ' + slot.time + ' (откроется новая вкладка)');
        row.append(link);
      }
    }
    return row;
  }

  function refresh(now, datesChanged, filterChanged) {
    if (datesChanged) {
      weekName.textContent = weekRange(week);
      const firstWeek = week <= startOfWeek(now.date);
      prev.setAttribute('aria-disabled', String(firstWeek));
      prev.tabIndex = firstWeek ? -1 : 0;
    }
    dayButtons.forEach(({ btn, number }, i) => {
      const date = week + DAY * i;
      const chosen = date === selected;
      if (datesChanged) {
        number.textContent = String(new Date(date).getUTCDate()).padStart(2, '0');
        if (date === now.date) btn.setAttribute('aria-current', 'date');
        else btn.removeAttribute('aria-current');
      }
      if (datesChanged || filterChanged) {
        const hasSlots = slotsOn(date).length > 0;
        btn.setAttribute('aria-label', displayDay.format(date) + (hasSlots ? ', есть занятия' : ', без занятий'));
        btn.classList.toggle('has-classes', hasSlots);
      }
      if (btn.getAttribute('aria-pressed') !== String(chosen)) {
        btn.setAttribute('aria-pressed', String(chosen));
        btn.tabIndex = chosen ? 0 : -1;
      }
    });
    heading.textContent = displayDay.format(selected);
    const slots = slotsOn(selected);
    list.replaceChildren(...slots.map(slot => showSession(slot, now)));
    const allFinished = selected < now.date || (selected === now.date && slots.every(slot => slot.time <= now.time));
    if (!slots.length || allFinished) {
      const empty = node('div', 'ak-schedule__empty');
      empty.append(node('p', '', slots.length ? 'На этот день больше нет времени для записи.' : 'В этот день занятий в расписании нет.'));
      const upcoming = closestDay(Math.max(selected + DAY, now.date));
      if (upcoming !== null) {
        const button = makeButton('ak-schedule__nearest', 'Ближайшее занятие · ' + displayDate.format(upcoming));
        button.addEventListener('click', () => {
          selectDate(upcoming);
          dayButtons[isoDay(upcoming) - 1].btn.focus();
        });
        empty.append(button);
      } else {
        const program = programs.get(filter);
        const message = 'Здравствуйте! Подскажите, когда можно прийти на занятие' + (program ? ' по направлению «' + program + '»' : '') + '?';
        const href = trainerLink(data.contact?.telegramUrl, message);
        if (href) {
          const ask = node('a', 'ak-schedule__ask', 'Уточнить время у тренера');
          ask.href = href;
          ask.target = '_blank';
          ask.rel = 'noopener noreferrer';
          empty.append(ask);
        }
      }
      list.append(empty);
    }
    live.textContent = heading.textContent + '. Занятий в расписании: ' + slots.length + '.';
  }

  prev.addEventListener('click', () => {
    if (week > startOfWeek(nowInKazan().date)) selectDate(selected - 7 * DAY);
  });
  next.addEventListener('click', () => selectDate(selected + 7 * DAY));
  todayButton.addEventListener('click', () => selectDate(nowInKazan().date));
  filterSelect.addEventListener('change', () => {
    filter = filterSelect.value;
    selectDate(slotsOn(selected).length ? selected : closestDay(Math.max(selected, nowInKazan().date)) ?? selected);
  });

  function syncHash() {
    if (!window.location.hash.startsWith('#schedule?')) return;
    const id = new URLSearchParams(window.location.hash.slice('#schedule?'.length)).get('program');
    if (programs.has(id)) {
      filter = filterSelect.value = id;
      const now = nowInKazan();
      selectDate(closestDay(now.date) ?? now.date);
    }
    container.scrollIntoView({ block: 'start' });
  }

  const first = closestDay(selected);
  selectDate(first ?? selected);
  syncHash();
  window.addEventListener('hashchange', syncHash);
  const dispose = () => window.removeEventListener('hashchange', syncHash);
  activeMounts.set(container, dispose);
  return dispose;
}
