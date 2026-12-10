import { apiOrigin } from '../store.js';
import { initCoverage } from './coverage.js';

function element(tag, className = '', label = '') {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (label) node.textContent = label;
  return node;
}

function mediaUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return '';
  try {
    const raw = value.trim();
    const storage = new URL(apiOrigin() || location.origin, location.origin);
    const url = new URL(raw, raw.startsWith('/media/') ? storage.origin : document.baseURI);
    if (!['https:', 'http:'].includes(url.protocol)) return '';
    if (url.origin !== location.origin && (url.origin !== storage.origin || !url.pathname.startsWith('/media/'))) return '';
    return url.href;
  } catch {
    return '';
  }
}

const formats = { all: 'Все', photo: 'Фото', video: 'Видео' };

function makePoster(type) {
  const artwork = element('div', 'ak-media__art ak-media__art--' + type);
  artwork.setAttribute('aria-hidden', 'true');
  const shape = element('div', 'ak-media__sculpture');
  for (let i = 0; i < 10; i += 1) {
    const ribbon = element('i');
    ribbon.style.setProperty('--arc', String(i));
    shape.append(ribbon);
  }
  artwork.append(shape, element('span', 'ak-media__type', formats[type]));
  return artwork;
}

function openViewer(card, src, poster, trigger) {
  const dialog = element('dialog', 'ak-media-dialog');
  const title = element('h3', '', card.title || formats[card.type]);
  const close = element('button', 'ak-media-dialog__close', 'Закрыть');
  close.type = 'button';
  const header = element('div', 'ak-media-dialog__header');
  header.append(title, close);
  dialog.setAttribute('aria-label', title.textContent);
  const frame = element('div', 'ak-media-dialog__frame');
  const isVideo = card.type === 'video';
  const player = element(isVideo ? 'video' : 'img');
  if (isVideo) {
    player.controls = true;
    player.playsInline = true;
    player.preload = 'metadata';
    player.setAttribute('aria-label', title.textContent);
    if (poster) player.poster = poster;
  } else {
    player.alt = card.description || title.textContent;
  }
  player.addEventListener('error', () => {
    const status = element('p', 'ak-media-dialog__error', 'Не удалось открыть файл. Попробуйте ещё раз позже.');
    status.setAttribute('role', 'status');
    frame.replaceChildren(status);
  }, { once: true });
  player.src = src;
  frame.append(player);
  dialog.append(header, frame);
  if (card.description) dialog.append(element('p', 'ak-media-dialog__description', card.description));
  document.body.append(dialog);
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => {
    if (isVideo) {
      player.pause();
      player.removeAttribute('src');
      player.load();
    }
    dialog.remove();
    if (trigger.isConnected) trigger.focus({ preventScroll: true });
  }, { once: true });
  dialog.showModal();
  close.focus({ preventScroll: true });
}

function makeCard(card) {
  const article = element('article', 'ak-media__card');
  const src = mediaUrl(card.url);
  const poster = mediaUrl(card.poster);
  const picture = card.type === 'photo' ? src || poster : poster;
  const art = element(src ? 'button' : 'div', 'ak-media__visual');
  art.append(makePoster(card.type));
  if (picture) {
    const img = element('img', 'ak-media__thumbnail');
    img.loading = 'lazy';
    img.decoding = 'async';
    img.alt = '';
    img.addEventListener('error', () => img.remove(), { once: true });
    img.src = picture;
    art.append(img);
  }
  if (src) {
    art.type = 'button';
    art.setAttribute('aria-label', 'Открыть ' + formats[card.type].toLowerCase() + ' «' + (card.title || formats[card.type]) + '»');
    art.append(element('span', 'ak-media__action', card.type === 'video' ? 'Смотреть видео' : 'Открыть фото'));
    art.addEventListener('click', () => openViewer(card, src, poster, art));
  } else {
    art.append(element('span', 'ak-media__soon', 'Скоро'));
  }
  article.append(art, element('h3', 'ak-media__caption', card.title || formats[card.type]));
  if (card.description) article.append(element('p', 'ak-media__description', card.description));
  return article;
}

export function mountMedia(container, data) {
  if (!container) return;
  const cards = Array.isArray(data?.media) ? data.media.filter(item => item && ['photo', 'video'].includes(item.type)) : [];
  const wrapper = element('div', 'ak-media__inner');
  const heading = element('header', 'ak-media__header');
  const headingText = element('div', 'ak-media__intro');
  const title = element('h2', 'ak-media__title', data?.mediaSection?.title || 'Фото и видео');
  headingText.append(title);
  if (data?.mediaSection?.description) {
    headingText.append(element('p', 'ak-media__lead', data.mediaSection.description));
  }
  heading.append(headingText);
  const filters = element('div', 'ak-media__filters');
  filters.setAttribute('role', 'group');
  filters.setAttribute('aria-label', 'Фильтр галереи');
  const grid = element('div', 'ak-media__grid');
  const announcement = element('p', 'ak-media__sr');
  announcement.setAttribute('role', 'status');
  const buttons = new Map();
  function show(category, announce = false) {
    for (const [id, button] of buttons) button.setAttribute('aria-pressed', String(id === category));
    const items = category === 'all' ? cards : cards.filter(card => card.type === category);
    const empty = { all: 'Здесь появятся материалы с тренировок.', photo: 'Фотографий пока нет.', video: 'Видео пока нет.' };
    grid.replaceChildren(...(items.length ? items.map(makeCard) : [element('p', 'ak-media__empty', empty[category])]));
    if (announce) announcement.textContent = formats[category] + '. Материалов в подборке — ' + items.length + '.';
  }
  for (const [category, label] of Object.entries(formats)) {
    const button = element('button', 'ak-media__filter', label);
    button.type = 'button';
    button.addEventListener('click', () => show(category, true));
    filters.append(button);
    buttons.set(category, button);
  }
  if (cards.length) heading.append(filters);
  const coverage = element('div');
  initCoverage(coverage, data);
  wrapper.append(heading, grid, announcement, coverage);
  container.classList.add('ak-media');
  container.replaceChildren(wrapper);
  show('all');
}
