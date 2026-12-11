const mounts = new WeakMap();

/** Animate the existing heading once. Accessible and selectable text stays in place. */
export function mountTitleMotion(hero) {
  if (!hero) return () => {};
  mounts.get(hero)?.();
  const heading = hero.querySelector('#hero-title');
  const doc = hero.ownerDocument;
  const view = doc.defaultView;
  if (!heading || !view) return () => {};
  const reduced = view.matchMedia('(prefers-reduced-motion: reduce)');
  const events = new view.AbortController();
  const listenerOptions = {signal:events.signal};
  let observer;
  let timeout;
  let seen = false;
  let inside = false;

  function finish() {
    hero.removeAttribute('data-title-enter');
    view.clearTimeout(timeout);
    if (seen) {
      observer?.disconnect();
      view.removeEventListener('scroll',measure);
      view.removeEventListener('resize',measure);
    }
  }
  function show() {
    if (seen || !inside || doc.hidden || reduced.matches) return;
    seen = true;
    hero.setAttribute('data-title-enter','');
    // Also clears if the stylesheet is unavailable or an editor replaces the heading.
    timeout = view.setTimeout(finish,1550);
  }
  function measure() {
    const rect = heading.getBoundingClientRect();
    inside = rect.height > 0 && rect.bottom > 0 && rect.top < view.innerHeight;
    if (inside) show();
    else finish();
  }
  function preferenceChanged() {
    if (doc.hidden || reduced.matches) finish();
    else measure();
  }
  hero.setAttribute('data-title-motion','');
  let target;
  try { target = doc.getElementById(decodeURIComponent(view.location.hash.slice(1))); }
  catch { /* An unknown fragment uses the normal viewport check. */ }
  const deepLink = target && target !== doc.body && !target.contains(heading) && !heading.contains(target);
  if (!deepLink) {
    if ('IntersectionObserver' in view) {
      observer = new view.IntersectionObserver(entries => {
        inside = entries.some(entry => entry.isIntersecting && entry.intersectionRatio > 0);
        if (inside) show();
        else finish();
      }, {threshold:[0,.12]});
      observer.observe(heading);
    } else {
      view.addEventListener('scroll',measure,{...listenerOptions,passive:true});
      view.addEventListener('resize',measure,listenerOptions);
      measure();
    }
    reduced.addEventListener('change',preferenceChanged,listenerOptions);
    doc.addEventListener('visibilitychange',preferenceChanged,listenerOptions);
    heading.addEventListener('animationend',event => {
      if (event.animationName === 'studio-title-settle') finish();
    },listenerOptions);
  }
  const dispose = () => {
    if (mounts.get(hero) !== dispose) return;
    events.abort();
    observer?.disconnect();
    finish();
    hero.removeAttribute('data-title-motion');
    mounts.delete(hero);
  };
  mounts.set(hero,dispose);
  return dispose;
}
