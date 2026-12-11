const pages = ['studio', 'practice', 'projects', 'estimate', 'contact'];
const directions = ['architecture', 'interior', 'landscape'];
const base = new URL('./', import.meta.url);

function pageName(url) {
  if (new URL('.', url).href !== base.href) return '';
  return pages.find(name => url.pathname.endsWith('/' + name + '.html')) || '';
}

function routeUrl(page, hash, direction) {
  const url = new URL(page + '.html', base);
  const params = new URLSearchParams(location.search);
  for (const key of ['demo', 'draft-preview', 'edition']) {
    if (params.has(key)) url.searchParams.set(key, params.get(key));
  }
  if (page === 'estimate' && directions.includes(direction)) url.searchParams.set('direction', direction);
  url.hash = hash || '';
  return url;
}

export function mountStudio(data, closeMenu) {
  const groups = [...document.querySelectorAll('[data-chapter]')];
  const nav = [...document.querySelectorAll('#primary-nav a')];
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const main = document.getElementById('main');
  const params = new URLSearchParams(location.search);
  const isDraft = params.has('draft-preview');
  const owner = data.profile.name || 'Проектная практика';
  const titles = {studio: 'Дома, интерьеры и сады', practice: 'Практика', projects: 'Проекты', estimate: 'Калькулятор', contact: 'Контакт'};
  const disabled = new Map();
  if (data.copy.showPracticePage === false) disabled.set('practice', 'studio');
  if (data.copy.showEstimatePage === false) disabled.set('estimate', 'contact');
  const discuss = document.querySelector('[data-contact-title]');
  discuss.textContent = data.copy.contactTitle ?? 'Обсудим ваш проект';
  discuss.hidden = !discuss.textContent.trim();
  if (disabled.has('estimate')) {
    const secondary = document.querySelector('[data-label="heroSecondaryAction"]');
    secondary.href = 'contact.html';
    secondary.textContent = 'Обсудить проект';
  }
  let onScreen = '';
  let activeAnimation;
  for (const a of nav) {
    const key = pageName(new URL(a.href));
    if (disabled.has(key)) a.hidden = true;
    if (key && !a.hidden) titles[key] = a.textContent;
  }
  const demo = params.get('demo') === '1';
  const starter = params.get('edition') === 'start';
  if (demo || starter) {
    for (const a of document.querySelectorAll('a[href]')) {
      if (a.getAttribute('href').startsWith('#')) continue;
      const url = new URL(a.href);
      if (!['http:', 'https:'].includes(url.protocol) || !pageName(url)) continue;
      if (demo) url.searchParams.set('demo', '1');
      if (starter) url.searchParams.set('edition', 'start');
      a.href = url.href;
    }
  }
  function show(url, {restore = false, scroll = true, state = history.state, initial = false} = {}) {
    let page = pageName(url);
    if (!page) return;
    if (disabled.has(page)) {
      page = disabled.get(page);
      url = routeUrl(page);
      state = null;
      history.replaceState(null, '', url.href);
    }
    const hash = url.hash;
    const direction = url.searchParams.get('direction');
    const nameChanged = onScreen !== page;
    activeAnimation?.cancel();
    closeMenu();
    for (const dialog of document.querySelectorAll('#legal dialog[open]')) {
      if (hash === '#' + dialog.id) continue;
      dialog.dataset.routeClosing = 'true';
      dialog.close();
    }
    for (const group of groups) {
      const here = group.dataset.chapter === page;
      if (!here && !group.hidden) {
        group.querySelectorAll('video').forEach(player => player.pause());
        group.querySelectorAll('dialog[open]').forEach(dialog => dialog.close());
      }
      group.hidden = !here;
    }
    onScreen = page;
    document.body.dataset.studio = page;
    for (const a of nav) {
      if (pageName(new URL(a.href)) === page) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    }
    document.title = (isDraft ? 'Черновик · ' : '') + titles[page] + ' · ' + owner;
    document.body.setAttribute('data-studio-ready', '');
    const detail = {page, hash, direction, restore, state};
    document.dispatchEvent(new CustomEvent('studio:route', {detail}));
    if (page === 'estimate' && directions.includes(direction)) {
      document.dispatchEvent(new CustomEvent('studio:direction', {detail:{direction}}));
    }
    if (!scroll || hash.startsWith('#project/') || (state?.estimateReference && page === 'estimate' && !initial)) return;
    const current = groups.find(group => !group.hidden);
    if (initial) return;
    const anchor = document.getElementById(hash.slice(1));
    if (anchor && current.contains(anchor) && hash !== '#projects' && hash !== '#calculator') {
      anchor.scrollIntoView({block:'start',behavior:'instant'});
    } else window.scrollTo({top:0,behavior:'instant'});
    const heading = [...current.querySelectorAll('h1')].find(el => el.getClientRects().length) || main;
    heading.tabIndex = -1;
    heading.focus({preventScroll:true});
    if (nameChanged && !motion.matches && current.animate) {
      activeAnimation = current.animate([{opacity:.55,transform:'translateY(12px)'},{opacity:1,transform:'none'}],
        {duration:310,easing:'cubic-bezier(.15,.72,.23,1)'});
    }
  }
  function navigate({page, hash, direction, state = null, scroll = true}, restore = false) {
    if (!pages.includes(page)) return;
    const url = routeUrl(page, hash, direction);
    if (url.href === location.href) history.replaceState(state, '', url.href);
    else history.pushState(state, '', url.href);
    show(url, {scroll, restore, state});
  }
  document.addEventListener('studio:page', event => navigate(event.detail));
  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button || event.altKey || event.shiftKey || event.metaKey || event.ctrlKey) return;
    const link = event.target.closest('a[href]');
    if (!link || link.target || link.hasAttribute('download') || link.getAttribute('href').startsWith('#')) return;
    const url = new URL(link.href);
    if (!['http:', 'https:'].includes(url.protocol)) return;
    const page = pageName(url);
    if (!page) return;
    event.preventDefault();
    navigate({page, hash:url.hash, direction:url.searchParams.get('direction')}, true);
  });
  window.addEventListener('popstate', () => show(new URL(location.href), {restore:true}));
  show(new URL(location.href), {initial:true, restore:Boolean(history.state?.estimateReference)});
}
