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

// Keep native vertical scrolling and pinch zoom until the touch has a clear axis.
// The temporary strip contains only two stills. A video is not fetched by a drag.
export function albumSwipe(stage, getAlbum, select) {
  let touch, strip, track, playing, blockTap = false;
  const translate = x => 'translate3d(' + x + 'px,0,0)';
  function reset() {
    touch = null;
    playing?.cancel();
    strip?.remove();
    strip = track = playing = null;
  }
  function slide(frame) {
    const pane = document.createElement('span');
    pane.className = 'pr-swipe-pane';
    if (frame.video) {
      pane.classList.add('pr-swipe-video');
      pane.textContent = frame.caption || 'Видео';
    } else {
      if (frame.plan) pane.classList.add('pr-drawing');
      const image = new Image();
      image.alt = '';
      image.draggable = false;
      image.addEventListener('error', () => { pane.textContent = 'Изображение недоступно'; }, {once:true});
      image.src = frame.src;
      pane.append(image);
    }
    return pane;
  }
  function drag(event) {
    if (!touch || event.pointerId !== touch.id) return;
    const dx = event.clientX - touch.x;
    const dy = event.clientY - touch.y;
    if (!touch.locked) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 9) return;
      blockTap = true;
      if (Math.abs(dx) < Math.abs(dy) * 1.28) return reset();
      touch.locked = true;
      touch.width = touch.image.getBoundingClientRect().width;
      if (!touch.width) return reset();
      if (canMove()) {
        strip = document.createElement('span');
        strip.className = 'pr-swipe';
        strip.setAttribute('aria-hidden', 'true');
        track = document.createElement('span');
        track.className = 'pr-swipe-track';
        track.append(slide(touch.frame(0)));
        strip.append(track);
        stage.append(strip);
      }
    }
    const sign = dx < 0 ? 1 : -1;
    if (track && touch.sign !== sign) {
      const neighbor = slide(touch.frame(sign));
      neighbor.style.left = sign * 100 + '%';
      track.children[1]?.remove();
      track.append(neighbor);
    }
    touch.sign = sign;
    const dt = event.timeStamp - touch.time;
    if (dt > 0 && dx !== touch.dx) {
      touch.speed = (dx - touch.dx) / dt;
      touch.time = event.timeStamp;
    }
    touch.dx = dx;
    touch.shift = Math.sign(dx) * Math.min(Math.abs(dx), touch.width);
    if (track) track.style.transform = translate(touch.shift);
  }
  function release(event) {
    if (!touch || touch.id !== event.pointerId) return;
    if (event.type === 'pointerup') drag(event);
    const state = touch;
    touch = null;
    if (!state?.locked) return;
    const {sign, width, shift} = state;
    const speed = event.timeStamp - state.time < 90 ? -sign * state.speed : 0;
    const commit = event.type === 'pointerup' && speed > -.32 &&
      (Math.abs(shift) >= Math.min(94, width * .23) || (Math.abs(shift) >= 31 && speed > .46));
    // Keep the new caption and controls current while the strip settles above them.
    if (commit) {
      select(sign);
      if (strip) stage.append(strip);
    }
    if (!track || !canMove()) {
      strip?.remove();
      strip = track = null;
      return;
    }
    const end = commit ? -sign * width : 0;
    const duration = Math.round(130 + 135 * Math.abs(end - shift) / width);
    playing = track.animate([{transform:translate(shift)}, {transform:translate(end)}],
      {duration, easing:commit ? 'cubic-bezier(.15,.64,.27,1)' : 'cubic-bezier(.18,.8,.25,1)', fill:'both'});
    playing.addEventListener('finish', reset, {once:true});
  }
  stage.addEventListener('pointerdown', event => {
    reset();
    blockTap = false;
    if (event.pointerType !== 'touch' || !event.isPrimary || (window.visualViewport?.scale || 1) !== 1) return;
    const frame = getAlbum(event.target);
    const image = stage.querySelector(':scope > img, .pr-open > img');
    if (!frame || !image?.naturalWidth) return;
    touch = {id:event.pointerId, x:event.clientX, y:event.clientY, dx:0, speed:0, time:event.timeStamp, frame, image};
  });
  stage.addEventListener('pointermove', drag, {passive:true});
  // Chromium otherwise starts a native fling after a fast horizontal gesture
  // and consumes the next tap to stop it, even with touch-action:pan-y.
  stage.addEventListener('touchmove', event => {
    if (touch?.locked && event.touches.length === 1 && event.cancelable) event.preventDefault();
  }, {passive:false});
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) stage.addEventListener(name, release);
  stage.addEventListener('click', event => {
    if (blockTap && event.detail && event.target.closest('.pr-open')) {
      event.preventDefault();
      event.stopPropagation();
    }
    blockTap = false;
  }, true);
  return reset;
}

// Start with precisely the part visible in the card, then reveal the full image.
export function expandPhoto(source, stage, dialog) {
  const image = stage.querySelector(':scope > img');
  if (!canMove() || !source?.naturalWidth || !image || !matchMedia('(max-width: 860px)').matches) return;
  const box = source.getBoundingClientRect();
  const dest = stage.getBoundingClientRect();
  if (!visible(box) || !visible(dest)) return;
  const ratio = source.naturalWidth / source.naturalHeight;
  const contained = getComputedStyle(source).objectFit === 'contain';
  const width = (contained ? Math.min : Math.max)(box.width, box.height * ratio);
  const height = width / ratio;
  const scale = width / Math.min(dest.width, dest.height * ratio);
  const x = box.left + box.width / 2 - dest.left - dest.width / 2;
  const y = box.top + box.height / 2 - dest.top - dest.height / 2;
  const cutX = Math.max(0, (dest.width - Math.min(width, box.width) / scale) / 2);
  const cutY = Math.max(0, (dest.height - Math.min(height, box.height) / scale) / 2);
  dialog.classList.add('pr-photo-entry');
  image.classList.add('pr-photo-arrival');
  image.animate([
    {transform:'translate3d(' + x + 'px,' + y + 'px,0) scale(' + scale + ')', clipPath:'inset(' + cutY + 'px ' + cutX + 'px)'},
    {transform:'none', clipPath:'inset(0)'}
  ], {duration:315, easing});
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
