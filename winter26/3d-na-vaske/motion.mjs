const instances = new WeakMap();
const revealTargets = [
  '.tech-strip', '.section-head', '.services-head', '#faq > div:first-child',
  '.contact-section > div:first-child', '.sc-works > .sc-card:nth-child(-n+4)',
  '.sc-media > .sc-card:nth-child(-n+2)', '.sc-review-grid > .sc-review:nth-child(-n+2)',
].join(',');

export function mountMotion(root = document) {
  const host = root.documentElement || root;
  instances.get(host)?.();
  const doc = host.ownerDocument;
  const view = doc.defaultView;
  const preference = view.matchMedia('(prefers-reduced-motion: reduce)');
  const calculator = host.querySelector('#calculator-body');
  const played = new WeakSet();
  const active = new Map();
  let viewport;
  let priceChanges;
  let previousPrice = '';
  host.setAttribute('data-studio-motion', '');

  function isVisible(element) {
    if (!element || doc.hidden || preference.matches) return false;
    const box = element.getBoundingClientRect();
    return box.bottom > 0 && box.top < view.innerHeight && box.height > 0;
  }
  function finish(element) {
    const effect = active.get(element);
    if (!effect) return;
    view.clearTimeout(effect.timer);
    element.classList.remove(effect.className);
    active.delete(element);
    viewport?.unobserve(element);
  }
  function play(element, className, duration) {
    if (!viewport || active.has(element) || !isVisible(element)) return;
    if (className === 'studio-enter' && element.contains(doc.activeElement)) return;
    element.classList.add(className);
    active.set(element, {className, timer:view.setTimeout(() => finish(element), duration)});
    viewport.observe(element);
  }

  function watchQuote(visible) {
    priceChanges?.disconnect();
    priceChanges = undefined;
    if (!visible || !calculator || !view.MutationObserver) return;
    previousPrice = calculator.querySelector('[data-c="total"]')?.textContent || '';
    priceChanges = new view.MutationObserver(() => {
      const total = calculator.querySelector('[data-c="total"]');
      const price = total?.textContent || '';
      if (price === previousPrice) return;
      if (previousPrice && price.includes('₽')) play(total.closest('.vcalc-quote'), 'studio-quote-update', 720);
      previousPrice = price;
    });
    priceChanges.observe(calculator,{childList:true, characterData:true, subtree:true});
  }
  function configure() {
    viewport?.disconnect();
    viewport = undefined;
    watchQuote(false);
    for (const element of [...active.keys()]) finish(element);
    if (preference.matches || doc.hidden || !view.IntersectionObserver) return;
    viewport = new view.IntersectionObserver((entries, current) => {
      if (current !== viewport) return;
      for (const {isIntersecting,target} of entries) {
        if (target === calculator) { watchQuote(isIntersecting); continue; }
        if (!isIntersecting) { finish(target); continue; }
        if (active.has(target)) continue;
        if (!played.has(target) && target.matches(revealTargets)) {
          played.add(target);
          play(target, 'studio-enter', 1050);
          if (!active.has(target)) viewport.unobserve(target);
        }
      }
    });
    host.querySelectorAll(revealTargets).forEach(element => {
      if (!played.has(element) && !element.closest('[hidden]')) viewport.observe(element);
    });
    if (calculator) viewport.observe(calculator);
  }
  function onToggle(event) {
    const details = event.target;
    if (details.open && details.matches('.service-row,.sc-faq,.request-guide,.vcalc-breakdown')) {
      finish(details);
      play(details, 'studio-disclose', 510);
    } else finish(details);
  }
  function onFilterClick(event) {
    const filter = event.target.closest?.('.sc-filter');
    if (!filter) return;
    const grid = filter.closest('#works-body')?.querySelector('.sc-works');
    if (grid) {
      finish(grid);
      play(grid,'studio-refilter',420);
    }
  }
  host.addEventListener('toggle',onToggle,true);
  host.addEventListener('click',onFilterClick);
  doc.addEventListener('visibilitychange',configure);
  preference.addEventListener('change',configure);
  configure();
  function cleanup() {
    if (instances.get(host) !== cleanup) return;
    viewport?.disconnect();
    watchQuote(false);
    for (const element of [...active.keys()]) finish(element);
    host.removeEventListener('toggle',onToggle,true);
    host.removeEventListener('click',onFilterClick);
    doc.removeEventListener('visibilitychange',configure);
    preference.removeEventListener('change',configure);
    host.removeAttribute('data-studio-motion');
    instances.delete(host);
  }
  instances.set(host,cleanup);
  return cleanup;
}
