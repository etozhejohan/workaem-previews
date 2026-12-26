(() => {
  'use strict';
  const search = new URLSearchParams(location.search);
  const back = document.querySelector('[data-case-back]');
  const pager = document.querySelector('[data-case-navigation]');
  const slug = pager.dataset.caseNavigation;
  const hopKey = 'bp-showcase-hop-v1';
  let incoming;
  try {
    const hop = JSON.parse(sessionStorage.getItem(hopKey));
    sessionStorage.removeItem(hopKey);
    if (hop && !hop.anchor && Date.now() - hop.time < 120000) incoming = hop;
  } catch (_) { /* Storage is optional for ordinary case links. */ }
  const origin = history.state?.bpShowcase || incoming;
  const fromHome = origin?.slug === slug && Array.isArray(origin.order) && origin.order.includes(slug) &&
    !search.has('view') && !search.has('selection') && !search.has('sector');
  const direction = search.get('direction') || document.documentElement.dataset.previewDirection || (fromHome && 'sites');
  if (direction) {
    const projects = JSON.parse(document.getElementById('bp-data').textContent).projects;
    const sector = search.get('sector') || document.documentElement.dataset.previewSector;
    // Use the order on the home page, including the current task filter. Only
    // published project data can supply link destinations or captions.
    const home = fromHome && direction === 'sites';
    const group = home ? [...new Set(origin.order)].map(id => projects.find(p => p.slug === id)).filter(Boolean) : projects;
    const nav = window.BPRender.caseNavigation(group, slug, direction, sector);
    if (nav) {
      back.setAttribute('href', nav.back);
      back.textContent = nav.title;
      pager.innerHTML = nav.pager;
      document.querySelector('[data-pj] [data-sheet] span').textContent = nav.position;
      if (home) {
        const anchor = (origin.source === 'works' ? '#work-' : '#show-') + slug;
        const all = pager.querySelector('.pager__all');
        back.setAttribute('href', anchor);
        all.setAttribute('href', anchor);
        try { history.replaceState({...history.state, bpShowcase: origin}, ''); } catch (_) {}
        const handoff = (link, state) => link.addEventListener('click', event => {
          if (event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
          try { sessionStorage.setItem(hopKey, JSON.stringify({...state, time: Date.now()})); } catch (_) {}
        });
        [back, all].forEach(link => handoff(link, {...origin, anchor}));
        pager.querySelectorAll('.pager__link').forEach(link => {
          const path = new URL(link.href).pathname;
          const next = group.find(p => path.endsWith('/portfolio/' + encodeURIComponent(p.slug) + '/'));
          if (next) handoff(link, {...origin, slug: next.slug});
        });
      }
    }
  }
  delete document.documentElement.dataset.casePending;
  const collection = new URL(back.href).searchParams.get('direction') || 'all';
  document.querySelectorAll('[data-nav-direction]').forEach(link => {
    if (link.dataset.navDirection === collection) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
})();
