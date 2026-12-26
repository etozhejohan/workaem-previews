/* The offer stays put. Only an explicit action changes the project. */
(() => {
  'use strict';
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const motion = () => root.dataset.motion !== 'less' && !reduced.matches;
  const showcase = document.querySelector('[data-studio-hero] .showroom');
  if (!showcase) return;
  // Leave the gallery controls visible. Reopening preferences from the footer
  // uses the ordinary floating banner so the visitor keeps their scroll position.
  const consent = document.querySelector('[data-cookie]');
  if (consent && !consent.hidden) {
    showcase.closest('[data-studio-hero]').append(consent);
    document.querySelector('[data-cookie-settings]')?.addEventListener('click', () => {
      document.body.append(consent);
    }, {capture:true, once:true});
  }
  const slides = [...showcase.querySelectorAll('[data-studio-slide]')];
  const picks = [...showcase.querySelectorAll('[data-select-slide]')];
  const expand = document.querySelector('.studio-works__expand');
  const grid = document.getElementById('selected-sites');
  const cards = [...(grid?.children || [])];
  const matches = (card, scope) => scope === 'all' ||
    [...card.querySelectorAll('[data-for]')].some(item => item.dataset.for === scope);
  const hopKey = 'bp-showcase-hop-v1';
  // A native Back restores this history entry. Explicit returns use a one-use
  // handoff in the same tab and an ordinary fragment pointing to the project.
  const saved = history.state?.bpShowcase;
  let returning;
  try {
    const hop = JSON.parse(sessionStorage.getItem(hopKey));
    sessionStorage.removeItem(hopKey);
    if (hop?.anchor && hop.anchor === location.hash && Date.now() - hop.time < 120000) returning = hop;
  } catch (_) { /* Direct links and native history still work. */ }
  const restored = saved || returning;
  const target = saved ? null : cards.find(card => card.id && '#' + card.id === location.hash);
  const targetSlide = saved ? null : slides.find(slide => slide.id && '#' + slide.id === location.hash);
  let scope = restored?.scope || 'all';
  let open = restored?.open === true;
  if (grid) {
    const chooser = document.querySelector('.studio-works__filters');
    const filters = [...(chooser?.querySelectorAll('button[data-scope]') || [])];
    const label = expand?.textContent;
    const compact = matchMedia('(max-width:40em)');
    if (!filters.some(filter => filter.dataset.scope === scope) || (target && !matches(target, scope))) scope = 'all';
    if (scope === 'all' && target && cards.indexOf(target) >= 3) open = true;
    const render = (animate = false) => {
      const all = scope === 'all';
      filters.forEach(filter => filter.setAttribute('aria-pressed', String(filter.dataset.scope === scope)));
      if (expand) {
        expand.hidden = !compact.matches || !all;
        expand.setAttribute('aria-expanded', String(open));
        expand.textContent = open ? 'Свернуть подборку' : label;
      }
      let count = 0;
      cards.forEach((card, index) => {
        const tasks = [...card.querySelectorAll('[data-for]')];
        card.hidden = all ? !!expand && compact.matches && !open && index >= 3 : !matches(card, scope);
        if (card.hidden) return;
        card.querySelectorAll('[data-overview]').forEach(el => el.hidden = !all);
        tasks.forEach(el => el.hidden = el.dataset.for !== scope);
        if (animate && motion() && card.animate) {
          card.animate([{opacity:.38, transform:'translateY(9px)'}, {opacity:1, transform:'none'}],
            {duration:290, delay:Math.min(count,2)*45, easing:'ease-out', fill:'backwards'});
        }
        count++;
      });
      grid.classList.toggle('is-pair', count === 2);
      if (chooser) chooser.querySelector('[role="status"]').textContent = 'Показано сайтов — ' + count;
    };
    if (chooser) chooser.hidden = false;
    filters.forEach(filter => filter.addEventListener('click', () => {
      if (scope === filter.dataset.scope) return;
      scope = filter.dataset.scope;
      render(true);
    }));
    render();
    compact.addEventListener('change', () => render());
    expand?.addEventListener('click', () => {
      open = !open;
      render();
      if (open) grid.children[3]?.querySelector('a')?.focus({preventScroll:true});
      else expand.scrollIntoView({block:'center'});
    });
  }
  let current = 0;
  let pending = null;
  function loadImages(slide, step) {
    pending?.abort();
    pending = new AbortController();
    const images = [...slide.querySelectorAll('img')];
    const prefetch = () => {
      if (slide.hidden || navigator.connection?.saveData || !images.every(img => img.complete)) return;
      const cover = slides[(current + step + slides.length) % slides.length].querySelector('.showroom__desktop');
      if (cover && !cover.complete && cover.loading === 'lazy') {
        cover.fetchPriority = 'low';
        cover.loading = 'eager';
      }
    };
    images.forEach(img => {
      img.fetchPriority = 'high';
      img.loading = 'eager';
      if (!img.complete) img.addEventListener('load', prefetch, {once:true,signal:pending.signal});
    });
    prefetch();
  }
  const move = (index, step, restoring = false) => {
    const next = (index + slides.length) % slides.length;
    if (current === next) return;
    const old = slides[current], slide = slides[next];
    old.hidden = true;
    slide.hidden = false;
    current = next;
    if (!restoring) document.dispatchEvent(new CustomEvent('bp:goal', {
      detail: {name:'project_preview', placement:'hero', project:slide.dataset.project}
    }));
    picks.forEach((button,i)=>button.setAttribute('aria-pressed',String(i === current)));
    loadImages(slide, step);
    if (!restoring && motion() && slide.animate) {
      const timing = {duration: 410, easing:'cubic-bezier(.22,.77,.22,1)'};
      slide.querySelector('.showroom__set').animate([
        {translate:(step * 10) + '% 0', scale:'.95', opacity:.46},
        {translate:'0 0',scale:'1',opacity:1}
      ], timing);
      slide.querySelector('.showroom__handset')?.animate([
        {translate:(step * 14) + '% 8%',opacity:.35},{translate:'0 0',opacity:1}
      ], {...timing,duration:560});
      slide.querySelector('figcaption').animate([{transform:'translateY(6px)',opacity:.3},{transform:'none',opacity:1}], timing);
    }
  };
  function restoreSlide(slug) {
    const index = slides.findIndex(slide => slide.dataset.project === slug);
    if (index >= 0) move(index, 1, true);
  }
  restoreSlide(targetSlide?.dataset.project || restored?.slide);
  document.addEventListener('bp:viewer-close', e => {
    const refocus = slides[current]?.contains(document.activeElement);
    restoreSlide(e.detail);
    if (refocus) slides[current]?.querySelector('.showroom__glass')?.focus({preventScroll:true});
  });
  if (returning && !saved) {
    const destination = targetSlide || target;
    const state = {scope, open, slide: slides[current]?.dataset.project};
    try { history.replaceState({...history.state, bpShowcase: state}, ''); } catch (_) {}
    // A fragment can be resolved before a hidden slide is revealed. Only a
    // deliberate return needs this fallback, never a regular load or Back.
    if (destination) requestAnimationFrame(() => {
      if (location.hash !== returning.anchor || destination.hidden) return;
      const box = destination.getBoundingClientRect();
      if (box.bottom <= 0 || box.top >= innerHeight) destination.scrollIntoView({block:'start', behavior:'instant'});
    });
  }
  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a[href]');
    if (!link || link.target || link.hasAttribute('download')) return;
    const item = link.closest('[data-studio-slide], .studio-card');
    const slug = link.dataset.viewCase || item?.dataset.project;
    if (!slug) return;
    const url = new URL(link.href);
    if (url.origin !== location.origin || !url.pathname.endsWith('/portfolio/' + encodeURIComponent(slug) + '/') ||
        url.searchParams.has('view') || url.searchParams.has('selection')) return;
    const source = item?.matches('.studio-card') || link.closest('[data-view-source="works"]') ? 'works' : 'hero';
    const group = source === 'works' ? cards.filter(card => matches(card, scope)) : slides;
    const order = (group.some(node => node.dataset.project === slug) ? group : slides).map(node => node.dataset.project);
    if (!order.includes(slug)) return;
    const slide = source === 'hero' || link.dataset.viewCase ? slug : slides[current]?.dataset.project;
    const state = {scope, open, slide};
    try { history.replaceState({...history.state, bpShowcase: state}, ''); } catch (_) {}
    try { sessionStorage.setItem(hopKey, JSON.stringify({...state, source, order, slug, time: Date.now()})); } catch (_) {}
  });
  window.addEventListener('pageshow', event => {
    if (!event.persisted || !history.state?.bpShowcase) return;
    restoreSlide(history.state.bpShowcase.slide);
    document.querySelector('dialog[open][data-view-source]')?.close();
  });
  if (slides.length>1) {
    showcase.querySelector('.showroom__controls').hidden = false;
    picks.forEach((pick, i) => pick.addEventListener('click',()=>move(i,Math.sign(i-current))));
    showcase.querySelector('[data-studio-prev]').addEventListener('click',()=>move(current-1,-1));
    showcase.querySelector('[data-studio-next]').addEventListener('click',()=>move(current+1,1));
    showcase.addEventListener('keydown',e=>{
      if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey) return;
      const step=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0;
      if (!step) return;
      e.preventDefault();
      const pick = picks.indexOf(e.target);
      const link = ['.showroom__glass', '.showroom__name', '.showroom__domain'].find(selector => e.target.matches(selector));
      move((pick < 0 ? current : pick) + step, step);
      if (pick >= 0) picks[current].focus({preventScroll:true});
      if (link) {
        const slide = slides[current];
        const target = slide.querySelector(link);
        // A project without a public URL still has a link to its case.
        (target?.getClientRects().length ? target : slide.querySelector('.showroom__name')).focus({preventScroll:true});
      }
    });
    let start, blockClickUntil=0;
    showcase.addEventListener('pointerdown',e=>{
      if(!e.target.closest('.showroom__glass')||!e.isPrimary||e.button!==0){start=null;return}
      start={x:e.clientX,y:e.clientY,id:e.pointerId};
      e.target.setPointerCapture?.(e.pointerId);
    });
    showcase.addEventListener('pointercancel',()=>{start=null});
    showcase.addEventListener('pointerup',e=>{
      if(!start||start.id!==e.pointerId)return;
      const dx=e.clientX-start.x,dy=e.clientY-start.y;
      start=null;
      if (Math.abs(dx)>40 && Math.abs(dx)>Math.abs(dy)*1.45) {
        blockClickUntil=performance.now()+350;
        const step=dx<0?1:-1;
        move(current+step,step);
      }
    });
    showcase.addEventListener('click',e=>{
      if(e.detail && performance.now()<blockClickUntil && e.target.closest('.showroom__glass')) e.preventDefault();
    },true);
  }
  const fine = matchMedia('(hover:hover) and (pointer:fine)');
  if(fine.matches) document.querySelectorAll('.showroom__glass,.studio-card__link').forEach(el=>{
    let raf=0;
    el.addEventListener('pointermove', e=>{
      if(!motion()||raf)return;
      raf=requestAnimationFrame(()=>{
        raf=0;
        const r=el.getBoundingClientRect();
        if(!r.width||!r.height)return;
        const x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
        el.style.setProperty('--rx',((.5-y)*4).toFixed(2)+'deg');
        el.style.setProperty('--ry',((x-.5)*5).toFixed(2)+'deg');
        el.style.setProperty('--glow-x',Math.round(x*100)+'%');
        el.style.setProperty('--glow-y',Math.round(y*100)+'%');
      });
    },{passive:true});
    el.addEventListener('pointerleave',()=>{
      cancelAnimationFrame(raf);raf=0;
      for (const key of ['--rx','--ry','--glow-x','--glow-y'])el.style.removeProperty(key);
    });
  });
  if ('IntersectionObserver' in window && motion()) {
    const appear=new IntersectionObserver(entries=>{
      for (const {target,isIntersecting} of entries) {
        if(!isIntersecting)continue;
        appear.unobserve(target);
        if(!motion()||!target.animate)continue;
        const stagger=target.matches('.studio-card') ? [...target.parentElement.children].indexOf(target)%3*55 : 0;
        target.animate([{opacity:.25,transform:'translateY(16px)'},{opacity:1,transform:'none'}],
          {duration:520,delay:stagger,fill:'backwards',easing:'cubic-bezier(.2,.75,.25,1)'});
      }
    },{rootMargin:'0px 0px 24px 0px'});
    document.querySelectorAll('main h2,.studio-card').forEach(item=>appear.observe(item));
  }
})();

/* Format picker. With scripts disabled each link jumps to its full example. */
(() => {
  'use strict';
  const list = document.querySelector('#services .studio-services__tabs');
  if (!list) return;
  const tabs = [...list.querySelectorAll('a')];
  const panels = tabs.map(tab => document.getElementById(tab.hash.slice(1)));
  if (!tabs.length || panels.some(panel => !panel)) return;

  let active = -1;
  function select(index, focus = false) {
    if (index === active) return;
    const first = active === -1;
    active = index;
    tabs.forEach((tab, i) => {
      const picked = i === index;
      tab.tabIndex = picked ? 0 : -1;
      tab.setAttribute('aria-selected', String(picked));
      panels[i].hidden = !picked;
    });
    if (focus) tabs[index].focus({preventScroll: true});
    const panel = panels[index];
    if (first || !panel.animate || document.documentElement.dataset.motion === 'less' ||
        matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    panel.animate([{opacity: .7, transform: 'translateY(4px)'}, {opacity: 1, transform: 'none'}],
      {duration: 180, easing: 'ease-out'});
  }

  list.setAttribute('role', 'tablist');
  tabs.forEach((tab, i) => {
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', panels[i].id);
    panels[i].setAttribute('role', 'tabpanel');
    tab.addEventListener('click', event => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      event.stopPropagation(); // Lenis handles anchor clicks on window.
      select(i);
    });
    tab.addEventListener('keydown', event => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const last = tabs.length - 1;
      let next;
      switch (event.key) {
        case 'ArrowLeft': next = i ? i - 1 : last; break;
        case 'ArrowRight': next = i === last ? 0 : i + 1; break;
        case 'Home': next = 0; break;
        case 'End': next = last; break;
        case ' ':
        case 'Enter': next = i; break;
        default: return;
      }
      event.preventDefault();
      select(next, true);
    });
  });
  select(Math.max(0, tabs.findIndex(tab => tab.hash === location.hash)));
})();
