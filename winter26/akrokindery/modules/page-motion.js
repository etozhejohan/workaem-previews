const targets = [
  '#programs .akp-card',
  '#coach .akd-poster',
  '#media .ak-media__card',
  '#faq .akd-question',
  '#contact .visit-copy',
  '#contact address',
].join(',');

const arriving = 'ak-motion-enter';
const visited = new WeakSet();
let intersections;
let preference;
let paused = false;
let coachSeen = false;

function stopArrivals() {
  for (const element of document.querySelectorAll('.' + arriving)) element.classList.remove(arriving);
}

function enter(entries) {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    const element = entry.target;
    intersections.unobserve(element);
    if (!element.isConnected || visited.has(element)) continue;
    visited.add(element);
    if (element.classList.contains('akd-poster')) {
      if (coachSeen) continue;
      coachSeen = true;
    }
    if (paused || preference.matches || document.documentElement.dataset.motion === 'paused') continue;
    if (!element.matches(':focus-within')) element.classList.add(arriving);
  }
}

function observeElement(element) {
  if (!visited.has(element)) intersections.observe(element);
}

export function observePageMotion() {
  if (!('IntersectionObserver' in window) || !window.matchMedia) return;
  if (!intersections) {
    preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    intersections = new IntersectionObserver(enter, {rootMargin: '0px 0px 12px 0px'});
    preference.addEventListener?.('change', event => { if (event.matches) stopArrivals(); });
    document.addEventListener('akro:motion', event => {
      paused = Boolean(event.detail?.paused);
      if (paused) stopArrivals();
    });
    document.addEventListener('focusin', event => event.target.closest?.('.' + arriving)?.classList.remove(arriving));
    const finish = event => {
      if (event.animationName === 'ak-page-arrival') event.target.classList.remove(arriving);
    };
    document.addEventListener('animationend', finish);
    document.addEventListener('animationcancel', finish);
  }
  intersections.disconnect();
  document.querySelectorAll(targets).forEach(observeElement);
}
