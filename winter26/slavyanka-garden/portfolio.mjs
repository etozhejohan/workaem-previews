import {isVideoFrame, projectImages} from './project-media.mjs?v=atelier5';
import {albumSwipe, expandPhoto, projectMotion} from './portfolio-motion.mjs?v=atelier8';
import {createProjectShare, navigateToProject, projectHash, projectHref} from './project-link.mjs?v=atelier7';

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

function safeUrl(value, media = false) {
  const raw = plain(value);
  if (!raw) return '';
  try {
    const url = new URL(raw, document.baseURI);
    if (url.username || url.password) return '';
    if (url.protocol === 'https:' || (url.protocol === 'http:' && url.origin === location.origin)) return url.href;
    if (media && url.protocol === 'blob:' && url.origin === location.origin) return url.href;
    if (media === true && /^data:image\/(?:png|jpeg|webp|avif);base64,[a-z\d+/=]+$/i.test(raw)) return raw;
    if (media === 'video' && /^data:video\/(?:mp4|webm);base64,[a-z\d+/=]+$/i.test(raw)) return raw;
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

function plainClick(event) {
  return event.button === 0 && !event.defaultPrevented && !event.ctrlKey && !event.shiftKey && !event.altKey && !event.metaKey;
}

function localPage(file, hash) {
  const url = new URL(file, document.baseURI);
  if (new URL(location.href).searchParams.has('demo')) url.searchParams.set('demo', '1');
  url.hash = hash;
  return url.href;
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
  if (isVideoFrame(frame)) return false;
  if (frame.kind === 'view' || frame.kind === 'plan') return frame.kind === 'plan';
  return /(?:^|[\s·:—–(-])(?:генплан|план|черт[её]ж|схема)(?:$|[\s·:—–),.-])/i.test(frame.caption)
    || /(?:^|[-_/])plan\.(?:png|webp|jpe?g)(?:$|[?#])/i.test(frame.src);
}

function normalize(raw) {
  const projects = (Array.isArray(raw) ? raw : []).filter(p => p && typeof p === 'object').map(p => ({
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
      .map(f => ({ src: safeUrl(f.src, isVideoFrame(f) ? 'video' : true), caption: plain(f.caption), alt: plain(f.alt) || plain(f.caption), kind: isVideoFrame(f) ? 'video' : f.kind }))
      .filter(f => f.src)
  }));
  for (const project of projects) {
    if (isVideoFrame({src:project.cover}) || project.frames.some(frame => isVideoFrame(frame) && frame.src === project.cover)) project.cover = '';
  }
  return projects;
}

function stopVideos(container) {
  for (const video of container.querySelectorAll('video')) video.pause();
}

function videoPlayer(frame, position = 0) {
  const video = el('video', 'pr-video');
  video.controls = true;
  video.playsInline = true;
  video.preload = 'metadata';
  video.setAttribute('aria-label', frame.caption || 'Видео проекта');
  if (frame.alt && frame.alt !== frame.caption) video.setAttribute('aria-description', frame.alt);
  if (position > 0) video.addEventListener('loadedmetadata', () => {
    if (Number.isFinite(video.duration)) video.currentTime = Math.min(position, video.duration);
  }, {once:true});
  video.addEventListener('error', () => {
    if (!video.isConnected) return;
    const message = el('p', 'pr-video-error', 'Не удалось воспроизвести видео.');
    message.setAttribute('role', 'status');
    video.after(message);
  }, {once:true});
  video.src = frame.src;
  return video;
}

function imageGeometry(image) {
  if (!image?.naturalWidth) return null;
  const rect = image.getBoundingClientRect();
  const visibleWidth = Math.max(0, Math.min(rect.right, innerWidth) - Math.max(rect.left, 0));
  const visibleHeight = Math.max(0, Math.min(rect.bottom, innerHeight) - Math.max(rect.top, 0));
  if (!rect.width || !rect.height || visibleWidth * visibleHeight < rect.width * rect.height * .65) return null;
  const styles = getComputedStyle(image);
  return {imageRect:{left:rect.left, top:rect.top, width:rect.width, height:rect.height},
    imageFit:styles.objectFit, imagePosition:styles.objectPosition};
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

function isEditorialCover(url) {
  return editorialCovers.some(name => new URL('assets/' + name, document.baseURI).href === url.split(/[?#]/)[0]);
}

function coverCard(project) {
  const card = el('div', 'pr-external-card');
  const editorial = isEditorialCover(project.cover);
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
    controls.hidden = false;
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
    if (controls.hidden || event.ctrlKey || event.metaKey || event.altKey || toggle.disabled) return false;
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
  function hide() {
    setZoom(false);
    disconnect();
    controls.hidden = true;
  }
  return {controls, attach, hide, key, disconnect, state:() => ({zoomed, x, y})};
}

export function mountPortfolio(root, data = {}) {
  if (!root) return;
  const savedSelection = selections.get(root)?.();
  selections.delete(root);
  const projects = normalize(data.projects);
  const standalone = document.body.hasAttribute('data-studio');
  const contactOnly = standalone && data.copy?.showEstimatePage === false;
  const wrap = el('div', 'wrap pr-wrap');
  const header = el('div', 'pr-header');
  header.append(el(standalone ? 'h1' : 'h2', 'pr-heading', plain(data.copy?.projectsTitle) || 'Избранные проекты'));
  const intro = plain(data.copy?.projectsIntro) || plain(data.copy?.projectIntro);
  if (intro) header.append(el('p', 'pr-intro', intro));
  wrap.append(header);
  root.classList.add('pr-section');
  root.classList.toggle('pr-standalone', standalone);
  if (standalone) root.dataset.view = 'catalog';
  else delete root.dataset.view;
  root.replaceChildren(wrap);
  if (!projects.length) {
    wrap.append(el('p', 'pr-empty', 'Скоро здесь появятся проекты.'));
    return;
  }

  let projectIndex = 0;
  let detailReady = false;
  let frameIndex = 0;
  let viewIndex = -1;
  let planIndex = -1;
  let compareMode = 'single';
  let curtainPosition = 50;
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
  const projectLinks = [];
  projectChooser.setAttribute('role', standalone ? 'navigation' : 'group');
  projectChooser.setAttribute('aria-label', 'Выбор проекта');
  const layout = el('div', 'pr-layout');
  layout.id = 'project-detail';
  layout.tabIndex = -1;
  layout.setAttribute('role', 'region');
  layout.setAttribute('aria-labelledby', 'project-detail-title');
  const caseNav = el('nav', 'pr-case-nav');
  caseNav.setAttribute('aria-label', 'Навигация по проектам');
  const back = el('a', 'pr-back', 'Все проекты');
  back.href = localPage('projects.html', '#projects');
  const neighbors = el('div', 'pr-neighbors');
  const prevWork = el('a', 'pr-neighbor pr-prev-project', 'Предыдущий');
  const nextWork = el('a', 'pr-neighbor pr-next-project', 'Следующий');
  neighbors.append(prevWork, nextWork);
  caseNav.append(back, neighbors);
  if (standalone) layout.append(caseNav);
  const caseHead = el('div', 'pr-case-head');
  const heading = el('div', 'pr-project-heading');
  const actions = el('div', 'pr-project-actions');
  const estimate = el('a', 'pr-estimate-action');
  estimate.href = standalone ? localPage('estimate.html', '#calculator') : '#calculator';
  if (contactOnly) estimate.href = localPage('contact.html', '');
  const estimateThumb = el('img', 'pr-estimate-thumb');
  estimateThumb.alt = '';
  estimateThumb.addEventListener('error', () => { estimateThumb.hidden = true; });
  const estimateLabel = el('span');
  estimate.append(estimateThumb, estimateLabel);
  actions.append(estimate);
  caseHead.append(heading, actions);
  const figure = el('figure', 'pr-figure');
  const frameArea = el('div', 'pr-frame');
  frameArea.id = 'project-frame-panel';
  const motion = standalone ? projectMotion(layout, frameArea) : null;
  const typeTabs = el('div', 'pr-media-tabs');
  typeTabs.setAttribute('role', 'group');
  typeTabs.setAttribute('aria-label', 'Перейти к формату');
  const lastOfType = {photo:-1, video:-1};
  for (const [kind, label] of [['photo','Фото'], ['video','Видео']]) {
    const tab = button('pr-media-tab', label, () => {
      if (lastOfType[kind] >= 0) chooseFrame(lastOfType[kind]);
    });
    tab.dataset.kind = kind;
    tab.setAttribute('aria-controls', frameArea.id);
    typeTabs.append(tab);
  }
  const legend = el('div', 'pr-caption');
  legend.setAttribute('aria-live', 'polite');
  function toggleMode(mode) {
    compareMode = compareMode === mode ? 'single' : mode;
    chooseFrame(frameIndex);
  }
  const compare = button('pr-compare', 'План рядом', () => toggleMode('paired'));
  const curtain = button('pr-curtain-toggle', 'Шторка', () => toggleMode('curtain'));
  const modes = el('div', 'pr-tools-modes');
  modes.setAttribute('role', 'group');
  modes.setAttribute('aria-label', 'Сравнить вид и план');
  modes.append(compare, curtain);
  const figureTools = el('figcaption', 'pr-figure-tools');
  const navigation = el('div', 'pr-frame-nav');
  navigation.setAttribute('role', 'group');
  navigation.setAttribute('aria-label', 'Листать альбом');
  const previousFrame = button('pr-page-prev', 'Назад', () => stepFrame(-1));
  const nextFrame = button('pr-page-next', 'Далее', () => stepFrame(1));
  navigation.append(previousFrame, nextFrame);
  figureTools.append(legend, navigation, modes);
  figure.append(typeTabs, frameArea, figureTools);
  const details = el('div', 'pr-details');
  const projectInfo = el('div', 'pr-info');
  const thumbs = el('div', 'pr-thumbs');
  thumbs.setAttribute('role', 'group');
  thumbs.setAttribute('aria-label', 'Кадры проекта');
  details.append(projectInfo, thumbs);
  layout.append(caseHead, figure, details);

  const dialog = el('dialog', 'pr-dialog');
  dialog.setAttribute('aria-label', 'Полноэкранный просмотр проекта');
  const viewer = el('div', 'pr-viewer');
  const toolbar = el('div', 'pr-viewer-head');
  const modalTitle = el(standalone ? 'h2' : 'h3', 'pr-modal-title');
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

  function swipeAlbum(index) {
    const frames = projects[projectIndex].frames;
    if (frames.length < 2) return null;
    return offset => {
      const frame = frames[(index + offset + frames.length) % frames.length];
      return {src:frame.src, caption:frame.caption, plan:drawing(frame), video:isVideoFrame(frame)};
    };
  }
  const resetInlineSwipe = albumSwipe(frameArea, target =>
    compareMode === 'single' && target.closest('.pr-open') && swipeAlbum(frameIndex),
    offset => stepFrame(offset, true));
  const resetViewerSwipe = albumSwipe(lightboxImage, () =>
    !magnifier.state().zoomed && !lightboxImage.querySelector('video') && swipeAlbum(modalIndex),
    offset => step(offset, true));

  function showInDialog(direction = 'next', zoomState, position = 0, swiped = false) {
    if (!swiped) resetViewerSwipe();
    const project = projects[projectIndex];
    const frame = project.frames[modalIndex];
    modalTitle.textContent = project.title;
    status.textContent = [modalIndex + 1 + ' / ' + project.frames.length, frame.caption].filter(Boolean).join(' · ');
    previous.hidden = next.hidden = project.frames.length < 2;
    lightboxImage.dataset.direction = direction;
    stopVideos(lightboxImage);
    if (isVideoFrame(frame)) {
      magnifier.hide();
      lightboxImage.replaceChildren(videoPlayer(frame, position));
      return;
    }
    const img = picture(frame, i => i.replaceWith(el('p', 'pr-error', 'Не удалось загрузить изображение.')));
    img.loading = 'eager';
    if (swiped) img.classList.add('pr-photo-arrival');
    lightboxImage.replaceChildren(img);
    magnifier.attach(img, zoomState);
  }

  function step(offset, swiped = false) {
    const n = projects[projectIndex].frames.length;
    if (n < 2) return;
    modalIndex = (modalIndex + offset + n) % n;
    showInDialog(offset < 0 ? 'previous' : 'next', undefined, 0, swiped);
  }

  dialog.addEventListener('keydown', event => {
    if (event.target.closest('video')) return;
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
    resetViewerSwipe();
    dialog.classList.remove('pr-photo-entry');
    magnifier.disconnect();
    const modalVideo = lightboxImage.querySelector('video');
    const inline = frameArea.querySelector('video');
    if (modalVideo && inline && inline.src === modalVideo.src && inline.readyState && Number.isFinite(modalVideo.currentTime)) inline.currentTime = modalVideo.currentTime;
    stopVideos(lightboxImage);
    lightboxImage.replaceChildren();
    opener?.focus({ preventScroll: true });
    opener = null;
  });

  function openViewer(event, index) {
    if (dialog.open) return;
    resetInlineSwipe();
    motion?.cancel();
    opener = event.currentTarget;
    modalIndex = index;
    const position = frameArea.querySelector('video')?.currentTime || 0;
    stopVideos(frameArea);
    showInDialog('next', undefined, position);
    dialog.showModal();
    expandPhoto(opener.querySelector('img'), lightboxImage, dialog);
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
    if (!paired && projects[projectIndex].frames.length > 1) {
      open.addEventListener('keydown', event => {
        const nextIndex = keyIndex(event, frameIndex, projects[projectIndex].frames.length);
        if (nextIndex < 0) return;
        event.preventDefault();
        chooseFrame(nextIndex);
        frameArea.querySelector('.pr-open,.pr-video-open')?.focus({preventScroll:true});
      });
    }
    return open;
  }

  function curtainStage(project) {
    const stage = el('div', 'pr-curtain-stage');
    const rule = el('span', 'pr-curtain-rule');
    rule.setAttribute('aria-hidden', 'true');
    const slider = el('input', 'pr-curtain-range');
    slider.type = 'range';
    slider.min = '0';
    slider.max = '100';
    slider.step = '1';
    slider.value = String(curtainPosition);
    slider.setAttribute('aria-label', 'Положение шторки между планом и видом');
    function update() {
      curtainPosition = slider.valueAsNumber;
      stage.style.setProperty('--pr-split', curtainPosition + '%');
      slider.setAttribute('aria-valuetext', 'План ' + curtainPosition + ' %, вид ' + (100 - curtainPosition) + ' %');
    }
    slider.addEventListener('input', update);
    function slideAt(event) {
      const bounds = stage.getBoundingClientRect();
      if (!bounds.width) return;
      slider.value = String(Math.round((event.clientX - bounds.left) * 100 / bounds.width));
      slider.dispatchEvent(new Event('input', {bubbles:true}));
    }
    slider.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0) return;
      event.preventDefault();
      slider.focus({preventScroll:true});
      slider.setPointerCapture(event.pointerId);
      slideAt(event);
    });
    slider.addEventListener('pointermove', event => {
      if (slider.hasPointerCapture(event.pointerId)) slideAt(event);
    });
    const zooms = [];
    for (const [kind, index] of [['view', viewIndex], ['plan', planIndex]]) {
      const frame = project.frames[index];
      const layer = el('div', 'pr-curtain-' + kind);
      const zoom = button('pr-curtain-zoom', kind === 'plan' ? 'План крупно' : 'Вид крупно', event => openViewer(event, index));
      zoom.dataset.kind = kind;
      const img = picture(frame, failed => {
        failed.replaceWith(el('span', 'pr-error', 'Изображение недоступно'));
        zoom.disabled = true;
      });
      img.draggable = false;
      layer.append(img);
      stage.append(layer);
      zooms.push(zoom);
    }
    stage.append(rule, slider, ...zooms);
    update();
    return stage;
  }

  function stepFrame(offset, swiped = false) {
    const count = projects[projectIndex].frames.length;
    if (count > 1) chooseFrame((frameIndex + offset + count) % count, offset < 0 ? 'previous' : 'next', {swiped});
  }

  function estimateImage() {
    const project = projects[projectIndex];
    const frame = project.frames[frameIndex];
    if (frame && !isVideoFrame(frame)) return frame.src;
    return project.frames[viewIndex]?.src || projectImages(project)[0]?.src || '';
  }

  estimate.addEventListener('click', event => {
    if (contactOnly || !plainClick(event)) return;
    const project = projects[projectIndex];
    const image = estimateImage();
    const candidates = [...frameArea.querySelectorAll('.pr-open img, .pr-external-image'), estimateThumb];
    let geometry = {imageRect:null};
    for (const img of candidates) {
      if (!image || (img.currentSrc || img.src) !== image) continue;
      const visible = imageGeometry(img);
      if (visible) { geometry = visible; break; }
    }
    const permalink = projectHref(data.projects, projectIndex);
    const returnHref = standalone ? projectHash(data.projects, projectIndex) : permalink && new URL(permalink).hash;
    const detail = {projectTitle:project.title, category:project.category, source:project.source, index:projectIndex,
      frameIndex, image, ...geometry, returnHref:returnHref || '#project-detail'};
    if (!document.dispatchEvent(new CustomEvent('studio:estimate', {detail, cancelable:true}))) event.preventDefault();
  });

  function chooseFrame(index, direction = index < frameIndex ? 'previous' : 'next', {changingProject = false, swiped = false} = {}) {
    if (!swiped) resetInlineSwipe();
    const previous = changingProject || swiped ? null : motion?.previousImage();
    frameIndex = index;
    const project = projects[projectIndex];
    const frame = project.frames[index];
    const video = frame && isVideoFrame(frame);
    frameArea.dataset.direction = direction;
    if (video) compareMode = 'single';
    frameArea.dataset.mode = compareMode;
    figureTools.hidden = !frame;
    navigation.hidden = project.frames.length < 2;
    modes.hidden = !frame || video || viewIndex < 0 || planIndex < 0;
    stopVideos(frameArea);
    if (frame) lastOfType[video ? 'video' : 'photo'] = index;
    for (const tab of typeTabs.children) tab.setAttribute('aria-pressed', String(tab.dataset.kind === (video ? 'video' : 'photo')));
    Array.from(thumbs.children).forEach((thumb, i) => thumb.setAttribute('aria-pressed', String(i === index)));
    const photo = estimateImage();
    if (photo) {
      if (estimateThumb.getAttribute('src') !== photo) {
        estimateThumb.hidden = false;
        estimateThumb.src = photo;
      }
    } else {
      estimateThumb.hidden = true;
      estimateThumb.removeAttribute('src');
    }
    if (!frame) {
      frameArea.replaceChildren(project.source || project.cover ? coverCard(project) : el('p', 'pr-empty', 'Изображения проекта появятся здесь.'));
      legend.replaceChildren();
      return;
    }
    if (drawing(frame)) planIndex = index;
    else if (!video) viewIndex = index;
    const paired = compareMode === 'paired';
    const curtained = compareMode === 'curtain';
    frameArea.classList.toggle('pr-paired', paired);
    frameArea.classList.toggle('pr-curtained', curtained);
    compare.setAttribute('aria-pressed', String(paired));
    curtain.setAttribute('aria-pressed', String(curtained));
    if (video) {
      const panel = el('div', 'pr-frame-video');
      panel.append(videoPlayer(frame), button('pr-video-open', 'На весь экран', event => openViewer(event, index)));
      frameArea.replaceChildren(panel);
    } else if (curtained) frameArea.replaceChildren(curtainStage(project));
    else {
      const selected = paired ? [viewIndex, planIndex] : [index];
      frameArea.replaceChildren(...selected.map(i => imageButton(project.frames[i], i, paired)));
      if (!paired) motion?.turn(previous, direction);
    }
    const caption = curtained ? 'План слева, вид справа' : paired ? 'Вид и план' : frame.caption || project.title;
    legend.replaceChildren(el('span', 'pr-count', (index + 1) + ' / ' + project.frames.length),
      el('span', 'pr-caption-text', caption));
  }

  function chooseProject(index, restore, catalogOnly = false) {
    motion?.cancel();
    const direction = index < projectIndex ? 'previous' : 'next';
    projectIndex = index;
    layout.dataset.projectIndex = String(index);
    projectLinks.forEach((item, i) => item.setAttribute(standalone ? 'aria-current' : 'aria-pressed', String(i === index)));
    detailReady = !catalogOnly;
    if (catalogOnly) {
      frameIndex = 0;
      viewIndex = planIndex = -1;
      compareMode = 'single';
      curtainPosition = 50;
      return;
    }
    const project = projects[index];
    viewIndex = project.frames.findIndex(frame => !isVideoFrame(frame) && !drawing(frame));
    planIndex = project.frames.findIndex(drawing);
    modes.hidden = viewIndex < 0 || planIndex < 0;
    if (restore) {
      const savedView = matchingIndex(project.frames, restore.view, ['src', 'caption']);
      const savedPlan = matchingIndex(project.frames, restore.plan, ['src', 'caption']);
      if (savedView >= 0 && !isVideoFrame(project.frames[savedView]) && !drawing(project.frames[savedView])) viewIndex = savedView;
      if (savedPlan >= 0 && drawing(project.frames[savedPlan])) planIndex = savedPlan;
    }
    compareMode = modes.hidden ? 'single' : restore?.compareMode || 'single';
    curtainPosition = restore?.curtainPosition ?? 50;
    frameArea.classList.remove('pr-paired', 'pr-curtained');
    compare.setAttribute('aria-pressed', 'false');
    curtain.setAttribute('aria-pressed', 'false');
    projectInfo.replaceChildren();
    heading.replaceChildren();
    if (project.location) heading.append(el('p', 'pr-location', project.location));
    const title = el(standalone ? 'h1' : 'h3', 'pr-title', project.title);
    title.id = 'project-detail-title';
    heading.append(title);
    if (project.description) projectInfo.append(el('p', 'pr-description', project.description));
    if (project.source && project.frames.length) projectInfo.append(sourceLink(project, 'pr-source', 'Публикация автора'));
    const share = createProjectShare(data.projects, index);
    if (share) projectInfo.append(share);
    const projectAction = project.category === 'landscape' ? 'Рассчитать проект сада' : 'Обсудить похожий проект';
    estimateLabel.textContent = contactOnly ? 'Обсудить проект' : projectAction;
    lastOfType.photo = project.frames.findIndex(frame => !isVideoFrame(frame));
    lastOfType.video = project.frames.findIndex(isVideoFrame);
    typeTabs.hidden = lastOfType.photo < 0 || lastOfType.video < 0;
    thumbs.replaceChildren();
    project.frames.forEach((frame, i) => {
      const thumb = button('pr-thumb', '', () => chooseFrame(i));
      const video = isVideoFrame(frame);
      const label = frame.caption || (video ? 'Видео ' : 'Кадр ') + (i + 1);
      thumb.setAttribute('aria-label', label);
      thumb.title = label;
      thumb.dataset.kind = video ? 'video' : drawing(frame) ? 'plan' : 'view';
      if (video) thumb.append(el('span', 'pr-thumb-video', 'Видео'));
      else {
        const img = picture(frame, failed => failed.replaceWith(el('span', 'pr-thumb-fallback', String(i + 1))));
        img.alt = '';
        thumb.append(img);
      }
      thumb.append(el('span', 'pr-thumb-label', label));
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
    details.hidden = !projectInfo.childElementCount && thumbs.hidden;
    chooseFrame(Math.max(0, matchingIndex(project.frames, restore?.frame, ['src', 'caption'])), direction, {changingProject:true});
  }

  function setFilter(category) {
    filter = category;
    visibleProjects = [];
    projectLinks.forEach((tab, i) => {
      tab.hidden = filter !== 'all' && projects[i].category !== filter;
      if (standalone) tab.parentElement.hidden = tab.hidden;
      if (!tab.hidden) {
        visibleProjects.push(i);
        tab.dataset.position = String(visibleProjects.length);
        if (standalone) tab.parentElement.dataset.position = tab.dataset.position;
      }
    });
    projectChooser.dataset.count = String(visibleProjects.length);
    for (const option of filters.children) option.setAttribute('aria-pressed', String(option.dataset.category === filter));
  }

  function chooseInCatalog(index) {
    chooseProject(index, null, standalone);
    document.dispatchEvent(new Event('studio:project-selected'));
    if (standalone || !location.hash.startsWith('#project/')) return;
    const permalink = projectHref(data.projects, index);
    const hash = permalink ? new URL(permalink).hash : '#projects';
    if (location.hash !== hash) history.replaceState(history.state, '', hash);
  }

  for (const category of ['all', ...categories]) {
    const label = categoryNames.get(category) || 'Все';
    const option = button('pr-filter', label, () => {
      setFilter(category);
      if (!visibleProjects.includes(projectIndex)) chooseInCatalog(visibleProjects[0]);
    });
    option.dataset.category = category;
    filters.append(option);
  }

  function closeMedia() {
    resetInlineSwipe();
    resetViewerSwipe();
    motion?.cancel();
    stopVideos(root);
    if (dialog.open) {
      opener = null;
      dialog.close();
    }
  }

  function setProjectView(open) {
    if (!standalone) return;
    root.dataset.view = open ? 'project' : 'catalog';
    layout.hidden = !open;
    projectChooser.hidden = header.hidden = open;
    filters.hidden = open || categories.length < 2;
  }

  function showCatalog() {
    closeMedia();
    setProjectView(false);
  }

  function routeChanged(event) {
    const {page, hash} = event.detail || {};
    if (page !== 'projects') closeMedia();
    else if (!hash || ['#projects', '#privacy', '#requisites'].includes(hash)) showCatalog();
  }

  function adjacent(offset) {
    const position = visibleProjects.indexOf(projectIndex);
    return visibleProjects[(position + offset + visibleProjects.length) % visibleProjects.length];
  }

  function updateNeighbors() {
    neighbors.hidden = visibleProjects.length < 2;
    for (const [link, offset] of [[prevWork, -1], [nextWork, 1]]) {
      const index = adjacent(offset);
      link.href = projectHref(data.projects, index) || localPage('projects.html', '#projects');
      link.setAttribute('aria-label', link.textContent + ' проект — ' + projects[index].title);
    }
  }

  function navigate(index) {
    if (!navigateToProject(data.projects, index)) revealProject(index);
  }

  let turnDirection;
  function switchWork(offset) {
    if (visibleProjects.length < 2) return;
    turnDirection = offset < 0 ? 'previous' : 'next';
    navigate(adjacent(offset));
  }

  if (standalone) {
    back.addEventListener('click', event => {
      if (!plainClick(event)) return;
      event.preventDefault();
      document.dispatchEvent(new CustomEvent('studio:page', {detail:{page:'projects', hash:'#projects', scroll:false}}));
      showCatalog();
      const selected = projectLinks[projectIndex];
      selected.focus({preventScroll:true});
      selected.scrollIntoView({block:'center', behavior:'instant'});
    });
    for (const [link, offset] of [[prevWork, -1], [nextWork, 1]]) {
      link.addEventListener('click', event => {
        if (!plainClick(event)) return;
        event.preventDefault();
        switchWork(offset);
      });
    }
    let start = null;
    for (const target of [caseNav, caseHead]) {
      target.addEventListener('pointerdown', event => {
        if (event.isPrimary && event.pointerType === 'touch' && !event.target.closest('a,button')) {
          start = {id:event.pointerId, x:event.clientX, y:event.clientY};
        }
      });
      target.addEventListener('pointercancel', () => { start = null; });
      target.addEventListener('pointerup', event => {
        if (start?.id !== event.pointerId) return;
        const dx = event.clientX - start.x;
        const dy = event.clientY - start.y;
        start = null;
        if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) switchWork(dx < 0 ? 1 : -1);
      });
    }
  }

  function revealProject(index, requestedFrame, instant = false, scroll = true) {
    if (!visibleProjects.includes(index)) setFilter('all');
    const changed = index !== projectIndex || layout.hidden;
    if (changed) closeMedia();
    if (standalone) {
      setProjectView(true);
      if (changed) {
        layout.dataset.direction = turnDirection || (index < projectIndex ? 'previous' : 'next');
        layout.dataset.turn = layout.dataset.turn === 'a' ? 'b' : 'a';
      }
      turnDirection = undefined;
    }
    if (index !== projectIndex || !detailReady) chooseProject(index);
    if (standalone) updateNeighbors();
    if (Number.isInteger(requestedFrame) && projects[index].frames[requestedFrame] && requestedFrame !== frameIndex) chooseFrame(requestedFrame);
    document.dispatchEvent(new Event('studio:project-selected'));
    if (!scroll || dialog.open || root.hidden) return;
    layout.focus({preventScroll:true});
    const behavior = standalone || instant || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
    layout.scrollIntoView({block:'start', behavior});
    if (!instant) motion?.enter();
  }

  projects.forEach((project, i) => {
    const href = standalone && projectHref(data.projects, i);
    const tab = el(href ? 'a' : 'button', 'pr-project');
    tab.dataset.projectIndex = String(i);
    if (href) tab.href = href;
    else tab.type = 'button';
    tab.addEventListener('click', event => {
      if (event.target.closest('[data-save-project]') || (href && !plainClick(event))) return;
      event.preventDefault();
      navigate(i);
    });
    tab.setAttribute('aria-controls', layout.id);
    const cover = el('span', 'pr-cover');
    const images = projectImages(project);
    if (images.length) {
      const source = images[0];
      const img = picture(source, failed => {
        cover.querySelector('.pr-cover-credit')?.remove();
        if (images[1]) {
          const firstFrame = picture(images[1], missing => missing.replaceWith(diagram(project.category)));
          firstFrame.alt = '';
          failed.replaceWith(firstFrame);
        } else failed.replaceWith(diagram(project.category));
      });
      img.alt = '';
      if (standalone && i < 2 && location.pathname.endsWith('/projects.html')) {
        img.loading = 'eager';
        img.fetchPriority = 'high';
      }
      cover.append(img);
      if (isEditorialCover(project.cover)) cover.append(el('span', 'pr-cover-credit', 'Редакционная иллюстрация'));
    } else cover.append(diagram(project.category));
    const copy = el('span', 'pr-cover-copy');
    const meta = el('span', 'pr-cover-meta');
    meta.append(el('span', 'pr-cover-type', categoryNames.get(project.category)));
    if (project.location) meta.append(' · ', el('span', 'pr-cover-location', project.location));
    copy.append(el('span', 'pr-cover-title', project.title), meta);
    tab.append(cover, copy);
    tab.addEventListener('keydown', event => {
      const offset = keyIndex(event, visibleProjects.indexOf(i), visibleProjects.length);
      if (offset < 0) return;
      event.preventDefault();
      const nextIndex = visibleProjects[offset];
      if (!standalone) chooseInCatalog(nextIndex);
      projectLinks[nextIndex].focus();
    });
    projectLinks.push(tab);
    if (standalone) {
      const entry = el('div', 'pr-entry');
      entry.append(tab);
      projectChooser.append(entry);
    } else projectChooser.append(tab);
  });
  projectChooser.hidden = !standalone && projects.length < 2;
  wrap.append(filters, projectChooser, layout, dialog);
  const selectedProject = matchingIndex(projects, savedSelection?.project, ['source', 'slug', 'title']);
  const restore = selectedProject >= 0 ? savedSelection : null;
  const savedFilter = categories.includes(savedSelection?.filter) ? savedSelection.filter : 'all';
  setFilter(restore && savedFilter !== 'all' && projects[selectedProject].category !== savedFilter ? 'all' : savedFilter);
  chooseProject(restore ? selectedProject : visibleProjects[0], restore, standalone && !restore?.opened);
  if (standalone) {
    setProjectView(restore?.opened === true);
    updateNeighbors();
    document.addEventListener('studio:route', routeChanged);
    document.addEventListener('studio:project-missing', showCatalog);
  }
  const project = projects[projectIndex];
  const selectedModal = matchingIndex(project.frames, restore?.modalFrame, ['src', 'caption']);
  if (selectedModal >= 0 && !layout.hidden) {
    if (compareMode === 'curtain') opener = frameArea.querySelector(restore.planOpener ? '[data-kind=plan]' : '[data-kind=view]');
    else opener = frameArea.querySelector(restore.planOpener && compareMode === 'paired' ? '.pr-drawing' : '.pr-open,.pr-video-open');
    modalIndex = selectedModal;
    showInDialog('next', restore.zoomState, restore.videoTime);
    dialog.showModal();
  }
  function selectFromPage(event) {
    const source = safeUrl(event.detail?.source);
    const bySource = source ? matchingIndex(projects, {source}, ['source']) : -1;
    const index = bySource >= 0 ? bySource : event.detail?.index;
    if (Number.isInteger(index) && projects[index] && root.isConnected) {
      if (event.cancelable) event.preventDefault();
      revealProject(index, event.detail?.frameIndex, event.detail?.instant === true, event.detail?.scroll !== false);
    }
  }
  document.addEventListener('studio:project', selectFromPage);
  document.dispatchEvent(new Event('studio:project-selected'));
  selections.set(root, () => {
    const active = projects[projectIndex];
    resetInlineSwipe();
    resetViewerSwipe();
    motion?.destroy();
    magnifier.disconnect();
    stopVideos(root);
    document.removeEventListener('studio:project', selectFromPage);
    document.removeEventListener('studio:route', routeChanged);
    document.removeEventListener('studio:project-missing', showCatalog);
    return {
      project: active, opened:!layout.hidden, filter, frame: active.frames[frameIndex], view: active.frames[viewIndex],
      plan: active.frames[planIndex], compareMode, curtainPosition, modalFrame: dialog.open ? active.frames[modalIndex] : null,
      planOpener: opener?.dataset.kind === 'plan' || opener?.classList.contains('pr-drawing'), zoomState: magnifier.state(),
      videoTime:lightboxImage.querySelector('video')?.currentTime || 0
    };
  });
}
