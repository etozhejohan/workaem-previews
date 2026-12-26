// The gallery reuses the public screenshots already used by the hero.
// Case links keep working when dialogs or JavaScript aren't available.
(() => {
  'use strict';
  const modal = document.querySelector('[data-studio-viewer]');
  if (!modal?.showModal) return;
  const $ = sel => modal.querySelector(sel);
  const items = [...document.querySelectorAll('[data-studio-slide]')].map(slide => {
    const slug = slide.dataset.project;
    const card = [...document.querySelectorAll('.studio-card')].find(c => c.dataset.project === slug);
    return {
      slug, slide, card, name:slide.querySelector('.showroom__name')?.textContent.trim(),
      text:slide.querySelector('figcaption p')?.textContent || '',
      link:slide.querySelector('.showroom__glass'),
      briefLink:card?.querySelector('a[data-start-brief]'),
      desktop:slide.querySelector('.showroom__desktop')?.getAttribute('src'),
      phone:slide.querySelector('.showroom__phone')?.getAttribute('src')
    };
  }).filter(p => p.link && p.briefLink && p.desktop);
  if (!items.length) return;
  const title = $('#view-title'), counter = $('[data-view-index]');
  const image = $('[data-view-image]'), pan = $('[data-view-pan]'), stage = $('[data-view-stage]');
  const enlarge = $('[data-view-zoom]'), lens = $('[data-view-scale]');
  const error = $('[data-view-error]');
  const devices = [...modal.querySelectorAll('[data-device]')];
  const steps = [...modal.querySelectorAll('[data-view-step]')];
  const reduce = matchMedia('(prefers-reduced-motion:reduce)');
  const noMotion = () => reduce.matches || document.documentElement.dataset.motion === 'less';
  const pad = i => String(i).padStart(2,'0');
  let index, source, list, device, expanded = false, finger = null, ignoreUntil = 0;
  function resetZoom() {
    expanded = false;
    stage.classList.remove('is-zoomed');
    enlarge.style.removeProperty('width');
    enlarge.style.removeProperty('height');
    enlarge.setAttribute('aria-label','Увеличить макет');
    lens.setAttribute('aria-label','Увеличить масштаб');
    $('[data-view-plus]').style.display = '';
    pan.scrollTo(0,0);
  }
  function changeZoom(e) {
    if (e.detail && performance.now() < ignoreUntil) return;
    if (expanded) return resetZoom();
    if (!image.naturalWidth || !image.naturalHeight) return;
    const rect = pan.getBoundingClientRect();
    const ratio = image.naturalWidth / image.naturalHeight;
    const size = Math.min(rect.width, rect.height * ratio);
    const width = Math.max(2 * size, Math.min(image.naturalWidth, 1700));
    const height = width / ratio;
    const here = e.currentTarget === enlarge && e.detail;
    const percent = n => Math.max(0, Math.min(n,1));
    const x = here ? percent(.5 + (e.clientX - rect.x - rect.width / 2) / size) : .5;
    const y = here ? percent(.5 + (e.clientY - rect.y - rect.height / 2) / (size / ratio)) : 0;
    expanded = true;
    enlarge.style.width = Math.round(width) + 'px';
    enlarge.style.height = Math.round(height) + 'px';
    stage.classList.add('is-zoomed');
    pan.scrollTo(width * x - rect.width / 2, height * y - rect.height / 2);
    enlarge.setAttribute('aria-label','Показать макет целиком');
    lens.setAttribute('aria-label','Уменьшить масштаб');
    $('[data-view-plus]').style.display = 'none';
  }
  function display(step = 0) {
    resetZoom();
    const p = list[index];
    if (!p[device]) device = 'desktop';
    counter.textContent = pad(index+1) + ' / ' + pad(list.length);
    title.textContent = p.name;
    $('[data-view-description]').textContent = p.text;
    const link = $('[data-view-case]');
    link.dataset.viewCase = p.slug;
    link.href = p.link.href;
    $('[data-view-brief]').href = p.briefLink.href;
    devices.forEach(b => {
      b.disabled = !p[b.dataset.device];
      b.setAttribute('aria-pressed',String(device === b.dataset.device));
    });
    steps.forEach(b => b.disabled = list.length < 2);
    error.hidden = true;
    lens.hidden = false;
    pan.hidden = false;
    const mobile = device === 'phone';
    image.alt = p.name + (mobile ? ' на телефоне' : ' на компьютере');
    image.src = p[device];
    if (step && !noMotion() && image.animate) {
      image.getAnimations().forEach(a => a.cancel());
      image.animate([{opacity:.4,transform:'translateX('+ (step * 24)+'px)'},{opacity:1,transform:'none'}],
        {duration:270,easing:'cubic-bezier(.2,.7,.3,1)'});
    }
    document.dispatchEvent(new CustomEvent('bp:goal', {detail:{
      name:'project_expand',placement:source==='works'?'portfolio':'hero',project:p.slug,device
    }}));
  }
  function move(step) {
    if (list.length < 2) return;
    index = (index + step + list.length) % list.length;
    display(step);
  }
  function open(p, from) {
    source = from;
    modal.dataset.viewSource = source;
    // Under "All" on small screens three cards are only collapsed, not filtered.
    const filtered = document.querySelector('.studio-works__filter[aria-pressed="true"]:not([data-scope="all"])');
    list = from === 'works' && filtered ? items.filter(v=> !v.card.hidden) : items;
    index = list.indexOf(p);
    if (index < 0) return;
    device = matchMedia('(max-width:40em) and (orientation:portrait)').matches ? 'phone' : 'desktop';
    if (from === 'hero' && document.documentElement.dataset.palette === 'orange') {
      const choice = p.slide.closest('.showroom')?.dataset.heroDevice;
      if (choice === 'phone' || choice === 'desktop') device = choice;
    }
    modal.showModal();
    display();
  }
  items.forEach(p => {
    const entry = p.card.querySelector('[data-view-project]');
    if (entry) {
      entry.hidden = false;
      entry.addEventListener('click', () => open(p,'works'));
    }
    p.link.querySelector('.showroom__expand').hidden = false;
    p.link.setAttribute('aria-label','Развернуть макет «' + p.name + '»');
    p.link.setAttribute('aria-haspopup','dialog');
    p.link.addEventListener('click', e => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
      e.preventDefault();
      open(p, 'hero');
    });
  });
  image.addEventListener('error', () => {
    if (!modal.open) return;
    error.hidden = false;
    lens.hidden = pan.hidden = true;
  });
  devices.forEach(btn => btn.addEventListener('click', () => {
    if (device === btn.dataset.device) return;
    device = btn.dataset.device;
    display();
  }));
  steps.forEach(b => b.addEventListener('click', () => move(Number(b.dataset.viewStep))));
  lens.addEventListener('click', changeZoom);
  enlarge.addEventListener('click', changeZoom);
  $('[data-view-close]').addEventListener('click',()=>modal.close());
  modal.addEventListener('close', () => {
    finger = null;
    resetZoom();
    if (source === 'hero' && list[index]) {
      document.dispatchEvent(new CustomEvent('bp:viewer-close', {detail:list[index].slug}));
    }
  });
  modal.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (expanded && e.key === 'Escape') {
      e.preventDefault();
      resetZoom();
      return;
    }
    if (expanded || !['ArrowRight','ArrowLeft'].includes(e.key)) return;
    e.preventDefault();
    move(e.key === 'ArrowRight' ? 1 : -1);
  });
  stage.addEventListener('pointerdown',e=>{
    if (expanded || !e.isPrimary || e.button || lens.contains(e.target)) return;
    finger = { x:e.clientX,y:e.clientY,id:e.pointerId };
    enlarge.setPointerCapture?.(e.pointerId);
  });
  stage.addEventListener('pointercancel',()=>{ finger = null; });
  stage.addEventListener('pointerup',e=>{
    if (!finger || e.pointerId !== finger.id) return;
    const dx = e.clientX - finger.x, dy = e.clientY - finger.y;
    finger = null;
    if (Math.abs(dx)>42 && Math.abs(dx)>Math.abs(dy)*1.4) {
      ignoreUntil = performance.now()+340;
      move(dx<0?1:-1);
    }
  });
  // Keep an open dialog out of page snapshots saved by the browser.
  window.addEventListener('pagehide', () => { if (modal.open) modal.close(); });
})();
