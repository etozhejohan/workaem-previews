const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const easing = 'cubic-bezier(.2,.72,.24,1)';

function canMove() {
  return !reduced.matches && !document.hidden && (window.visualViewport?.scale || 1) === 1
    && typeof Element.prototype.animate === 'function';
}

function visible(rect) {
  const width = Math.min(innerWidth, rect.right) - Math.max(0, rect.left);
  const height = Math.min(innerHeight, rect.bottom) - Math.max(0, rect.top);
  return width >= 64 && height >= 48;
}

// Each end has its own crop. Moving the original photograph under an animated
// clipping rectangle keeps its pixels in proportion between landscape and portrait.
function crop(box, width, height, position) {
  const scale = Math.max(box.width / width, box.height / height);
  const [x, y] = position.split(' ').map(value => value.endsWith('%') ? parseFloat(value) / 100 : .5);
  const left = (box.width - width * scale) * x;
  const top = (box.height - height * scale) * (y ?? .5);
  return {
    transform:'translate3d(' + (box.left + left) + 'px,' + (box.top + top) + 'px,0) scale(' + scale + ')',
    clipPath:'inset(' + [-top, width * scale - box.width + left, height * scale - box.height + top, -left]
      .map(value => Math.max(0, value / scale) + 'px').join(' ') + ')'
  };
}

export function projectMotion(layout, frameArea) {
  let pending = null;
  let stop = null;

  function cancel() {
    stop?.();
    stop = null;
  }

  function capture(event) {
    pending = null;
    if (!canMove() || event.button || event.altKey || event.shiftKey || event.ctrlKey || event.metaKey) return;
    if (event.target.closest('[data-save-project]')) return;
    const card = event.target.closest('.pr-project, .showcase-project, .selection-work[data-project-index]');
    const image = card?.querySelector('img');
    if (!image?.naturalWidth || !image.complete) return;
    const box = (image.closest('.showcase-plate, .pr-cover') || image).getBoundingClientRect();
    if (!visible(box)) return;
    const source = {url:image.currentSrc || image.src, image, box, position:getComputedStyle(image).objectPosition};
    pending = source;
    // Both the route change and the project selection happen synchronously.
    setTimeout(() => { if (pending === source) pending = null; }, 0);
  }

  function enter() {
    cancel();
    const from = pending;
    pending = null;
    if (!from || !canMove() || frameArea.dataset.mode !== 'single') return;
    const target = frameArea.querySelector('.pr-open:not(.pr-drawing) > img, .pr-external-image');
    if (!target || from.url !== (target.currentSrc || target.src)) return;
    layout.classList.add('pr-flight-active');
    const to = target.getBoundingClientRect();
    if (!visible(to)) {
      layout.classList.remove('pr-flight-active');
      return;
    }

    const image = document.createElement('img');
    image.alt = '';
    image.className = 'pr-photo-flight';
    image.setAttribute('aria-hidden', 'true');
    image.draggable = false;
    image.src = from.url;
    // Limit the composited layer to the larger of the two rendered photographs.
    const ratio = from.image.naturalWidth / from.image.naturalHeight;
    const width = Math.max(from.box.width, to.width, from.box.height * ratio, to.height * ratio);
    const height = width / ratio;
    if (width > innerWidth * 3 || height > innerHeight * 3) {
      layout.classList.remove('pr-flight-active');
      return;
    }
    image.style.width = width + 'px';
    image.style.height = height + 'px';
    document.body.append(image);
    target.loading = 'eager';
    const listeners = new AbortController();
    const options = {signal:listeners.signal, passive:true, capture:true};
    const initialX = scrollX;
    const initialY = scrollY;
    const timing = {duration:matchMedia('(max-width: 700px)').matches ? 395 : 485, easing, fill:'both'};
    const flight = image.animate([
      crop(from.box, width, height, from.position),
      crop(to, width, height, getComputedStyle(target).objectPosition)
    ], timing);
    const arrival = target.animate([{opacity:0}, {opacity:0, offset:.68}, {opacity:1}], timing);
    stop = () => {
      listeners.abort();
      flight.cancel();
      arrival.cancel();
      image.remove();
      layout.classList.remove('pr-flight-active');
      stop = null;
    };
    const finish = stop;
    flight.addEventListener('finish', finish, options);
    image.addEventListener('error', finish, options);
    target.addEventListener('error', finish, options);
    reduced.addEventListener('change', finish, options);
    for (const name of ['pointerdown', 'keydown', 'pagehide', 'resize', 'popstate']) window.addEventListener(name, finish, options);
    document.addEventListener('visibilitychange', finish, options);
    window.addEventListener('scroll', () => {
      if (Math.abs(scrollY - initialY) > 1 || Math.abs(scrollX - initialX) > 1) finish();
    }, options);
  }

  function previousImage() {
    cancel();
    if (pending || !canMove() || frameArea.dataset.mode !== 'single' || !frameArea.getClientRects().length) return null;
    const image = frameArea.querySelector('.pr-open > img');
    if (!image?.naturalWidth) return null;
    return {image, plan:image.parentElement.classList.contains('pr-drawing')};
  }

  function turn(previous, direction) {
    const next = frameArea.querySelector('.pr-open > img');
    if (!previous || !next || !canMove() || next.src === previous.image.src || frameArea.dataset.mode !== 'single') return;
    const sheet = document.createElement('span');
    sheet.className = 'pr-frame-sheet';
    sheet.classList.toggle('pr-drawing', previous.plan);
    sheet.setAttribute('aria-hidden', 'true');
    sheet.append(previous.image);
    frameArea.append(sheet);
    const sign = direction === 'previous' ? -1 : 1;
    const listeners = new AbortController();
    const options = {signal:listeners.signal, once:true};
    let outgoing;
    let incoming;
    let waitForImage;
    const finish = () => {
      clearTimeout(waitForImage);
      listeners.abort();
      outgoing?.cancel();
      incoming?.cancel();
      sheet.remove();
      if (stop === finish) stop = null;
    };
    stop = finish;
    function expose() {
      clearTimeout(waitForImage);
      if (!next.naturalWidth || !next.isConnected || !canMove()) return finish();
      const timing = {duration:360, easing, fill:'both'};
      outgoing = sheet.animate([
        {clipPath:'inset(0)', transform:'translateX(0)'},
        {clipPath:sign > 0 ? 'inset(0 100% 0 0)' : 'inset(0 0 0 100%)', transform:'translateX(' + (-sign * 6) + '%)'}
      ], timing);
      incoming = next.animate([
        {transform:'translateX(' + (sign * 3.5) + '%) scale(1.075)'},
        {transform:'translateX(0) scale(1)'}
      ], timing);
      outgoing.addEventListener('finish', finish, options);
    }
    reduced.addEventListener('change', finish, options);
    if (next.complete) expose();
    else {
      // Avoid showing the previous picture under the new caption on a slow connection.
      waitForImage = setTimeout(finish, 340);
      next.addEventListener('load', expose, options);
      next.addEventListener('error', finish, options);
    }
  }

  document.addEventListener('click', capture, true);
  function destroy() {
    cancel();
    pending = null;
    document.removeEventListener('click', capture, true);
  }
  return {enter, previousImage, turn, cancel, destroy};
}
