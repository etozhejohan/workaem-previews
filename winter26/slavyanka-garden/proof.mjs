const instances = new WeakMap();
const restPosition = 22;
const introKey = 'mv-architecture.proof-intro.v1';

const standardCovers = new Map([
  ['hero.webp', 'hero-drawing.webp'],
  ['hero-small.webp', 'hero-drawing-small.webp'],
].map(([cover, drawing]) => [
  new URL('./assets/' + cover, import.meta.url).href,
  new URL('./assets/' + drawing, import.meta.url).href,
]));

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
  const drawingLayer = makeElement('div', 'proof-drawing-layer', panel);
  const track = makeElement('div', 'proof-track', panel);
  const slider = makeElement('input', 'proof-range', track);
  slider.type = 'range';
  slider.min = '0';
  slider.max = '100';
  slider.step = '1';
  slider.setAttribute('aria-label', 'Доля эскиза на обложке');
  const divider = makeElement('div', 'proof-divider', track);
  divider.setAttribute('aria-hidden', 'true');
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
  let position = restPosition;
  let comparison = true;
  let visible = false;
  let drawnUrl = '';
  let pending = null;
  let introFrame = 0;
  let introSeen = false;
  try { introSeen = sessionStorage.getItem(introKey) === '1'; } catch { /* optional preference */ }

  function setPosition(value) {
    position = Math.min(100, Math.max(0, value));
    panel.style.setProperty('--proof-split', position.toFixed(2) + '%');
    slider.value = String(Math.round(position));
    slider.setAttribute('aria-valuetext', Math.round(position) + '% эскиза');
    modeLabel.hidden = position < 17;
  }
  function stopIntro(finish = false) {
    if (!introFrame) return;
    cancelAnimationFrame(introFrame);
    introFrame = 0;
    if (finish) setPosition(restPosition);
  }
  function maybeIntro() {
    if (introSeen || panel.hidden || !visible || document.hidden || !comparison) return;
    introSeen = true;
    try { sessionStorage.setItem(introKey, '1'); } catch { /* optional preference */ }
    if (reduce.matches) return;
    const start = performance.now();
    const ease = n => n * n * (3 - 2 * n);
    setPosition(0);
    function tick(now) {
      const t = Math.min(1, (now - start) / 1520);
      setPosition(t < .55 ? 63 * ease(t / .55) : 63 - (63 - restPosition) * ease((t - .55) / .45));
      introFrame = t < 1 ? requestAnimationFrame(tick) : 0;
    }
    introFrame = requestAnimationFrame(tick);
  }
  function layout() {
    const drawing = drawingLayer.firstElementChild;
    if (drawing) {
      const css = getComputedStyle(img);
      drawing.style.objectFit = css.objectFit;
      drawing.style.objectPosition = css.objectPosition;
    }
  }
  function showMode(on) {
    comparison = on;
    panel.classList.toggle('is-photo', !on);
    track.hidden = !on;
    drawingLayer.hidden = !on;
    switchLabel.textContent = on ? 'Только фото' : 'Сравнить с эскизом';
    switcher.setAttribute('aria-label', on ? 'Показать только фото' : 'Сравнить фото с эскизом');
  }
  function hide() {
    stopIntro(true);
    panel.hidden = true;
  }
  function cancelDrawing() {
    pending?.controller.abort();
    pending = null;
  }
  async function renderSource() {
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
    if (!queued) queued = requestAnimationFrame(() => { queued = 0; renderSource(); });
  }
  let drag = null;
  function setAtX(clientX) {
    const bounds = track.getBoundingClientRect();
    if (bounds.width) setPosition((clientX - bounds.left) / bounds.width * 100);
  }
  track.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !event.isPrimary) return;
    stopIntro();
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
  slider.addEventListener('input', () => { stopIntro(); setPosition(Number(slider.value)); });
  switcher.addEventListener('click', () => { stopIntro(true); showMode(!comparison); });
  setPosition(restPosition);
  showMode(true);
  img.addEventListener('load', scheduleRender);
  img.addEventListener('error', () => { cancelDrawing(); hide(); });
  const mutations = new MutationObserver(scheduleRender);
  mutations.observe(picture, {subtree:true, attributes:true, attributeFilter:['src','srcset','sizes','media','hidden','style','class']});
  const resize = new ResizeObserver(() => { layout(); scheduleRender(); });
  resize.observe(img);
  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) maybeIntro(); else stopIntro(true);
  });
  intersection.observe(root);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopIntro(true); else maybeIntro(); });
  reduce.addEventListener('change', () => { if (reduce.matches) stopIntro(true); });
  scheduleRender();
  instances.set(root, panel);
}
