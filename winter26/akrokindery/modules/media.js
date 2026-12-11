import { apiOrigin } from '../store.js?v=dojo1';
import { initCoverage } from './coverage.js?v=dojo1';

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

export function openViewer(card, src, poster, trigger, playOnOpen = false) {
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
  if (isVideo && playOnOpen) {
    player.play().catch(() => { /* The native play control remains available. */ });
  }
  close.focus({ preventScroll: true });
}

function makeCard(card, src) {
  const article = element('article', 'ak-media__card');
  const poster = mediaUrl(card.poster);
  const picture = card.type === 'photo' ? src : poster;
  const art = element('button', 'ak-media__visual');
  art.type = 'button';
  art.setAttribute('aria-label', 'Открыть ' + formats[card.type].toLowerCase() + ' «' + (card.title || formats[card.type]) + '»');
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
  art.append(element('span', 'ak-media__action', card.type === 'video' ? 'Смотреть видео' : 'Открыть фото'));
  art.addEventListener('click', () => openViewer(card, src, poster, art));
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
  const entries = [];
  for (const card of cards) {
    const src = mediaUrl(card.url);
    if (src) entries.push({ type: card.type, node: makeCard(card, src) });
  }
  const categories = Object.keys(formats);
  const activeAnimations = new Set();
  let visible = [];
  let current = null;
  grid.append(...entries.map(entry => entry.node));
  function show(category, announce = false) {
    if (current === category) return;
    const direction = Math.sign(categories.indexOf(category) - categories.indexOf(current));
    const motion = current !== null && typeof grid.animate === 'function'
      && !grid.closest('[data-motion="paused"]') && matchMedia('(prefers-reduced-motion: no-preference)').matches;
    const oldPositions = new Map();
    // Animate the leading cards near the controls, even in a large collection.
    if (motion) for (const { node } of visible.slice(0, 8)) oldPositions.set(node, node.getBoundingClientRect());
    for (const animation of activeAnimations) animation.cancel();
    activeAnimations.clear();

    buttons.get(current)?.setAttribute('aria-pressed', 'false');
    buttons.get(category).setAttribute('aria-pressed', 'true');
    current = category;
    visible = category === 'all' ? entries : entries.filter(entry => entry.type === category);
    for (const entry of entries) {
      const hide = category !== 'all' && entry.type !== category;
      if (entry.node.hidden !== hide) entry.node.hidden = hide;
    }
    if (announce) announcement.textContent = formats[category] + '. Материалов в подборке — ' + visible.length + '.';

    if (!motion) return;
    const moving = visible.slice(0, 8).map(({ node }) => ({ node, rect: node.getBoundingClientRect() }));
    for (const { node, rect } of moving) {
      if (rect.top >= window.innerHeight || rect.bottom <= 0) continue;
      const old = oldPositions.get(node);
      const dx = old ? Math.max(-28, Math.min(28, old.left - rect.left)) : direction * 12;
      const dy = old ? Math.max(-20, Math.min(20, old.top - rect.top)) : 3;
      if (Math.abs(dx) + Math.abs(dy) < 1) continue;
      const animation = node.animate([{ translate: dx + 'px ' + dy + 'px' }, { translate: '0px 0px' }],
        { duration: 185, easing: 'cubic-bezier(.2,.8,.2,1)' });
      activeAnimations.add(animation);
      animation.onfinish = () => activeAnimations.delete(animation);
    }
  }
  if (new Set(entries.map(entry => entry.type)).size > 1) {
    for (const [category, label] of Object.entries(formats)) {
      const button = element('button', 'ak-media__filter', label);
      button.type = 'button';
      button.setAttribute('aria-pressed', 'false');
      button.addEventListener('click', () => show(category, true));
      filters.append(button);
      buttons.set(category, button);
    }
    heading.append(filters);
    show('all');
  }
  const coverage = element('div');
  initCoverage(coverage, data);
  wrapper.append(heading);
  if (entries.length) wrapper.append(grid, announcement);
  if (!coverage.hidden) wrapper.append(coverage);
  if (!entries.length) {
    wrapper.append(element('p', 'ak-media__empty', 'Здесь появятся новые фото и видео из зала.'));
  }
  container.classList.add('ak-media');
  container.replaceChildren(wrapper);
}
