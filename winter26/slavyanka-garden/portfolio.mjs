const plain = value => typeof value === 'string' ? value.trim() : '';
const selections = new WeakMap();
const categoryNames = new Map([
  ['architecture', 'Архитектура'], ['interior', 'Интерьеры'],
  ['landscape', 'Ландшафт'], ['other', 'Другое'], ['uncategorized', 'Без категории']
]);
const editorialCovers = ['case-frame.webp', 'case-interior.webp', 'case-timber.webp'];

function matchingIndex(items, previous, fields) {
  for (const field of fields) {
    if (!previous?.[field]) continue;
    const index = items.findIndex(item => item[field] === previous[field]);
    if (index >= 0 && !items.slice(index + 1).some(item => item[field] === previous[field])) return index;
  }
  return -1;
}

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

function drawing(frame) {
  if (frame.kind === 'view' || frame.kind === 'plan') return frame.kind === 'plan';
  return /(?:^|[\s·:—–(-])(?:генплан|план|черт[её]ж|схема)(?:$|[\s·:—–),.-])/i.test(frame.caption)
    || /(?:^|[-_/])plan\.(?:png|webp|jpe?g)(?:$|[?#])/i.test(frame.src);
}

function normalize(raw) {
  return (Array.isArray(raw) ? raw : []).filter(p => p && typeof p === 'object').map(p => ({
    slug: plain(p.slug),
    title: plain(p.title) || 'Проект',
    category: categoryNames.has(p.category) ? p.category : 'uncategorized',
    cover: safeUrl(p.cover, true),
    coverAlt: plain(p.coverAlt),
    location: plain(p.location),
    description: plain(p.description),
    source: safeUrl(p.source),
    frames: (Array.isArray(p.frames) ? p.frames : [])
      .filter(f => f && typeof f === 'object')
      .map(f => ({ src: safeUrl(f.src, true), caption: plain(f.caption), alt: plain(f.alt) || plain(f.caption), kind: f.kind }))
      .filter(f => f.src)
  }));
}

function diagram(category) {
  const graphic = el('span', 'pr-diagram pr-diagram-' + category);
  graphic.setAttribute('aria-hidden', 'true');
  graphic.append(el('i'), el('i'), el('i'));
  return graphic;
}

function sourceLink(project, className, label) {
  const link = el('a', className, label);
  link.href = project.source;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  return link;
}

function coverCard(project) {
  const card = el('div', 'pr-external-card');
  const editorial = editorialCovers.some(name => new URL('assets/' + name, document.baseURI).href === project.cover.split(/[?#]/)[0]);
  const fallbackCaption = project.source ? 'Материалы в публикации автора' : 'Изображения проекта появятся здесь.';
  const caption = el('p', 'pr-external-caption', project.cover ? (editorial ? 'Редакционная иллюстрация' : 'Обложка проекта') : fallbackCaption);
  const note = el('div', 'pr-external-note');
  note.append(caption);
  if (project.source) note.append(sourceLink(project, 'pr-external-link pr-source', project.cover ? 'Фотографии проекта у автора' : 'Открыть публикацию'));
  if (project.cover) {
    card.classList.add('pr-illustrated');
    const img = picture({src:project.cover, alt:project.coverAlt}, failed => {
      failed.replaceWith(diagram(project.category));
      card.classList.remove('pr-illustrated');
      caption.textContent = fallbackCaption;
    });
    img.className = 'pr-external-image';
    card.append(img);
  } else card.append(diagram(project.category));
  card.append(note);
  return card;
}

function createMagnifier(stage) {
  const controls = el('div', 'pr-inspect-controls');
  const toggle = button('pr-mag-toggle', 'Лупа ×2,5', () => setZoom(!zoomed));
  const panControls = el('div', 'pr-pan-controls');
  panControls.setAttribute('role', 'group');
  panControls.setAttribute('aria-label', 'Перемещение по изображению');
  const directions = [
    ['Влево', 'ArrowLeft', 1, 0], ['Вправо', 'ArrowRight', -1, 0],
    ['Вверх', 'ArrowUp', 0, 1], ['Вниз', 'ArrowDown', 0, -1]
  ];
  for (const [label, , dx, dy] of directions) {
    panControls.append(button('pr-pan', label, () => nudge(dx, dy)));
  }
  const reset = button('pr-reset', 'Сбросить', () => {
    setZoom(false);
    toggle.focus();
  });
  const hint = el('span', 'pr-mag-readout', 'Перетяните изображение или используйте стрелки');
  controls.append(toggle, panControls, reset, hint);
  let zoomed = false;
  let x = 0;
  let y = 0;
  let pointer = null;
  const scale = 2.5;

  function apply() {
    const img = stage.querySelector('img');
    if (!img || !img.naturalWidth || !stage.clientWidth || !stage.clientHeight) return;
    const fittedScale = Math.min(stage.clientWidth / img.naturalWidth, stage.clientHeight / img.naturalHeight);
    const limitX = Math.max(0, (img.naturalWidth * fittedScale * scale - stage.clientWidth) / 2);
    const limitY = Math.max(0, (img.naturalHeight * fittedScale * scale - stage.clientHeight) / 2);
    x = Math.max(-limitX, Math.min(limitX, x));
    y = Math.max(-limitY, Math.min(limitY, y));
    img.style.transform = zoomed ? 'translate(' + x + 'px, ' + y + 'px) scale(' + scale + ')' : '';
  }

  function setZoom(enabled, position) {
    zoomed = enabled && !toggle.disabled;
    x = position?.x || 0;
    y = position?.y || 0;
    if (pointer && stage.hasPointerCapture(pointer.id)) stage.releasePointerCapture(pointer.id);
    pointer = null;
    stage.classList.toggle('pr-magnified', zoomed);
    stage.classList.remove('pr-dragging');
    toggle.setAttribute('aria-pressed', String(zoomed));
    panControls.hidden = reset.hidden = hint.hidden = !zoomed;
    apply();
  }

  function nudge(dx, dy) {
    x += dx * Math.max(45, stage.clientWidth * .19);
    y += dy * Math.max(45, stage.clientHeight * .19);
    apply();
  }

  stage.addEventListener('pointerdown', event => {
    if (!zoomed || pointer || event.button !== 0 || !event.isPrimary) return;
    event.preventDefault();
    pointer = {id:event.pointerId, x:event.clientX, y:event.clientY};
    stage.setPointerCapture(event.pointerId);
    stage.classList.add('pr-dragging');
  });
  stage.addEventListener('pointermove', event => {
    if (event.pointerId !== pointer?.id) return;
    x += event.clientX - pointer.x;
    y += event.clientY - pointer.y;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    apply();
  });
  stage.addEventListener('lostpointercapture', event => {
    if (pointer?.id !== event.pointerId) return;
    pointer = null;
    stage.classList.remove('pr-dragging');
  });

  const observer = new ResizeObserver(apply);
  function disconnect() {
    observer.disconnect();
  }

  function attach(img, restore) {
    toggle.disabled = false;
    img.draggable = false;
    img.addEventListener('load', apply, {once:true});
    img.addEventListener('error', () => {
      if (stage.contains(img) || !stage.querySelector('img')) {
        toggle.disabled = true;
        setZoom(false);
      }
    }, {once:true});
    observer.observe(stage);
    setZoom(Boolean(restore?.zoomed), restore);
  }

  function key(event) {
    if (event.ctrlKey || event.metaKey || event.altKey || toggle.disabled) return false;
    if (event.key === '+' || event.key === '=') setZoom(true);
    else if (event.key === '0' || event.key === '-') setZoom(false);
    else {
      const direction = zoomed && directions.find(([, key]) => key === event.key);
      if (!direction) return false;
      nudge(direction[2], direction[3]);
    }
    return true;
  }

  setZoom(false);
  return {controls, attach, key, disconnect, state:() => ({zoomed, x, y})};
}

export function mountPortfolio(root, data = {}) {
  if (!root) return;
  const savedSelection = selections.get(root)?.();
  selections.delete(root);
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
  let viewIndex = -1;
  let planIndex = -1;
  let comparing = false;
  let modalIndex = 0;
  let opener = null;
  const categories = [...categoryNames.keys()].filter(key => projects.some(project => project.category === key));
  const filters = el('div', 'pr-filters');
  filters.setAttribute('role', 'group');
  filters.setAttribute('aria-label', 'Направления проектов');
  filters.hidden = categories.length < 2;
  let filter = 'all';
  let visibleProjects = [];
  const projectChooser = el('div', 'pr-projects');
  projectChooser.setAttribute('role', 'group');
  projectChooser.setAttribute('aria-label', 'Выбор проекта');
  const layout = el('div', 'pr-layout');
  const figure = el('figure', 'pr-figure');
  const frameArea = el('div', 'pr-frame');
  const legend = el('div', 'pr-caption');
  legend.setAttribute('aria-live', 'polite');
  const compare = button('pr-compare', 'План рядом', () => {
    comparing = !comparing;
    chooseFrame(frameIndex);
  });
  compare.setAttribute('aria-pressed', 'false');
  const figureTools = el('figcaption', 'pr-figure-tools');
  figureTools.append(legend, compare);
  figure.append(frameArea, figureTools);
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
  const magnifier = createMagnifier(lightboxImage);
  const controls = el('div', 'pr-viewer-controls');
  const previous = button('pr-step', 'Назад', () => step(-1));
  const next = button('pr-step', 'Далее', () => step(1));
  const status = el('span', 'pr-viewer-status');
  status.setAttribute('aria-live', 'polite');
  controls.append(previous, status, next);
  viewer.append(toolbar, lightboxImage, magnifier.controls, controls);
  dialog.append(viewer);

  function showInDialog(direction = 'next', zoomState) {
    const project = projects[projectIndex];
    const frame = project.frames[modalIndex];
    modalTitle.textContent = project.title;
    status.textContent = [modalIndex + 1 + ' / ' + project.frames.length, frame.caption].filter(Boolean).join(' · ');
    previous.hidden = next.hidden = project.frames.length < 2;
    const img = picture(frame, i => i.replaceWith(el('p', 'pr-error', 'Не удалось загрузить изображение.')));
    img.loading = 'eager';
    lightboxImage.dataset.direction = direction;
    lightboxImage.replaceChildren(img);
    magnifier.attach(img, zoomState);
  }

  function step(offset) {
    const n = projects[projectIndex].frames.length;
    if (n < 2) return;
    modalIndex = (modalIndex + offset + n) % n;
    showInDialog(offset < 0 ? 'previous' : 'next');
  }

  dialog.addEventListener('keydown', event => {
    if (magnifier.key(event)) {
      event.preventDefault();
      return;
    }
    const i = keyIndex(event, modalIndex, projects[projectIndex].frames.length);
    if (i < 0) return;
    event.preventDefault();
    const direction = event.key === 'ArrowLeft' || event.key === 'Home' ? 'previous' : 'next';
    modalIndex = i;
    showInDialog(direction);
  });
  dialog.addEventListener('close', () => {
    magnifier.disconnect();
    lightboxImage.replaceChildren();
    opener?.focus({ preventScroll: true });
    opener = null;
  });

  function openViewer(event, index) {
    if (dialog.open) return;
    opener = event.currentTarget;
    modalIndex = index;
    showInDialog();
    dialog.showModal();
  }

  function imageButton(frame, index, paired) {
    const plan = drawing(frame);
    const open = button('pr-open', '', event => openViewer(event, index));
    const label = frame.caption || (plan ? 'Чертёж проекта' : 'Вид проекта');
    open.setAttribute('aria-label', 'Увеличить изображение — ' + label);
    open.classList.toggle('pr-drawing', plan);
    const img = picture(frame, failed => {
      failed.replaceWith(el('span', 'pr-error', 'Изображение недоступно'));
      open.disabled = true;
      open.querySelector('.pr-zoom')?.remove();
    });
    const zoom = el('span', 'pr-zoom', 'Увеличить');
    zoom.setAttribute('aria-hidden', 'true');
    open.append(img, zoom);
    if (paired) open.append(el('span', 'pr-pane-label', label));
    return open;
  }

  function chooseFrame(index, direction = index < frameIndex ? 'previous' : 'next') {
    frameIndex = index;
    const project = projects[projectIndex];
    const frame = project.frames[index];
    frameArea.dataset.direction = direction;
    figureTools.hidden = !frame;
    Array.from(thumbs.children).forEach((thumb, i) => thumb.setAttribute('aria-pressed', String(i === index)));
    if (!frame) {
      frameArea.replaceChildren(project.source || project.cover ? coverCard(project) : el('p', 'pr-empty', 'Изображения проекта появятся здесь.'));
      legend.replaceChildren();
      return;
    }
    if (drawing(frame)) planIndex = index;
    else viewIndex = index;
    frameArea.classList.toggle('pr-paired', comparing);
    compare.setAttribute('aria-pressed', String(comparing));
    const selected = comparing ? [viewIndex, planIndex] : [index];
    frameArea.replaceChildren(...selected.map(i => imageButton(project.frames[i], i, comparing)));
    legend.replaceChildren(el('span', 'pr-count', (index + 1) + ' / ' + project.frames.length),
      el('span', 'pr-caption-text', comparing ? 'Вид и план' : frame.caption || project.title));
  }

  function chooseProject(index, restore) {
    const direction = index < projectIndex ? 'previous' : 'next';
    projectIndex = index;
    const project = projects[index];
    viewIndex = project.frames.findIndex(frame => !drawing(frame));
    planIndex = project.frames.findIndex(drawing);
    compare.hidden = viewIndex < 0 || planIndex < 0;
    if (restore) {
      const savedView = matchingIndex(project.frames, restore.view, ['src', 'caption']);
      const savedPlan = matchingIndex(project.frames, restore.plan, ['src', 'caption']);
      if (savedView >= 0 && !drawing(project.frames[savedView])) viewIndex = savedView;
      if (savedPlan >= 0 && drawing(project.frames[savedPlan])) planIndex = savedPlan;
    }
    comparing = Boolean(restore?.comparing && !compare.hidden);
    frameArea.classList.remove('pr-paired');
    compare.setAttribute('aria-pressed', 'false');
    Array.from(projectChooser.children).forEach((item, i) => item.setAttribute('aria-pressed', String(i === index)));
    projectInfo.replaceChildren();
    if (project.location) projectInfo.append(el('p', 'pr-location', project.location));
    projectInfo.append(el('h3', 'pr-title', project.title));
    if (project.description) projectInfo.append(el('p', 'pr-description', project.description));
    if (project.source && project.frames.length) projectInfo.append(sourceLink(project, 'pr-source', 'Публикация автора'));
    thumbs.replaceChildren();
    project.frames.forEach((frame, i) => {
      const thumb = button('pr-thumb', '', () => chooseFrame(i));
      const label = frame.caption || 'Кадр ' + (i + 1);
      thumb.setAttribute('aria-label', label);
      thumb.title = label;
      const img = picture(frame, failed => failed.replaceWith(el('span', 'pr-thumb-fallback', String(i + 1))));
      img.alt = '';
      thumb.append(img, el('span', 'pr-thumb-label', label));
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
    chooseFrame(Math.max(0, matchingIndex(project.frames, restore?.frame, ['src', 'caption'])), direction);
  }

  function setFilter(category) {
    filter = category;
    visibleProjects = [];
    Array.from(projectChooser.children).forEach((tab, i) => {
      tab.hidden = filter !== 'all' && projects[i].category !== filter;
      if (!tab.hidden) visibleProjects.push(i);
    });
    for (const option of filters.children) option.setAttribute('aria-pressed', String(option.dataset.category === filter));
  }

  for (const category of ['all', ...categories]) {
    const label = categoryNames.get(category) || 'Все';
    const option = button('pr-filter', label, () => {
      setFilter(category);
      if (!visibleProjects.includes(projectIndex)) chooseProject(visibleProjects[0]);
    });
    option.dataset.category = category;
    filters.append(option);
  }

  projects.forEach((project, i) => {
    const tab = button('pr-project', '', () => chooseProject(i));
    const cover = el('span', 'pr-cover');
    if (project.cover || project.frames.length) {
      const source = project.cover ? {src:project.cover, alt:''} : project.frames[0];
      const img = picture(source, failed => {
        if (project.cover && project.frames[0] && project.frames[0].src !== project.cover) {
          const firstFrame = picture(project.frames[0], missing => missing.replaceWith(diagram(project.category)));
          firstFrame.alt = '';
          failed.replaceWith(firstFrame);
        } else failed.replaceWith(diagram(project.category));
      });
      img.alt = '';
      cover.append(img);
    } else cover.append(diagram(project.category));
    const copy = el('span', 'pr-cover-copy');
    copy.append(el('span', 'pr-cover-title', project.title), el('span', 'pr-cover-type', categoryNames.get(project.category)));
    tab.append(cover, copy);
    tab.addEventListener('keydown', event => {
      const offset = keyIndex(event, visibleProjects.indexOf(i), visibleProjects.length);
      if (offset < 0) return;
      event.preventDefault();
      const nextIndex = visibleProjects[offset];
      chooseProject(nextIndex);
      projectChooser.children[nextIndex].focus();
    });
    projectChooser.append(tab);
  });
  projectChooser.hidden = projects.length < 2;
  wrap.append(filters, projectChooser, layout, dialog);
  const selectedProject = matchingIndex(projects, savedSelection?.project, ['source', 'slug', 'title']);
  const restore = selectedProject >= 0 ? savedSelection : null;
  const savedFilter = categories.includes(savedSelection?.filter) ? savedSelection.filter : 'all';
  setFilter(restore && savedFilter !== 'all' && projects[selectedProject].category !== savedFilter ? 'all' : savedFilter);
  chooseProject(restore ? selectedProject : visibleProjects[0], restore);
  const project = projects[projectIndex];
  const selectedModal = matchingIndex(project.frames, restore?.modalFrame, ['src', 'caption']);
  if (selectedModal >= 0) {
    opener = frameArea.querySelector(restore.planOpener && comparing ? '.pr-drawing' : '.pr-open');
    modalIndex = selectedModal;
    showInDialog('next', restore.zoomState);
    dialog.showModal();
  }
  selections.set(root, () => {
    const active = projects[projectIndex];
    magnifier.disconnect();
    return {
      project: active, filter, frame: active.frames[frameIndex], view: active.frames[viewIndex],
      plan: active.frames[planIndex], comparing, modalFrame: dialog.open ? active.frames[modalIndex] : null,
      planOpener: opener?.classList.contains('pr-drawing'), zoomState: magnifier.state()
    };
  });
}
