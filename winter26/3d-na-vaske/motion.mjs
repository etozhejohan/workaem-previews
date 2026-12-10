const instances = new WeakMap();
const reveal = [
  '.section-head', '.services-head', '#faq > div:first-child', '.contact-section > div:first-child',
  '.sc-works > .sc-card:nth-child(-n+4)', '.sc-media > .sc-card:nth-child(-n+2)',
  '.sc-review-grid > .sc-review:nth-child(-n+2)'
].join(',');

export function mountMotion(root = document) {
  const host = root.documentElement || root;
  instances.get(host)?.();
  const doc = host.ownerDocument;
  const view = doc.defaultView;
  const preference = view.matchMedia('(prefers-reduced-motion: reduce)');
  const seen = new WeakSet();
  let observer;
  const pending = new Set();
  host.setAttribute('data-studio-motion', '');

  function clearEntering() {
    host.querySelectorAll('.studio-enter').forEach(element => element.classList.remove('studio-enter'));
  }
  function configure() {
    observer?.disconnect();
    pending.clear();
    clearEntering();
    if (preference.matches || !view.IntersectionObserver) return;
    const targets = [...host.querySelectorAll(reveal)].filter(element =>
      !seen.has(element) && !element.closest('[hidden]'));
    if (!targets.length) return;
    observer = new view.IntersectionObserver((entries, current) => {
      if (current !== observer) return;
      for (const {isIntersecting,target} of entries) {
        if (!isIntersecting || !pending.delete(target)) continue;
        observer.unobserve(target);
        seen.add(target);
        if (!target.contains(doc.activeElement) && !doc.hidden) target.classList.add('studio-enter');
      }
      if (!pending.size) observer.disconnect();
    }, {rootMargin:'0px 0px -8px 0px'});
    targets.forEach(target => { pending.add(target); observer.observe(target); });
  }
  function onAnimationEnd(event) {
    if (event.animationName === 'studio-rise') event.target.classList.remove('studio-enter');
  }
  function onFilterClick(event) {
    const filter = event.target.closest?.('.sc-filter');
    if (!filter || preference.matches) return;
    filter.closest('#works-body')?.querySelector('.sc-works')?.setAttribute('data-refiltered','');
    for (const target of pending) {
      if (target.isConnected) continue;
      observer.unobserve(target);
      pending.delete(target);
    }
    if (!pending.size) observer?.disconnect();
  }
  host.addEventListener('animationend',onAnimationEnd);
  host.addEventListener('animationcancel',onAnimationEnd);
  host.addEventListener('click',onFilterClick);
  preference.addEventListener('change',configure);
  configure();
  function cleanup() {
    if (instances.get(host) !== cleanup) return;
    observer?.disconnect();
    preference.removeEventListener('change',configure);
    host.removeEventListener('animationend',onAnimationEnd);
    host.removeEventListener('animationcancel',onAnimationEnd);
    host.removeEventListener('click',onFilterClick);
    clearEntering();
    host.querySelectorAll('.sc-works[data-refiltered]').forEach(grid => grid.removeAttribute('data-refiltered'));
    host.removeAttribute('data-studio-motion');
    instances.delete(host);
  }
  instances.set(host,cleanup);
  return cleanup;
}
