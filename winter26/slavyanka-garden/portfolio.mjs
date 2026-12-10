const plain = value => typeof value === 'string' ? value.trim() : '';

function safeUrl(value, image = false) {
  const raw = plain(value);
  if (!raw) return '';
  try {
    const url = new URL(raw, document.baseURI);
    if (url.username || url.password) return '';
    if (url.protocol === 'https:' || (url.protocol === 'http:' && url.origin === location.origin)) return url.href;
    if (image && url.protocol === 'blob:' && url.origin === location.origin) return url.href;
    if (image && /^data:image\/(?:png|jpeg|webp|avif);base64,[a-z\d+/=]+$/i.test(raw)) return raw;
  } catch { /* An incomplete link in a draft has no destination. */ }
  return '';
}

function el(tag, className = '', value = '') {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (value) node.textContent = value;
  return node;
}

function button(className, label, action) {
  const node = el('button', className, label);
  node.type = 'button';
  node.addEventListener('click', action);
  return node;
}

function keyIndex(event, index, length) {
  switch (event.key) {
    case 'ArrowLeft': return (index - 1 + length) % length;
    case 'ArrowRight': return (index + 1) % length;
    case 'Home': return 0;
    case 'End': return length - 1;
    default: return -1;
  }
}

function picture(frame, failed) {
  const img = el('img');
  img.alt = frame.alt;
  img.loading = 'lazy';
  img.decoding = 'async';
  img.addEventListener('error', () => failed(img), { once: true });
  img.src = frame.src;
  return img;
}

function normalize(raw) {
  return (Array.isArray(raw) ? raw : []).filter(p => p && typeof p === 'object').map(p => ({
    title: plain(p.title) || 'Садовый проект',
    location: plain(p.location),
    description: plain(p.description),
    source: safeUrl(p.source),
    frames: (Array.isArray(p.frames) ? p.frames : [])
      .filter(f => f && typeof f === 'object')
      .map(f => ({ src: safeUrl(f.src, true), caption: plain(f.caption), alt: plain(f.alt) || plain(f.caption) }))
      .filter(f => f.src)
  }));
}

export function mountPortfolio(root, data = {}) {
  if (!root) return;
  const projects = normalize(data.projects);
  const wrap = el('div', 'wrap pr-wrap');
  const header = el('div', 'pr-header');
  header.append(el('h2', 'pr-heading', plain(data.copy?.projectsTitle) || 'Избранные проекты'));
  const intro = plain(data.copy?.projectsIntro) || plain(data.copy?.projectIntro);
  if (intro) header.append(el('p', 'pr-intro', intro));
  wrap.append(header);
  root.classList.add('pr-section');
  root.replaceChildren(wrap);
  if (!projects.length) {
    wrap.append(el('p', 'pr-empty', 'Скоро здесь появятся проекты.'));
    return;
  }

  let projectIndex = 0;
  let frameIndex = 0;
  const projectChooser = el('div', 'pr-projects');
  projectChooser.setAttribute('role', 'group');
  projectChooser.setAttribute('aria-label', 'Выбор проекта');
  const layout = el('div', 'pr-layout');
  const figure = el('figure', 'pr-figure');
  const frameArea = el('div', 'pr-frame');
  const legend = el('figcaption', 'pr-caption');
  legend.setAttribute('aria-live', 'polite');
  figure.append(frameArea, legend);
  const details = el('div', 'pr-details');
  const projectInfo = el('div', 'pr-info');
  const thumbs = el('div', 'pr-thumbs');
  thumbs.setAttribute('role', 'group');
  thumbs.setAttribute('aria-label', 'Кадры проекта');
  details.append(projectInfo, thumbs);
  layout.append(figure, details);

  const dialog = el('dialog', 'pr-dialog');
  dialog.setAttribute('aria-label', 'Полноэкранный просмотр проекта');
  const viewer = el('div', 'pr-viewer');
  const toolbar = el('div', 'pr-viewer-head');
  const modalTitle = el('h3', 'pr-modal-title');
  const close = button('pr-close', 'Закрыть', () => dialog.close());
  close.autofocus = true;
  toolbar.append(modalTitle, close);
  const lightboxImage = el('div', 'pr-enlarged');
  const controls = el('div', 'pr-viewer-controls');
  const previous = button('pr-step', 'Назад', () => step(-1));
  const next = button('pr-step', 'Далее', () => step(1));
  const status = el('span', 'pr-viewer-status');
  status.setAttribute('aria-live', 'polite');
  controls.append(previous, status, next);
  viewer.append(toolbar, lightboxImage, controls);
  dialog.append(viewer);

  function showInDialog() {
    const project = projects[projectIndex];
    const frame = project.frames[frameIndex];
    modalTitle.textContent = project.title;
    status.textContent = [frameIndex + 1 + ' / ' + project.frames.length, frame.caption].filter(Boolean).join(' · ');
    previous.hidden = next.hidden = project.frames.length < 2;
    const img = picture(frame, i => i.replaceWith(el('p', 'pr-error', 'Не удалось загрузить изображение.')));
    img.loading = 'eager';
    lightboxImage.replaceChildren(img);
  }

  function step(offset) {
    const n = projects[projectIndex].frames.length;
    if (n > 1) chooseFrame((frameIndex + offset + n) % n);
  }

  dialog.addEventListener('keydown', event => {
    const i = keyIndex(event, frameIndex, projects[projectIndex].frames.length);
    if (i < 0) return;
    event.preventDefault();
    chooseFrame(i);
  });
  dialog.addEventListener('close', () => {
    lightboxImage.replaceChildren();
    frameArea.querySelector('.pr-open')?.focus({ preventScroll: true });
  });

  function openViewer() {
    if (dialog.open) return;
    showInDialog();
    dialog.showModal();
  }

  function chooseFrame(index) {
    frameIndex = index;
    const project = projects[projectIndex];
    const frame = project.frames[index];
    const keepFocus = frameArea.contains(document.activeElement);
    Array.from(thumbs.children).forEach((thumb, i) => thumb.setAttribute('aria-pressed', String(i === index)));
    if (!frame) {
      frameArea.replaceChildren(el('p', 'pr-empty', 'Изображения проекта появятся здесь.'));
      legend.replaceChildren();
      return;
    }
    const open = button('pr-open', '', openViewer);
    open.setAttribute('aria-label', 'Увеличить изображение' + (frame.caption ? ' — ' + frame.caption : ''));
    const isPlan = /(?:план|черт[её]ж|схема)/i.test(frame.caption) || /(?:^|[-_/])plan\./i.test(frame.src);
    open.classList.toggle('pr-drawing', isPlan);
    const img = picture(frame, i => {
      i.replaceWith(el('span', 'pr-error', 'Изображение недоступно'));
      open.disabled = true;
      open.querySelector('.pr-zoom')?.remove();
    });
    const zoom = el('span', 'pr-zoom', 'Увеличить');
    open.append(img, zoom);
    frameArea.replaceChildren(open);
    if (keepFocus) open.focus({ preventScroll: true });
    legend.replaceChildren(el('span', 'pr-caption-text', frame.caption || project.title),
      el('span', 'pr-count', (index + 1) + ' / ' + project.frames.length));
    if (dialog.open) showInDialog();
  }

  function chooseProject(index) {
    projectIndex = index;
    const project = projects[index];
    Array.from(projectChooser.children).forEach((item, i) => item.setAttribute('aria-pressed', String(i === index)));
    projectInfo.replaceChildren();
    if (project.location) projectInfo.append(el('p', 'pr-location', project.location));
    projectInfo.append(el('h3', 'pr-title', project.title));
    if (project.description) projectInfo.append(el('p', 'pr-description', project.description));
    if (project.source) {
      const link = el('a', 'pr-source', 'Публикация автора');
      link.href = project.source;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      projectInfo.append(link);
    }
    thumbs.replaceChildren();
    project.frames.forEach((frame, i) => {
      const thumb = button('pr-thumb', '', () => chooseFrame(i));
      const label = frame.caption || 'Кадр ' + (i + 1);
      thumb.setAttribute('aria-label', label);
      thumb.title = label;
      const img = picture(frame, failed => failed.replaceWith(el('span', 'pr-thumb-fallback', String(i + 1))));
      img.alt = '';
      thumb.append(img);
      thumb.addEventListener('keydown', event => {
        const nextIndex = keyIndex(event, i, project.frames.length);
        if (nextIndex < 0) return;
        event.preventDefault();
        chooseFrame(nextIndex);
        thumbs.children[nextIndex].focus();
      });
      thumbs.append(thumb);
    });
    thumbs.hidden = project.frames.length < 2;
    chooseFrame(0);
  }

  projects.forEach((project, i) => {
    const tab = button('pr-project', project.title, () => chooseProject(i));
    tab.addEventListener('keydown', event => {
      const nextIndex = keyIndex(event, i, projects.length);
      if (nextIndex < 0) return;
      event.preventDefault();
      chooseProject(nextIndex);
      projectChooser.children[nextIndex].focus();
    });
    projectChooser.append(tab);
  });
  projectChooser.hidden = projects.length < 2;
  wrap.append(projectChooser, layout, dialog);
  chooseProject(0);
}
