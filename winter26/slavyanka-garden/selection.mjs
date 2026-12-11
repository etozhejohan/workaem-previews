import {navigateToProject, projectKeys} from './project-link.mjs?v=atelier7';
import {telegramProfile} from './contact.mjs';
import {telegramDraft} from './inquiry.mjs?v=atelier8';
import {mountSheetMotion} from './sheet-motion.mjs?v=atelier8';

function element(tag, name, text) {
  const node = document.createElement(tag);
  node.className = name;
  if (text) node.textContent = text;
  return node;
}

function button(name, text) {
  const node = element('button', name, text);
  node.type = 'button';
  return node;
}

function mark() {
  const shape = element('span', 'save-mark');
  shape.setAttribute('aria-hidden', 'true');
  return shape;
}

function animateSave(source, target) {
  if (!source.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const from = source.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  if (to.top < 0 || !to.width || from.bottom < 0 || from.top > innerHeight) return;
  const stamp = mark();
  stamp.classList.add('save-flight');
  stamp.style.left = from.left + from.width / 2 - 9 + 'px';
  stamp.style.top = from.top + from.height / 2 - 12 + 'px';
  const dx = to.left - from.left + (to.width - from.width) / 2;
  const dy = to.top - from.top + (to.height - from.height) / 2;
  document.body.append(stamp);
  const flight = stamp.animate([
    {transform:'translate(0,0) scale(.8)', opacity:0},
    {transform:'translate(' + dx * .25 + 'px,' + (dy * .33 - 14) + 'px) rotate(-12deg) scale(1.3)', opacity:1, offset:.32},
    {transform:'translate(' + dx + 'px,' + dy + 'px) scale(.45)', opacity:.25},
  ], {duration:430, easing:'cubic-bezier(.27,.65,.25,1)'});
  flight.onfinish = flight.oncancel = () => stamp.remove();
}

export function mountSelection(data, {previewMode, isDemo, inquiry, closeMenu}) {
  const trigger = document.querySelector('.selection-trigger');
  const cards = [...document.querySelectorAll('.pr-entry .pr-project')];
  if (!trigger || !cards.length) {
    if (trigger) trigger.hidden = true;
    return;
  }
  const catalog = data.projects.filter(work => work && typeof work === 'object');
  const keys = projectKeys(catalog);
  const titles = catalog.map(item => String(item.title || '').trim() || 'Проект');
  const indexes = new Map(keys.map((key, index) => [key, index]));
  const count = trigger.querySelector('.selection-count');
  const detail = document.getElementById('project-detail');
  const privateView = isDemo || previewMode;
  const telegram = privateView ? '' : telegramProfile(data.contact?.telegram);
  const storageKey = 'mv-architecture.selection.v1';
  let saved = new Set();
  function read() {
    if (privateView) return;
    try {
      const entries = JSON.parse(localStorage.getItem(storageKey) || '[]');
      if (Array.isArray(entries)) saved = new Set(entries.filter(id => indexes.has(id)));
    } catch { /* The in-memory collection also works with cookies and storage blocked. */ }
  }
  read();

  const sheet = element('dialog', 'selection-sheet');
  sheet.setAttribute('aria-labelledby', 'selection-title');
  const heading = element('div', 'selection-heading');
  const title = element('h2', '', 'Моя подборка');
  title.id = 'selection-title';
  const close = button('selection-cross');
  close.setAttribute('aria-label', 'Закрыть подборку');
  close.autofocus = true;
  heading.append(title, close);
  const list = element('div', 'selection-list');
  const empty = element('div', 'selection-empty');
  const browse = button('ink-button', 'Смотреть проекты');
  empty.append(element('p', '', 'Отмечайте закладкой проекты, которые хотите обсудить. Они появятся здесь.'), browse);
  const actions = element('div', 'selection-actions');
  const estimateBox = element('div', 'selection-estimate');
  estimateBox.hidden = data.copy.showEstimatePage === false;
  const attach = element('label', 'selection-attach');
  const include = element('input', '');
  include.type = 'checkbox';
  const estimateInfo = element('span', 'selection-quote-info');
  const estimateTitle = element('strong', '');
  const estimateNote = element('span', '');
  estimateInfo.append(estimateTitle, estimateNote);
  attach.append(include, estimateInfo);
  const edit = button('selection-estimate-edit', 'Добавить расчёт');
  estimateBox.append(attach, edit);
  const preview = element('details', 'selection-preview');
  const text = element('p', '');
  preview.append(element('summary', '', 'Текст сообщения'), text);
  const open = element('a', 'ink-button', 'Открыть в Telegram');
  open.target = '_blank';
  open.rel = 'noopener noreferrer';
  const copy = button('selection-text', 'Скопировать подборку');
  const clear = button('selection-text', 'Очистить подборку');
  const status = element('p', 'selection-status');
  status.setAttribute('role', 'status');
  const manual = element('textarea', 'selection-manual');
  manual.readOnly = true;
  manual.setAttribute('aria-label', 'Текст подборки для копирования');
  actions.append(estimateBox, preview, open, copy, clear, status, manual);
  sheet.append(heading, list, empty, actions);
  document.body.append(sheet);
  mountSheetMotion(sheet);

  let message = '';
  let latest;
  function updateMessage(state) {
    const {active, combined, attached, visited} = state;
    message = state.fromSelection;
    manual.hidden = true;
    status.textContent = '';
    attach.hidden = !active;
    include.checked = attached;
    estimateTitle.textContent = active?.summary || '';
    estimateNote.textContent = active?.caption || '';
    edit.textContent = active ? 'Изменить' : visited ? 'Продолжить расчёт' : 'Добавить расчёт';
    edit.setAttribute('aria-label', active ? 'Изменить расчёт' : edit.textContent);
    text.textContent = message;
    copy.textContent = combined ? 'Скопировать сообщение' : 'Скопировать подборку';
    open.textContent = combined ? 'В Telegram одним сообщением' : 'Открыть в Telegram';
    const href = telegramDraft(telegram, message);
    open.hidden = !href;
    if (href) open.href = href;
    else open.removeAttribute('href');
    if (telegram && message && !href) status.textContent = 'Скопируйте длинное сообщение и вставьте его в чат.';
  }
  inquiry.subscribe(state => {
    latest = state;
    if (sheet.open) updateMessage(state);
  });
  include.addEventListener('change', () => inquiry.setAttached(include.checked));
  edit.addEventListener('click', () => {
    sheet.close();
    inquiry.setAttached(true);
    const directions = new Set(latest.projects.map(project => project.category));
    const direction = !inquiry.visited && directions.size === 1 ? latest.projects[0]?.category : undefined;
    if (document.body.dataset.studio !== 'estimate') {
      document.dispatchEvent(new CustomEvent('studio:page', {detail:{page:'estimate', direction}}));
    }
    document.dispatchEvent(new Event('studio:edit-estimate'));
  });
  function renderSheet() {
    empty.hidden = Boolean(saved.size);
    list.hidden = actions.hidden = !saved.size;
    manual.hidden = true;
    status.textContent = '';
    list.replaceChildren();
    for (const id of saved) {
      const index = indexes.get(id);
      const card = cards[index];
      const row = element('div', 'selection-row');
      const link = element(card.href ? 'a' : 'button', 'selection-work');
      link.dataset.projectIndex = index;
      if (card.href) link.href = card.href;
      else link.type = 'button';
      const src = card.querySelector('.pr-cover img')?.src;
      if (src) {
        const thumb = element('img', 'selection-thumb');
        thumb.alt = '';
        thumb.src = src;
        thumb.addEventListener('error', () => thumb.remove(), {once:true});
        link.append(thumb);
      }
      link.append(element('span', '', titles[index]));
      const remove = button('selection-cross');
      remove.setAttribute('aria-label', 'Убрать из подборки — ' + titles[index]);
      remove.addEventListener('click', () => {
        const next = row.nextElementSibling || row.previousElementSibling;
        const nextIndex = next?.querySelector('.selection-work').dataset.projectIndex;
        change(index);
        const focus = [...list.children].find(item => item.firstElementChild.dataset.projectIndex === nextIndex);
        (focus?.lastElementChild || browse).focus();
      });
      link.addEventListener('click', event => {
        if (event.ctrlKey || event.shiftKey || event.metaKey || event.altKey || event.button) return;
        event.preventDefault();
        sheet.close();
        navigateToProject(catalog, index);
      });
      row.append(link, remove);
      list.append(row);
    }
  }

  function updateButton(control, index) {
    const present = saved.has(keys[index]);
    control.dataset.saveProject = index;
    control.setAttribute('aria-pressed', String(present));
    control.setAttribute('aria-label', 'В подборку — ' + titles[index]);
    control.title = present ? 'Убрать из подборки' : 'Добавить в подборку';
  }
  function saveButton() {
    const control = button('save-project');
    control.append(mark());
    control.addEventListener('click', () => change(Number(control.dataset.saveProject), control));
    return control;
  }
  const controls = cards.map((card, index) => {
    const control = saveButton();
    card.after(control);
    updateButton(control, index);
    return control;
  });
  const current = saveButton();
  detail.querySelector('.pr-project-actions').append(current);
  const syncCurrent = () => updateButton(current, Number(detail.dataset.projectIndex));
  document.addEventListener('studio:project-selected', syncCurrent);
  function refresh() {
    count.textContent = saved.size;
    count.hidden = !saved.size;
    trigger.classList.toggle('has-selection', saved.size > 0);
    trigger.setAttribute('aria-label', 'Моя подборка, сохранено ' + saved.size);
    syncCurrent();
    inquiry.setProjects([...saved].map(key => {
      const index = indexes.get(key);
      return {
        index, title:titles[index], category:catalog[index].category,
        href:privateView ? '' : cards[index].href,
        image:cards[index].querySelector('.pr-cover img')?.src,
      };
    }));
    if (sheet.open) renderSheet();
  }
  function change(index, source) {
    if (index == null) saved.clear();
    else if (saved.has(keys[index])) saved.delete(keys[index]);
    else {
      if (!keys[index]) return;
      saved.add(keys[index]);
      if (source) animateSave(source, trigger);
    }
    if (!privateView) {
      try {
        if (saved.size) localStorage.setItem(storageKey, JSON.stringify([...saved]));
        else localStorage.removeItem(storageKey);
      } catch { /* Storage is optional. */ }
    }
    if (index == null) controls.forEach(updateButton);
    else updateButton(controls[index], index);
    refresh();
  }
  if (!privateView) window.addEventListener('storage', event => {
    if (event.key && event.key !== storageKey) return;
    read();
    controls.forEach(updateButton);
    refresh();
  });
  trigger.disabled = false;
  refresh();
  function showSheet() {
    if (sheet.open) return;
    closeMenu();
    preview.open = false;
    renderSheet();
    updateMessage(latest);
    sheet.showModal();
    sheet.scrollTop = list.scrollTop = 0;
  }
  trigger.addEventListener('click', showSheet);
  document.addEventListener('studio:review-selection', showSheet);
  close.addEventListener('click', () => sheet.close());
  sheet.addEventListener('click', event => {
    if (event.target !== sheet) return;
    const rect = sheet.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientY < rect.top || event.clientY > rect.bottom || event.clientX > rect.right) sheet.close();
  });
  document.addEventListener('studio:route', () => { if (sheet.open) sheet.close(); });
  browse.addEventListener('click', () => {
    sheet.close();
    document.dispatchEvent(new CustomEvent('studio:page', {detail:{page:'projects'}}));
  });
  clear.addEventListener('click', () => { change(); browse.focus(); });
  copy.addEventListener('click', async () => {
    const text = message;
    try {
      await navigator.clipboard.writeText(text);
      if (message === text) status.textContent = latest.combined ? 'Сообщение скопировано' : 'Подборка скопирована';
    } catch {
      if (!sheet.open || message !== text) return;
      manual.hidden = false;
      manual.value = text;
      manual.select();
      status.textContent = 'Скопируйте выделенный текст';
    }
  });
}
