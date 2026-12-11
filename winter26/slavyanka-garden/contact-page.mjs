import {telegramProfile} from './contact.mjs';
import {isVideoFrame} from './project-media.mjs?v=atelier5';
import {checklistCopy} from './checklist-copy.mjs?v=atelier7';

export const contactDefaults = {
  contactChecklistTitle: 'Что приложить',
  contactHouseTips: 'План участка с границами и въездом.\nФотографии участка со стороны улицы и из сада.\nПара примеров домов, которые вам нравятся.',
  contactInteriorTips: 'План квартиры с размерами комнат.\nСнимки каждой комнаты от входа и от окна.\nФотографии мебели, которую хотите оставить.',
  contactGardenTips: 'План участка с домом и постройками.\nОбщие виды сада с разных сторон.\nСнимки деревьев и посадок, которые хотите сохранить.',
};

function node(tag, name, text) {
  const element = document.createElement(tag);
  if (name) element.className = name;
  if (text) element.textContent = text;
  return element;
}

function contactPhoto(projects) {
  const photos = [];
  for (const project of Array.isArray(projects) ? projects : []) {
    for (const frame of Array.isArray(project?.frames) ? project.frames : []) {
      if (!frame?.src || isVideoFrame(frame) || frame.kind === 'plan') continue;
      if (!frame.kind && /(?:план участка|черт[ёе]ж|генплан)/i.test(frame.caption)) continue;
      let url;
      try { url = new URL(frame.src, document.baseURI); } catch { continue; }
      if (url.username || url.password) continue;
      if (url.protocol !== 'https:' && !(url.origin === location.origin && ['http:', 'blob:'].includes(url.protocol))) continue;
      if (/\/(?:case-frame|case-timber|case-interior)\.webp$/i.test(url.pathname)) continue;
      photos.push({ src: url.href, project: project.title, caption: frame.caption, alt: frame.alt });
    }
  }
  if (!photos.length) return null;
  const figure = node('figure', 'contact-view');
  const crop = node('div', 'contact-view-crop');
  const image = node('img');
  image.loading = 'lazy';
  image.decoding = 'async';
  const caption = node('figcaption', 'contact-view-caption');
  crop.append(image);
  figure.append(crop, caption);
  let index = 0;
  function show() {
    const photo = photos[index++];
    if (!photo) {
      figure.remove();
      return;
    }
    image.alt = photo.alt || photo.caption || photo.project || '';
    caption.textContent = [photo.project, photo.caption].filter(Boolean).join(' · ');
    caption.hidden = !caption.textContent;
    image.src = photo.src;
  }
  image.addEventListener('error', show);
  show();
  return figure;
}

function messenger(action, telegram) {
  const box = node('div', 'contact-links');
  box.append(action);
  if (!telegram) {
    action.hidden = true;
    action.removeAttribute('href');
    box.append(node('p', 'contact-unavailable', 'Контакт для связи пока не указан.'));
    return box;
  }
  const handle = '@' + new URL(telegram).pathname.slice(1);
  action.href = telegram;
  action.hidden = !action.textContent.trim();
  const button = node('button', 'contact-copy');
  button.type = 'button';
  const username = node('span', 'contact-handle', handle);
  const icon = node('span', 'contact-copy-icon');
  icon.setAttribute('aria-hidden', 'true');
  button.append(username, icon);
  button.setAttribute('aria-label', 'Скопировать имя пользователя ' + handle);
  button.title = 'Скопировать имя пользователя';
  const status = node('span', 'contact-feedback');
  status.setAttribute('role', 'status');
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(handle);
      status.textContent = 'Имя пользователя скопировано.';
      button.classList.add('contact-copied');
    } catch {
      const range = document.createRange();
      range.selectNodeContents(username);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      button.classList.remove('contact-copied');
      status.textContent = 'Скопируйте выделенное имя через меню браузера.';
    }
  });
  box.append(button, status);
  return box;
}

function checklist(copy, profile) {
  const entries = [
    ['architectureTitle', 'Архитектура дома', 'Дом', 'contactHouseTips'],
    ['interiorTitle', 'Интерьер', 'Интерьер', 'contactInteriorTips'],
    ['landscapeTitle', 'Ландшафт участка', 'Сад', 'contactGardenTips'],
  ].map(([key, defaultTitle, short, field]) => {
    const title = (profile[key] ?? defaultTitle).trim();
    const items = (copy[field] ?? contactDefaults[field]).split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    return { label: title === defaultTitle ? short : title, items };
  }).filter(entry => entry.label && entry.items.length);
  if (!entries.length) return null;
  const section = node('div', 'wrap contact-checklist');
  const head = node('div', 'contact-check-head');
  const title = (copy.contactChecklistTitle ?? contactDefaults.contactChecklistTitle).trim();
  if (title) head.append(node('h2', 'contact-check-title', title));
  const selector = node('div', 'contact-directions');
  selector.setAttribute('role', 'group');
  selector.setAttribute('aria-label', 'Направление проекта');
  const list = node('ul', 'contact-documents');
  list.setAttribute('aria-live', 'polite');
  list.setAttribute('aria-atomic', 'true');
  const panel = node('div', 'contact-materials');
  const clipboard = checklistCopy();
  panel.append(list, clipboard.control);
  let current = -1;
  const buttons = entries.map((entry, index) => {
    const button = node('button', 'contact-direction', entry.label);
    button.type = 'button';
    button.addEventListener('click', () => select(index));
    selector.append(button);
    return button;
  });
  function select(index) {
    if (index === current) return;
    list.style.setProperty('--document-offset', index < current ? '-.65rem' : '.65rem');
    current = index;
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
    const {label, items} = entries[index];
    list.replaceChildren(...items.map(tip => node('li', '', tip)));
    clipboard.update(title, label, items.map(tip => '• ' + tip));
  }
  select(0);
  head.append(selector);
  section.append(head, panel);
  return section;
}

export function mountContactPage(root, data = {}) {
  if (!root) return;
  const inner = root.querySelector('.contact-inner');
  const title = root.querySelector('#contact-title');
  const intro = root.querySelector('#contact-intro');
  const action = root.querySelector('#contact-action');
  if (!inner || !title || !intro || !action) return;
  const telegram = telegramProfile(data.contact?.telegram);
  const copy = data.copy || {};
  root.classList.add('contact-page');
  const text = node('div', 'contact-letter');
  if (copy.contactTitle != null) title.textContent = copy.contactTitle;
  if (copy.contactIntro != null) intro.textContent = copy.contactIntro;
  if (copy.contactAction != null) action.textContent = copy.contactAction;
  title.hidden = !title.textContent.trim();
  title.classList.toggle('contact-stop', !/[.?!…:]$/.test(title.textContent.trim()));
  intro.hidden = !intro.textContent.trim();
  text.append(title, intro, messenger(action, telegram));
  const details = node('dl', 'contact-details');
  for (const [label, value] of [['Адрес исполнителя', data.legal?.address], ['Часы работы', data.legal?.hours]]) {
    if (typeof value !== 'string' || !value.trim()) continue;
    const row = node('div');
    row.append(node('dt', '', label), node('dd', '', value.trim()));
    details.append(row);
  }
  if (details.children.length) text.append(details);
  inner.replaceChildren(text);
  const photo = contactPhoto(data.projects);
  if (photo) inner.append(photo);
  root.replaceChildren(inner);
  const tips = checklist(copy, data.profile || {});
  if (tips) root.append(tips);
  root.hidden = false;
}
