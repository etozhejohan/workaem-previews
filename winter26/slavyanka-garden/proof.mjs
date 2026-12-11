const instances = new WeakMap();
const restPosition = 22;
const introKey = 'mv-architecture.proof-intro.v2';
const introDuration = 2040;

const standardCovers = new Map([
  ['hero.webp', 'hero-drawing.webp'],
  ['hero-small.webp', 'hero-drawing-small.webp'],
].map(([cover, drawing]) => [
  new URL('./assets/' + cover, import.meta.url).href,
  new URL('./assets/' + drawing, import.meta.url).href,
]));

// Survey lines use the coordinates of the supplied 920 × 518 illustration.
// The same crop is used on the two sizes of this particular cover only.
function makeTracing() {
  const ns = 'http://www.w3.org/2000/svg';
  const sheet = document.createElementNS(ns, 'svg');
  sheet.setAttribute('class', 'proof-tracing');
  sheet.setAttribute('viewBox', '0 0 920 518');
  sheet.setAttribute('aria-hidden', 'true');
  sheet.setAttribute('focusable', 'false');
  const strokes = [
    ['guide', 50,  410, 'M45 322 L816 -23 M133 330 L906 414'],
    ['guide', 110, 430, 'M369 108 V444 M546 89 V450 M647 72 V455 M777 39 V450'],
    ['edge',  225, 490, 'M370 253 L742 68 V20 L369 235'],
    ['edge',  295, 430, 'M371 261 L491 207 L545 209 L776 101 L920 107'],
    ['edge',  350, 370, 'M372 261 V356 L462 373 M490 208 V371 L647 380 V162'],
    ['edge',  445, 330, 'M545 209 V370 M583 192 V374 M777 102 V398 L647 380'],
    ['detail',480, 370, 'M548 214 L577 199 V368 H548Z M651 165 V377 M778 397 L920 393'],
    ['detail',580, 355, 'M470 372 L727 393 V406 L444 387 V402 L418 404 V418 L548 453 H704'],
    ['detail',625, 360, 'M464 386 L583 413 H727 M419 403 L548 436 L694 434 M548 436 V452 M582 414 V430 L445 402'],
    ['guide', 650, 310, 'M319 260 H404 M347 355 H410 M529 371 H562 M621 381 H672 M758 399 H811'],
  ];
  for (const [kind, delay, duration, path] of strokes) {
    const line = document.createElementNS(ns, 'path');
    line.setAttribute('class', 'proof-' + kind);
    line.setAttribute('d', path);
    line.setAttribute('pathLength', '1');
    line.style.setProperty('--proof-from', delay + 'ms');
    line.style.setProperty('--proof-time', duration + 'ms');
    sheet.append(line);
  }
  return sheet;
}

async function drawOffThread(image, signal) {
  const scale = Math.min(1, 1080 / Math.max(image.naturalWidth, image.naturalHeight));
  const bitmap = await createImageBitmap(image, {
    resizeWidth:Math.max(1, Math.round(image.naturalWidth * scale)),
    resizeHeight:Math.max(1, Math.round(image.naturalHeight * scale)),
    resizeQuality:'medium',
  });
  let worker;
  let cancel;
  try {
    signal.throwIfAborted();
    worker = new Worker(new URL('./proof-worker.mjs', import.meta.url), {type:'module'});
    const result = await new Promise((resolve, reject) => {
      cancel = () => reject(signal.reason);
      signal.addEventListener('abort', cancel, {once:true});
      worker.onmessage = ({data}) => data ? resolve(data) : reject(new Error('Trace unavailable'));
      worker.onerror = () => reject(new Error('Worker unavailable'));
      worker.onmessageerror = () => reject(new Error('Trace could not be decoded'));
      worker.postMessage(bitmap, [bitmap]);
    });
    try {
      const canvas = document.createElement('canvas');
      canvas.width = result.width;
      canvas.height = result.height;
      canvas.getContext('2d').drawImage(result, 0, 0);
      return canvas;
    } finally { result.close(); }
  } finally {
    worker?.terminate();
    bitmap.close();
    if (cancel) signal.removeEventListener('abort', cancel);
  }
}

async function makeDrawing(image, src, signal) {
  const url = new URL(src, location.href);
  const drawingUrl = standardCovers.get(url.origin + url.pathname);
  if (drawingUrl) {
    const artwork = new Image();
    artwork.alt = '';
    artwork.decoding = 'async';
    artwork.src = drawingUrl;
    try {
      await artwork.decode();
      return artwork;
    } catch { /* The same photograph can also be traced on the device. */ }
  }
  signal.throwIfAborted();
  let source = image;
  if (url.protocol !== 'blob:' && url.protocol !== 'data:' && url.origin !== location.origin && image.crossOrigin !== 'anonymous') {
    source = new Image();
    source.crossOrigin = 'anonymous';
    source.referrerPolicy = 'no-referrer';
    source.src = url.href;
    await source.decode();
  }
  signal.throwIfAborted();
  if (typeof Worker === 'function' && typeof OffscreenCanvas === 'function' && typeof createImageBitmap === 'function') {
    try { return await drawOffThread(source, signal); }
    catch (error) { if (signal.aborted || error.name === 'SecurityError') throw error; }
  }
  const {traceInSlices} = await import('./proof-worker.mjs');
  signal.throwIfAborted();
  return traceInSlices(source, signal);
}

function makeElement(tag, className, parent) {
  const el = document.createElement(tag);
  el.className = className;
  parent.append(el);
  return el;
}

export function mountProof(root) {
  if (!root || instances.has(root)) return;
  const img = root.querySelector('#cover-photo');
  const picture = root.querySelector('#cover-picture');
  if (!img || !picture) return;
  const panel = makeElement('div', 'proof-controls', root);
  panel.hidden = true;
  const aperture = makeElement('div', 'proof-aperture', panel);
  const drawingLayer = makeElement('div', 'proof-drawing-layer', aperture);
  const track = makeElement('div', 'proof-track', panel);
  const slider = makeElement('input', 'proof-range', track);
  slider.type = 'range';
  slider.min = '0';
  slider.max = '100';
  slider.step = '1';
  slider.setAttribute('aria-label', 'Доля эскиза на обложке');
  const rail = makeElement('div', 'proof-rail', track);
  rail.setAttribute('aria-hidden', 'true');
  const divider = makeElement('div', 'proof-divider', rail);
  makeElement('span', 'proof-grip', divider);
  const switcher = makeElement('button', 'proof-toggle', panel);
  switcher.type = 'button';
  const icon = makeElement('span', 'proof-toggle-icon', switcher);
  icon.setAttribute('aria-hidden', 'true');
  const switchLabel = makeElement('span', 'proof-toggle-label', switcher);
  const modeLabel = makeElement('span', 'proof-annotation', panel);
  modeLabel.textContent = 'Эскиз';
  modeLabel.setAttribute('aria-hidden', 'true');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const caption = root.closest('figure')?.querySelector('.print-caption');
  const replay = caption && makeElement('button', 'proof-replay', caption);
  if (replay) {
    replay.type = 'button';
    replay.hidden = true;
    replay.addEventListener('click', () => {
      if (reveal) {
        takeControl();
        return;
      }
      if (!largeEnough) root.scrollIntoView({block:'center', behavior:'instant'});
      showMode(true);
      setPosition(restPosition);
      maybeIntro(true);
    });
  }
  let position = restPosition;
  let comparison = true;
  let visible = false;
  let largeEnough = false;
  let drawnUrl = '';
  let pending = null;
  let reveal = null;
  let tracing = null;
  let interacted = false;
  let introSeen = false;
  try { introSeen = sessionStorage.getItem(introKey) === '1'; } catch { /* optional preference */ }

  function updateReplay() {
    if (!replay) return;
    replay.hidden = panel.hidden || reduce.matches || typeof rail.animate !== 'function';
    const text = reveal ? 'Остановить' : 'Повторить';
    if (replay.textContent === text) return;
    replay.textContent = text;
    replay.setAttribute('aria-label', text + ' анимацию эскиза');
    replay.classList.toggle('is-playing', Boolean(reveal));
  }

  // The aperture and the original-size drawing move in opposite directions.
  // Only the visible area changes, so architectural details stay registered.
  function transformAt(value) {
    return 'translateX(' + value.toFixed(3) + '%)';
  }
  function setPosition(value) {
    position = Math.min(100, Math.max(0, value));
    rail.style.transform = transformAt(position);
    aperture.style.transform = transformAt(position - 100);
    drawingLayer.style.transform = transformAt(100 - position);
    const rounded = String(Math.round(position));
    if (slider.value !== rounded || !slider.hasAttribute('aria-valuetext')) {
      slider.value = rounded;
      slider.setAttribute('aria-valuetext', rounded + '% эскиза');
    }
    if (modeLabel.hidden !== (position < 17)) modeLabel.hidden = position < 17;
  }
  function stopIntro(finish = false) {
    if (!reveal) return;
    let handoff = restPosition;
    if (!finish) {
      const bounds = track.getBoundingClientRect();
      if (bounds.width) handoff = 100 * (rail.getBoundingClientRect().left - bounds.left) / bounds.width;
    }
    for (const animation of reveal) animation.cancel();
    reveal = null;
    tracing?.remove();
    tracing = null;
    panel.classList.remove('is-tracing');
    setPosition(handoff);
    updateReplay();
  }
  function takeControl() {
    interacted = true;
    stopIntro();
  }
  function maybeIntro(requested = false) {
    updateReplay();
    if (!requested && (introSeen || interacted || !visible || !largeEnough)) return;
    if (panel.hidden || document.hidden || !comparison || root.closest('[hidden]')) return;
    introSeen = true;
    try { sessionStorage.setItem(introKey, '1'); } catch { /* optional preference */ }
    if (reduce.matches || typeof rail.animate !== 'function') return;
    // Alternate covers get their own traced image without unrelated geometry.
    const cover = new URL(drawnUrl, document.baseURI);
    if (standardCovers.has(cover.origin + cover.pathname)) {
      tracing = makeTracing();
      drawingLayer.append(tracing);
      layout();
    }
    panel.classList.add('is-tracing');
    const peak = root.clientWidth <= 680 ? 88 : 81;
    function move(layer, from, to) {
      const ease = 'cubic-bezier(.333,0,.667,1)';
      return layer.animate([
        {transform: transformAt(from), offset: 0, easing: ease},
        {transform: transformAt(to), offset: 710 / introDuration},
        {transform: transformAt(to), offset: 1030 / introDuration, easing: ease},
        {transform: transformAt(from), offset: 1},
      ], {duration: introDuration, fill: 'both'});
    }
    reveal = [
      move(rail, restPosition, peak),
      move(aperture, restPosition - 100, peak - 100),
      move(drawingLayer, 100 - restPosition, 100 - peak),
    ];
    reveal[0].onfinish = () => stopIntro(true);
    updateReplay();
  }
  function layout() {
    const drawing = drawingLayer.firstElementChild;
    if (drawing) {
      const css = getComputedStyle(img);
      drawing.style.objectFit = css.objectFit;
      drawing.style.objectPosition = css.objectPosition;
      if (tracing) {
        const [x,y] = css.objectPosition.split(' ');
        const width = img.clientWidth;
        const height = img.clientHeight;
        const scale = Math.max(width / 920, height / 518);
        tracing.style.width = 920 * scale + 'px';
        tracing.style.height = 518 * scale + 'px';
        tracing.style.left = (width - 920 * scale) * parseFloat(x) / 100 + 'px';
        tracing.style.top = (height - 518 * scale) * parseFloat(y) / 100 + 'px';
      }
    }
  }
  function showMode(on) {
    comparison = on;
    panel.classList.toggle('is-photo', !on);
    track.hidden = !on;
    aperture.hidden = !on;
    switchLabel.textContent = on ? 'Только фото' : 'Сравнить с эскизом';
    switcher.setAttribute('aria-label', on ? 'Показать только фото' : 'Сравнить фото с эскизом');
  }
  function hide() {
    stopIntro(true);
    panel.hidden = true;
    updateReplay();
  }
  function cancelDrawing() {
    pending?.controller.abort();
    pending = null;
  }
  async function renderSource() {
    if (!visible || document.hidden || root.closest('[hidden]')) return;
    const src = img.currentSrc || img.getAttribute('src');
    if (!src || picture.hidden || img.hidden || !img.complete || !img.naturalWidth) {
      cancelDrawing();
      hide();
      return;
    }
    if (pending?.src === src) return;
    cancelDrawing();
    if (drawnUrl === src && drawingLayer.firstElementChild) {
      panel.hidden = false;
      layout();
      maybeIntro();
      return;
    }
    hide();
    const controller = new AbortController();
    pending = {src, controller};
    try {
      const sketch = await makeDrawing(img, src, controller.signal);
      if (controller.signal.aborted) return;
      sketch.className = 'proof-drawing';
      sketch.setAttribute('aria-hidden', 'true');
      drawingLayer.replaceChildren(sketch);
      drawnUrl = src;
      panel.hidden = false;
      layout();
      maybeIntro();
    } catch {
      if (!controller.signal.aborted) hide();
    } finally {
      if (pending?.controller === controller) pending = null;
    }
  }
  let queued = 0;
  function scheduleRender() {
    if (!visible || document.hidden) return;
    if (!queued) queued = requestAnimationFrame(() => { queued = 0; renderSource(); });
  }
  function suspend() {
    if (queued) cancelAnimationFrame(queued);
    queued = 0;
    cancelDrawing();
    stopIntro(true);
    drag = null;
  }
  let drag = null;
  function setAtX(clientX) {
    const bounds = track.getBoundingClientRect();
    if (bounds.width) setPosition((clientX - bounds.left) / bounds.width * 100);
  }
  track.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !event.isPrimary) return;
    takeControl();
    drag = {id:event.pointerId, x:event.clientX, y:event.clientY, horizontal:false};
    if (event.pointerType === 'mouse') {
      drag.horizontal = true;
      slider.focus({preventScroll:true});
      track.setPointerCapture(event.pointerId);
      setAtX(event.clientX);
    }
  });
  track.addEventListener('pointermove', event => {
    if (!drag || drag.id !== event.pointerId) return;
    if (!drag.horizontal) {
      const dx = Math.abs(event.clientX - drag.x), dy = Math.abs(event.clientY - drag.y);
      if (dx < 6 && dy < 6) return;
      if (dy > dx) { drag = null; return; }
      drag.horizontal = true;
      track.setPointerCapture(event.pointerId);
    }
    setAtX(event.clientX);
  });
  track.addEventListener('pointerup', event => {
    if (!drag || drag.id !== event.pointerId) return;
    setAtX(event.clientX);
    drag = null;
  });
  track.addEventListener('pointercancel', () => { drag = null; });
  track.addEventListener('lostpointercapture', () => { drag = null; });
  slider.addEventListener('focus', takeControl);
  slider.addEventListener('input', () => {
    const value = Number(slider.value);
    takeControl();
    setPosition(value);
  });
  switcher.addEventListener('click', () => { interacted = true; stopIntro(true); showMode(!comparison); });
  setPosition(restPosition);
  showMode(true);
  img.addEventListener('load', scheduleRender);
  img.addEventListener('error', () => { cancelDrawing(); hide(); });
  const mutations = new MutationObserver(scheduleRender);
  mutations.observe(picture, {subtree:true, attributes:true, attributeFilter:['src','srcset','sizes','media','hidden','style','class']});
  const resize = new ResizeObserver(() => { layout(); scheduleRender(); });
  resize.observe(img);
  const intersection = new IntersectionObserver(entries => {
    const entry = entries[entries.length - 1];
    visible = entry.isIntersecting && entry.intersectionRatio > 0;
    largeEnough = entry.intersectionRatio >= .28;
    if (visible) scheduleRender(); else suspend();
  }, {threshold:[0, .01, .28]});
  intersection.observe(root);
  document.addEventListener('visibilitychange', () => { if (document.hidden) suspend(); else scheduleRender(); });
  document.addEventListener('studio:route', () => {
    if (root.closest('[hidden]')) suspend(); else scheduleRender();
  });
  window.addEventListener('pagehide', suspend);
  window.addEventListener('pageshow', scheduleRender);
  reduce.addEventListener('change', () => { if (reduce.matches) stopIntro(true); updateReplay(); });
  instances.set(root, panel);
}
