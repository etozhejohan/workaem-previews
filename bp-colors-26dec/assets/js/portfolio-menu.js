(() => {
  'use strict';
  const menus = Array.from(document.querySelectorAll('[data-direction-menu]'));
  function closeMenusOutside(target) {
    menus.forEach(menu => {
      if (menu.open && !menu.contains(target)) menu.open = false;
    });
  }
  document.addEventListener('pointerdown', event => closeMenusOutside(event.target));
  document.addEventListener('focusin', event => closeMenusOutside(event.target));
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    const opened = menus.find(menu => menu.open);
    if (!opened) return;
    event.preventDefault();
    opened.open = false;
    opened.querySelector('summary').focus();
  });
  const mobileMenu = document.querySelector('[data-menu]');
  if (mobileMenu) mobileMenu.addEventListener('close', () => closeMenusOutside(document.body));

  const filters = document.querySelector('[data-archive-filters]');
  // Only a local list number goes into links. Store the search itself in sessionStorage.
  const archiveKey = 'bp-site-archive-v1';
  function readLists() {
    try {
      const lists = JSON.parse(sessionStorage.getItem(archiveKey));
      return Array.isArray(lists) ? lists.filter(list => list && Number.isSafeInteger(list.id) && list.id > 0 &&
        Array.isArray(list.slugs) && typeof list.query === 'string') : [];
    } catch (_) { return []; }
  }
  function selectedList(url) {
    const id = Number(url.searchParams.get('selection') || (history.state && history.state.bpSiteList));
    return id > 0 ? readLists().find(list => list.id === id) : null;
  }
  if (!filters) {
    const url = new URL(location.href);
    const direction = url.searchParams.get('direction');
    // Loaded before case-navigation.js. Share only public slugs, never the search text.
    if (direction === 'sites' && document.querySelector('[data-case-navigation]')) {
      const list = selectedList(url);
      const view = url.searchParams.get('view') === 'all' ? 'all' : '';
      if (list) window.BPSiteSelection = { id: list.id, slugs: new Set(list.slugs), view };
      else if (view) window.BPSiteSelection = { view };
    }
    return;
  }
  const directions = Array.from(filters.querySelectorAll('[data-archive-direction]'));
  const navDirections = document.querySelectorAll('[data-nav-direction]');
  const rows = Array.from(document.querySelectorAll('[data-archive-row]'));
  const register = document.querySelector('[data-archive-register]');
  const empty = document.querySelector('[data-archive-empty]');
  const siteEstimate = document.querySelector('[data-site-estimate]');
  const taskLinks = document.querySelector('.archive-tasks');
  const tasks = Array.from(document.querySelectorAll('[data-site-task]'));
  const siteTab = directions.find(link => link.dataset.archiveDirection === 'sites');
  const search = document.querySelector('[data-site-search]');
  const query = document.querySelector('[data-site-query]');
  const kinds = Array.from(document.querySelectorAll('[data-site-collection]'));
  const linksOnly = document.querySelector('[data-site-links]');
  const searchToggle = document.querySelector('[data-search-toggle]');
  const tools = document.getElementById('site-tools');
  const reset = document.querySelector('[data-site-reset]');
  const searchAll = document.querySelector('[data-site-all]');
  const matchCount = document.querySelector('[data-site-count]');
  const normalize = text => text.toLowerCase().replaceAll('ё', 'е').replace(/[^a-zа-я0-9]+/g, ' ').trim();
  const sites = rows.filter(row => row.hasAttribute('data-site-tags')).map(row => ({
    row, text: normalize([row.id, row.textContent, row.dataset.siteTags].join(' '))
  }));
  const defaultKind = sites.some(({row}) => row.dataset.siteKind === 'realized') ? 'realized' : '';
  function setView(url, kind) {
    if (kind) url.searchParams.delete('view');
    else url.searchParams.set('view', 'all');
  }
  let listId = 0, draftId = 0;
  function saveList(kind, matches) {
    if (!kind && !linksOnly.checked && !query.value.trim()) return 0;
    try {
      const lists = readLists();
      if (!draftId) draftId = 1 + Math.max(0, ...lists.map(list => list.id));
      // Reuse one draft while typing, retaining previous journeys for Back and Forward.
      const current = { id: draftId, kind, linked: linksOnly.checked, query: query.value,
        slugs: matches.map(row => row.id) };
      const recent = lists.filter(list => list.id !== draftId).slice(-11);
      sessionStorage.setItem(archiveKey, JSON.stringify(recent.concat(current)));
      return draftId;
    } catch (_) { return 0; }
  }
  function restoreList(url) {
    draftId = 0;
    const list = selectedList(url);
    const target = url.hash && document.getElementById(url.hash.slice(1));
    const valid = !!list && (!target || !target.hasAttribute('data-site-tags') || list.slugs.includes(target.id));
    listId = valid ? list.id : 0;
    query.value = valid ? list.query : '';
    linksOnly.checked = valid && list.linked === true;
    // A direct case link may point outside the six live projects.
    const all = url.searchParams.get('view') === 'all' ||
      (target && target.hasAttribute('data-site-tags') && target.dataset.siteKind !== 'realized');
    const kind = valid ? list.kind : all ? '' : defaultKind;
    (kinds.find(input => input.value === kind) || kinds[0]).checked = true;
    setToolsOpen(!!(query.value || linksOnly.checked), false);
  }
  function searchSites(edited) {
    if (!search || search.hidden) return;
    const words = normalize(query.value).split(' ').filter(Boolean);
    const kind = kinds.find(input => input.checked).value;
    const matches = [];
    sites.forEach(({row, text}) => {
      row.hidden = !!((kind && row.dataset.siteKind !== kind) ||
        (linksOnly.checked && !row.hasAttribute('data-site-live')) || !words.every(word => text.includes(word)));
      if (!row.hidden) matches.push(row);
    });
    const count = matches.length;
    if (edited || (!listId && kind)) {
      const url = new URL(location.href);
      const nextId = saveList(kind, matches);
      const cardHash = edited && url.hash && sites.some(({row}) => '#' + row.id === url.hash);
      if (nextId !== listId || url.searchParams.has('selection') || cardHash || (!kind !== (url.searchParams.get('view') === 'all'))) {
        setView(url, kind);
        url.searchParams.delete('selection');
        if (cardHash) url.hash = '';
        try { history.replaceState({ ...history.state, bpSiteList: nextId }, '', url); }
        catch (_) { /* Restrictive previews can still use the card links below. */ }
      }
      listId = nextId;
    }
    const tabUrl = new URL(siteTab.href);
    setView(tabUrl, kind);
    siteTab.href = tabUrl.href;
    matches.forEach(row => {
      const link = new URL(row.href);
      setView(link, kind);
      if (listId) link.searchParams.set('selection', String(listId));
      else link.searchParams.delete('selection');
      if (row.href !== link.href) row.href = link.href;
    });
    const searching = linksOnly.checked || words.length > 0;
    matchCount.parentElement.hidden = !searching;
    matchCount.textContent = 'Найдено ' + count;
    searchAll.hidden = !kind || count > 0;
    register.hidden = !count;
    empty.hidden = count > 0;
    if (!count) empty.querySelector('[data-empty-message]').textContent = 'В этой подборке совпадений нет. Попробуйте изменить запрос или выбрать другой раздел.';
    // The suggested tasks should never take a visitor outside their selected projects.
    tasks.forEach(task => {
      const row = matches.find(item => item.id === task.dataset.siteTask);
      task.hidden = !row || searching;
      if (row) task.querySelector('a').href = row.href;
    });
    if (taskLinks) taskLinks.hidden = tasks.every(task => task.hidden);
    // Keep the service links after the first six matches, even in a short filtered list.
    if (siteEstimate) {
      const pivot = matches[Math.min(6, count) - 1] || empty;
      if (pivot.nextElementSibling !== siteEstimate) pivot.after(siteEstimate);
    }
  }
  function setToolsOpen(open, focus = true) {
    tools.hidden = !open;
    searchToggle.setAttribute('aria-expanded', String(open));
    if (open && focus) query.focus({ preventScroll: true });
  }
  function clearSearch() {
    query.value = '';
    linksOnly.checked = false;
  }
  function refreshSites() {
    searchSites(true);
    if (window.ScrollTrigger) window.ScrollTrigger.refresh();
  }
  if (search) {
    window.addEventListener('pagehide', () => { draftId = 0; });
    query.addEventListener('input', refreshSites);
    kinds.forEach(input => input.addEventListener('change', refreshSites));
    linksOnly.addEventListener('change', refreshSites);
    searchToggle.addEventListener('click', () => {
      setToolsOpen(tools.hidden);
      if (window.ScrollTrigger) window.ScrollTrigger.refresh();
    });
    tools.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || (event.target === query && query.value)) return;
      setToolsOpen(false);
      searchToggle.focus();
    });
    reset.addEventListener('click', () => {
      clearSearch();
      refreshSites();
      (tools.hidden ? kinds.find(input => input.checked) : query).focus();
    });
    searchAll.addEventListener('click', () => {
      kinds[0].checked = true;
      refreshSites();
      kinds[0].focus();
    });
  }
  const intro = document.querySelector('.archive-intro');
  const filmViews = document.querySelectorAll('[data-film-view]');
  const sector = document.querySelector('[data-film-sector]');
  const filmCount = document.querySelector('[data-film-count]');
  const pageTitle = document.title;

  // Filters describe past work. Keep the website enquiry rendered by the page.
  function displayDirection() {
    const url = new URL(location.href);
    const requested = url.searchParams.get('direction');
    const active = directions.find(link => link.dataset.archiveDirection === requested) || directions[0];
    const type = active.dataset.archiveType;
    const ads = type === 'ad' && filmViews.length > 0;
    intro.hidden = ads;
    const filmHeading = document.querySelector('.film-intro__copy h2');
    if (filmHeading) {
      if (ads) filmHeading.setAttribute('aria-level', '1');
      else filmHeading.removeAttribute('aria-level');
    }
    filmViews.forEach(view => { view.hidden = !ads; });
    register.dataset.title = ads ? 'Ролики' : 'Проекты';
    document.title = ads ? 'Рекламные ролики с ИИ — ' + pageTitle : pageTitle;
    if (sector) {
      sector.value = ads ? url.searchParams.get('sector') || '' : '';
      if (sector.selectedIndex < 0) sector.value = '';
    }
    if (siteEstimate) siteEstimate.hidden = active.dataset.archiveDirection !== 'sites';
    const matches = list => !type || list.split(' ').includes(type);
    directions.forEach(link => {
      if (link === active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    navDirections.forEach(link => {
      if (link.dataset.navDirection === active.dataset.archiveDirection) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    let visibleFilms = 0;
    rows.forEach(row => {
      row.hidden = !matches(row.dataset.archiveRow) || !!(ads && sector && sector.value && row.dataset.filmSectorName !== sector.value);
      if (row.hasAttribute('data-film-src')) {
        if (!row.hidden) visibleFilms++;
        if (ads) row.setAttribute('aria-haspopup', 'dialog');
        else row.removeAttribute('aria-haspopup');
      }
      const target = new URL(row.href);
      target.searchParams.delete('selection');
      target.searchParams.delete('view');
      if (type) target.searchParams.set('direction', active.dataset.archiveDirection);
      else target.searchParams.delete('direction');
      if (ads && sector && sector.value && !row.hidden) target.searchParams.set('sector', sector.value);
      else target.searchParams.delete('sector');
      row.href = target.href;
    });
    if (filmCount && ads) {
      const word = new Intl.PluralRules('ru').select(visibleFilms);
      filmCount.textContent = visibleFilms + ' ' + ({ one: 'ролик', few: 'ролика', many: 'роликов' }[word] || 'роликов');
    }
    const hasProjects = rows.some(row => !row.hidden);
    register.hidden = !hasProjects;
    register.classList.toggle('archive-films', type === 'ad');
    empty.hidden = hasProjects;
    empty.querySelector('[data-empty-message]').textContent = type === 'ad' ? 'Рекламные ролики пока не опубликованы.' : 'Проекты пока не опубликованы.';
    if (search) {
      search.hidden = type !== 'site';
      searchToggle.hidden = search.hidden;
      if (!search.hidden) {
        restoreList(url);
        searchSites(false);
      }
    }
    if (window.ScrollTrigger) window.ScrollTrigger.refresh();
    window.dispatchEvent(new Event('resize'));
  }
  if (sector) sector.addEventListener('change', () => {
    const url = new URL(location.href);
    if (sector.value) url.searchParams.set('sector', sector.value);
    else url.searchParams.delete('sector');
    url.hash = '';
    history.replaceState(history.state, '', url);
    displayDirection();
  });
  filters.addEventListener('click', event => {
    const link = event.target.closest('[data-archive-direction]');
    if (!link || event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    if (location.href !== link.href) {
      const state = link.dataset.archiveDirection === 'sites' && listId ? { bpSiteList: listId } : null;
      history.pushState(state, '', link.href);
    }
    displayDirection();
    window.scrollTo({ top: 0, behavior: 'instant' });
  });
  window.addEventListener('popstate', displayDirection);
  displayDirection();
})();
