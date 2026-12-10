function element(tag, className, value) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (typeof value === 'string') node.textContent = value;
  return node;
}

function mediaUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return '';
  try {
    const url = new URL(value, document.baseURI);
    if (url.protocol === 'https:' || (url.protocol === 'blob:' && url.origin === location.origin)) return url.href;
    if (url.protocol === 'http:' && url.origin === location.origin) return url.href;
  } catch {
    return '';
  }
  return '';
}

function heading(title, intro) {
  const head = element('div', 'journal-head');
  head.append(element('h2', '', title));
  if (intro) head.append(element('p', '', intro));
  return head;
}

function cover(kind) {
  const art = element('div', 'journal-art journal-art--' + kind);
  art.setAttribute('aria-hidden', 'true');
  if (kind === 'video') {
    const fern = element('i', 'journal-fern');
    for (let n = 0; n < 7; n++) {
      const leaf = element('i');
      leaf.style.setProperty('--pos', (8 + n * 12) + '%');
      leaf.style.setProperty('--size', (25 - n * 2.4) + '%');
      fern.append(leaf);
    }
    art.append(element('i', 'journal-sun'), fern, element('i', 'journal-corners'));
  } else {
    const plan = element('i', 'journal-plan');
    plan.append(element('i', 'journal-plan-terrace'), element('i', 'journal-plan-path'));
    for (let n = 0; n < 4; n++) plan.append(element('i', 'journal-tree journal-tree--' + n));
    art.append(plan);
  }
  return art;
}

function placeholder(kind) {
  const card = element('figure', 'journal-card journal-placeholder');
  const caption = element('figcaption', 'journal-caption');
  const photo = kind === 'photo';
  caption.append(
    element('span', 'journal-type', photo ? 'Фотографии' : 'Видео'),
    element('h3', '', photo ? 'Детали в кадре' : 'Прогулка по проекту'),
    element('p', '', photo ? 'Здесь появится фотосерия.' : 'Здесь появится первый ролик.')
  );
  card.append(cover(kind), caption);
  return card;
}

function photo(src, alt) {
  const img = element('img');
  img.src = src;
  img.alt = alt;
  img.loading = 'lazy';
  img.decoding = 'async';
  return img;
}

function action(label, className, listener) {
  const button = element('button', className, label);
  button.type = 'button';
  button.addEventListener('click', listener);
  return button;
}

function viewer(items) {
  const dialog = element('dialog', 'journal-dialog');
  dialog.setAttribute('aria-label', 'Просмотр материалов');
  const bar = element('div', 'journal-dialog-bar');
  const counter = element('span');
  counter.setAttribute('aria-live', 'polite');
  const close = action('Закрыть', 'journal-close', () => dialog.close());
  close.autofocus = true;
  bar.append(counter, close);
  const stage = element('div', 'journal-stage');
  const footer = element('div', 'journal-dialog-foot');
  const text = element('div', 'journal-dialog-copy');
  const title = element('h3');
  const desc = element('p');
  text.append(title, desc);
  const controls = element('div', 'journal-navigation');
  let index = 0;
  const prev = action('Назад', '', () => show(index - 1));
  const next = action('Далее', '', () => show(index + 1));
  if (items.length > 1) controls.append(prev, next);
  footer.append(text, controls);
  dialog.append(bar, stage, footer);
  dialog.addEventListener('close', () => stage.replaceChildren());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
  dialog.addEventListener('keydown', event => {
    if (event.target.closest('video') || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'ArrowLeft' && index > 0) { event.preventDefault(); show(index - 1); }
    if (event.key === 'ArrowRight' && index + 1 < items.length) { event.preventDefault(); show(index + 1); }
  });
  function show(position) {
    index = position;
    const item = items[index];
    title.textContent = item.title;
    desc.textContent = item.description || '';
    desc.hidden = !item.description;
    counter.textContent = (index + 1) + ' / ' + items.length;
    prev.disabled = index === 0;
    next.disabled = index === items.length - 1;
    let asset;
    if (item.kind === 'video') {
      asset = element('video');
      asset.controls = true;
      asset.playsInline = true;
      asset.preload = 'metadata';
      asset.setAttribute('aria-label', item.title);
      if (item.poster) asset.poster = item.poster;
      asset.src = item.src;
    } else {
      asset = photo(item.src, item.description || item.title);
      asset.loading = 'eager';
    }
    asset.addEventListener('error', () => {
      if (stage.firstChild !== asset) return;
      const message = element('p', 'journal-error', 'Не удалось открыть файл.');
      message.setAttribute('role', 'status');
      stage.replaceChildren(message);
    }, { once: true });
    stage.replaceChildren(asset);
    if (!dialog.open) dialog.showModal();
  }
  return { dialog, show };
}

export function mountMedia(root, data = {}) {
  if (!root) return;
  root.querySelector('dialog[open]')?.close();
  const wrap = element('div', 'wrap journal-wrap');
  const grid = element('div', 'journal-grid');
  wrap.append(heading(data.copy?.mediaTitle || 'Журнал проектов', data.copy?.mediaIntro), grid);
  root.replaceChildren(wrap);
  const items = (Array.isArray(data.media) ? data.media : []).filter(item => item && ['photo', 'video'].includes(item.kind))
    .map(item => ({ ...item, title: item.title || (item.kind === 'photo' ? 'Фотография' : 'Видеоролик'), src: mediaUrl(item.src), poster: mediaUrl(item.poster) }))
    .filter(item => item.src);
  if (!items.length) {
    grid.append(placeholder('photo'), placeholder('video'));
    return;
  }
  const lightbox = viewer(items);
  wrap.append(lightbox.dialog);
  items.forEach((item, index) => {
    const card = element('article', 'journal-card');
    const open = action('', 'journal-preview', () => lightbox.show(index));
    open.setAttribute('aria-label', 'Открыть ' + (item.kind === 'photo' ? 'фотографию «' : 'ролик «') + item.title + '»');
    if (item.kind === 'photo' || item.poster) {
      const thumb = photo(item.kind === 'photo' ? item.src : item.poster, '');
      thumb.addEventListener('error', () => thumb.replaceWith(cover(item.kind)), { once: true });
      open.append(thumb);
    } else {
      open.append(cover('video'));
    }
    open.append(element('span', 'journal-open-hint', item.kind === 'photo' ? 'Увеличить' : 'Смотреть'));
    const copy = element('div', 'journal-caption');
    copy.append(element('span', 'journal-type', item.kind === 'photo' ? 'Фото' : 'Видео'), element('h3', '', item.title));
    if (item.description) copy.append(element('p', '', item.description));
    card.append(open, copy);
    grid.append(card);
  });
}

export function mountReviews(root, data = {}) {
  if (!root) return;
  const entries = (Array.isArray(data.reviews) ? data.reviews : []).filter(item => item && typeof item.text === 'string' && item.text.trim());
  root.hidden = entries.length === 0;
  root.replaceChildren();
  if (!entries.length) return;
  const wrap = element('div', 'wrap journal-reviews');
  wrap.append(heading(data.copy?.reviewsTitle || 'Отзывы'));
  const list = element('div', 'journal-quotes');
  for (const review of entries) {
    const figure = element('figure', 'journal-quote');
    figure.append(element('blockquote', '', review.text));
    if (review.name || review.project) {
      const caption = element('figcaption');
      if (review.name) caption.append(element('strong', '', review.name));
      if (review.project) caption.append(element('span', '', review.project));
      figure.append(caption);
    }
    list.append(figure);
  }
  wrap.append(list);
  root.append(wrap);
}
