export function mountSheetMotion(sheet) {
  const heading = sheet?.querySelector('.selection-heading');
  if (!heading || sheet.classList.contains('sheet-motion')) return;
  sheet.classList.add('sheet-motion');
  const mobile = matchMedia('(max-width: 540px), (pointer: coarse) and (max-width: 940px) and (max-height: 540px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let drag = null;
  let motion = null;

  function reset() {
    if (drag && heading.hasPointerCapture(drag.id)) heading.releasePointerCapture(drag.id);
    drag = null;
    motion?.cancel();
    motion = null;
    sheet.style.removeProperty('transform');
    sheet.removeAttribute('data-sheet-exit');
    sheet.removeAttribute('data-sheet-drag');
  }

  function settle(dismiss) {
    const from = getComputedStyle(sheet).transform;
    drag = null;
    motion?.cancel();
    sheet.setAttribute('data-sheet-drag', '');
    sheet.style.removeProperty('transform');
    const finish = () => {
      if (dismiss && sheet.open) sheet.close();
      reset();
    };
    if (reduced.matches || !sheet.animate || !sheet.open) return finish();
    if (dismiss) sheet.setAttribute('data-sheet-exit', '');
    const animation = sheet.animate([
      {transform: from}, {transform: dismiss ? 'translateY(100%)' : 'translateY(0)'},
    ], {duration: dismiss ? 190 : 240, easing: dismiss ? 'cubic-bezier(.36,0,.7,.56)' : 'cubic-bezier(.18,.78,.26,1)', fill: 'both'});
    motion = animation;
    animation.onfinish = () => {
      if (motion !== animation) return;
      if (dismiss) finish();
      else {
        animation.cancel();
        motion = null;
      }
    };
  }

  const closing = () => sheet.hasAttribute('data-sheet-exit');
  heading.addEventListener('pointerdown', event => {
    if (!mobile.matches || !event.isPrimary || event.button || closing() || event.target.closest('button,a')) return;
    const transform = getComputedStyle(sheet).transform;
    const start = transform === 'none' ? 0 : new DOMMatrixReadOnly(transform).m42;
    motion?.cancel();
    motion = null;
    sheet.setAttribute('data-sheet-drag', '');
    sheet.style.transform = 'translateY(' + start + 'px)';
    drag = {id:event.pointerId, y:event.clientY, start, distance:0, speed:0, last:event.timeStamp};
    heading.setPointerCapture(event.pointerId);
  });
  heading.addEventListener('pointermove', event => {
    if (event.pointerId !== drag?.id) return;
    const distance = event.clientY - drag.y;
    const elapsed = event.timeStamp - drag.last;
    if (elapsed > 0) drag.speed = (distance - drag.distance) / elapsed;
    drag.last = event.timeStamp;
    drag.distance = distance;
    sheet.style.transform = 'translateY(' + Math.max(0, drag.start + distance) + 'px)';
  });
  heading.addEventListener('pointerup', event => {
    if (event.pointerId !== drag?.id) return;
    const threshold = Math.min(115, Math.max(58, sheet.offsetHeight * .24));
    const flick = event.timeStamp - drag.last < 100 && drag.speed > .55 && drag.distance > 26;
    settle(drag.distance >= threshold || flick);
  });
  function cancelDrag(event) {
    if (event.pointerId === drag?.id) settle(false);
  }
  heading.addEventListener('pointercancel', cancelDrag);
  heading.addEventListener('lostpointercapture', cancelDrag);

  // Keep normal close() synchronous for project links and route changes.
  sheet.addEventListener('click', event => {
    if (!mobile.matches || !sheet.open) return;
    if (!event.target.closest('.selection-heading .selection-cross')) {
      if (event.target !== sheet) return;
      const rect = sheet.getBoundingClientRect();
      if (event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom) return;
    }
    event.stopPropagation();
    if (!closing()) settle(true);
  }, true);
  sheet.addEventListener('cancel', event => {
    if (!mobile.matches || !event.cancelable) return;
    event.preventDefault();
    if (!closing()) settle(true);
  });
  const preview = sheet.querySelector('.selection-preview');
  preview?.addEventListener('toggle', () => {
    if (!mobile.matches || !preview.open || !sheet.open || closing()) return;
    const text = preview.querySelector('p');
    if (text) text.scrollTop = 0;
    // On short screens the expanded preview changes the scrolling container
    // from the list to the sheet. Keep its summary below the sticky header.
    const box = preview.getBoundingClientRect();
    const clipped = box.bottom - sheet.getBoundingClientRect().bottom + 12;
    const header = heading.getBoundingClientRect();
    const quote = sheet.querySelector('.selection-estimate')?.getBoundingClientRect();
    const anchor = quote?.height && sheet.clientHeight - header.height - quote.height > 200 ? quote : box;
    const available = anchor.top - header.bottom - 8;
    if (clipped > 0 && available > 0) sheet.scrollTop += Math.min(clipped, available);
  });
  sheet.addEventListener('close', reset);
  document.addEventListener('studio:route', reset);
  function preferenceChanged() {
    if (closing() && sheet.open) sheet.close();
    reset();
  }
  mobile.addEventListener('change', preferenceChanged);
  reduced.addEventListener('change', preferenceChanged);
}
