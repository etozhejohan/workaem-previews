(() => {
  'use strict';
  const tabs = Array.from(document.querySelectorAll('[data-lab-tab]'));
  const panels = Array.from(document.querySelectorAll('[data-lab-panel]'));
  if (!tabs.length) return;

  const list = tabs[0].parentElement;
  const counter = document.querySelector('[data-lab-pos]');
  function select(key, sync) {
    const next = tabs.find(tab => tab.dataset.labTab === key) || tabs[0];
    const current = next.dataset.labTab;
    const reduce = document.documentElement.dataset.motion === 'less' || matchMedia('(prefers-reduced-motion: reduce)').matches;
    counter.textContent = (tabs.indexOf(next) + 1) + ' / ' + tabs.length;
    if (list.scrollWidth > list.clientWidth) {
      const center = next.getBoundingClientRect().left - list.getBoundingClientRect().left + (next.offsetWidth - list.clientWidth) / 2;
      list.scrollBy({ left: center, behavior: reduce || !sync ? 'instant' : 'smooth' });
    }
    tabs.forEach(tab => {
      tab.setAttribute('aria-selected', String(tab === next));
      tab.tabIndex = tab === next ? 0 : -1;
    });
    panels.forEach(panel => {
      const entering = panel.hidden && panel.dataset.labPanel === current;
      panel.hidden = panel.dataset.labPanel !== current;
      if (entering && sync && !reduce) {
        panel.animate([{ opacity: .55, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }],
          {duration: 250, easing: 'cubic-bezier(.16,1,.3,1)'});
      }
    });
    if (sync) {
      const url = new URL(location.href);
      url.hash = current;
      if (location.href !== url.href) history.pushState(null, '', url.href);
    }
    window.dispatchEvent(new Event('resize'));
  }
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => select(tab.dataset.labTab, true));
    tab.addEventListener('keydown', event => {
      const options = { ArrowRight: i + 1, ArrowLeft: i - 1, End: tabs.length - 1, Home: 0 };
      if (!Object.hasOwn(options, event.key)) return;
      event.preventDefault();
      const next = tabs[(options[event.key] + tabs.length) % tabs.length];
      select(next.dataset.labTab, true);
      next.focus();
    });
  });
  document.querySelectorAll('[data-lab-step]').forEach(button => {
    button.addEventListener('click', () => {
      const index = tabs.findIndex(tab => tab.getAttribute('aria-selected') === 'true');
      const next = tabs[(index + Number(button.dataset.labStep) + tabs.length) % tabs.length];
      select(next.dataset.labTab, true);
    });
  });
  const restore = () => select(location.hash.slice(1), false);
  window.addEventListener('hashchange', restore);
  restore();
})();
