import * as config from './config.mjs';

const publishedHome = config.STUDIO_ORIGIN
  ? 'https://vasetskaya.ru/'
  : 'https://etozhejohan.github.io/workaem-previews/winter26/slavyanka-garden/';
const routePrefix = '#project/';
const slugPattern = /^[\p{L}\p{N}][\p{L}\p{N}_-]{0,95}$/u;
let stopWatching;

function catalogOf(projects) {
  return Array.isArray(projects) ? projects.filter(item => item && typeof item === 'object') : [];
}

function slugOf(value) {
  if (typeof value !== 'string') return '';
  const slug = value.trim().normalize('NFC').toLowerCase();
  return slugPattern.test(slug) ? slug : '';
}

// Synchronous fingerprints keep ordinary links usable before a user clicks.
function fingerprint(text) {
  let hash = 14695981039346656037n;
  for (const point of text) {
    hash = BigInt.asUintN(64, (hash ^ BigInt(point.codePointAt(0))) * 1099511628211n);
  }
  return hash.toString(36);
}

function sourceKey(source) {
  if (typeof source !== 'string' || !source.trim()) return '';
  let url;
  try { url = new URL(source.trim()); } catch { return ''; }
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return '';
  url.hash = '';
  url.pathname = url.pathname.replace(/\/+$/, '') || '/';
  for (const key of [...url.searchParams.keys()]) {
    if (/^(?:utm_.+|fbclid|gclid)$/i.test(key)) url.searchParams.delete(key);
  }
  url.searchParams.sort();
  if (!url.search && !url.port) {
    const channel = url.pathname.match(/^\/([a-z0-9_]{3,48})\/(\d{1,15})$/i);
    if (url.hostname === 't.me' && channel) return channel[1].toLowerCase() + '-' + channel[2];
    const project = url.pathname.match(/^\/projects\/([a-z0-9][a-z0-9-]{0,90})$/);
    if (url.hostname === 'flatica.ru' && project) return project[1];
  }
  return 'source-' + fingerprint(url.href);
}

function counts(values) {
  const map = new Map();
  for (const value of values) if (value) map.set(value, (map.get(value) || 0) + 1);
  return map;
}

export function projectKeys(catalog) {
  const slugs = catalog.map(project => slugOf(project.slug));
  const sources = catalog.map(project => sourceKey(project.source));
  const slugCounts = counts(slugs);
  const sourceCounts = counts(sources);
  const reserved = new Set(slugs.filter(slug => slugCounts.get(slug) === 1));
  return catalog.map((project, index) => {
    const slug = slugs[index];
    if (slug && slugCounts.get(slug) === 1) return slug;
    const source = sources[index];
    if (source && sourceCounts.get(source) === 1 && !reserved.has(source)) {
      reserved.add(source);
      return source;
    }
    const title = String(project.title || '').trim().normalize('NFC') || 'Проект';
    const legacy = 'work-' + (index + 1) + '-' + fingerprint(title);
    let key = legacy;
    for (let suffix = 2; reserved.has(key); suffix++) key = legacy + '-' + suffix;
    reserved.add(key);
    return key;
  });
}

export function newProjectSlug() {
  return 'project-' + crypto.randomUUID();
}

export function ensureProjectSlugs(projects) {
  const catalog = catalogOf(projects);
  const keys = projectKeys(catalog);
  catalog.forEach((project, index) => { project.slug = keys[index]; });
}

function privateView() {
  const url = new URL(location.href);
  return url.searchParams.has('demo') || url.searchParams.has('draft-preview') ||
    /\/admin(?:\.html)?\/?$/i.test(url.pathname) || document.documentElement.classList.contains('draft-view');
}

function publicHome() {
  const local = new URL('./', import.meta.url);
  return ['localhost', '127.0.0.1', '[::1]'].includes(local.hostname) ? local : new URL(publishedHome);
}

function studioPages() {
  return document.body?.hasAttribute('data-studio');
}

export function projectHash(projects, index) {
  if (!Number.isInteger(index)) return '';
  const key = projectKeys(catalogOf(projects))[index];
  return key ? routePrefix + encodeURIComponent(key) : '';
}

export function projectHref(projects, index) {
  if (privateView()) return '';
  const hash = projectHash(projects, index);
  if (!hash) return '';
  const url = studioPages() ? new URL('projects.html', publicHome()) : publicHome();
  if (studioPages() && new URLSearchParams(location.search).get('edition') === 'start') {
    url.searchParams.set('edition', 'start');
  }
  url.hash = hash;
  return url.href;
}

function reveal(index, instant = false) {
  document.dispatchEvent(new CustomEvent('studio:project', {detail: {index, instant}, cancelable: true}));
}

export function navigateToProject(projects, index) {
  const hash = projectHash(projects, index);
  if (!hash || !document.getElementById('project-detail')) return false;
  if (studioPages()) {
    document.dispatchEvent(new CustomEvent('studio:page', {detail: {page: 'projects', hash, scroll: false}}));
  } else if (!privateView() && location.hash !== hash) {
    history.pushState(null, '', hash);
  }
  reveal(index);
  return true;
}

export function mountProjectLinks(projects) {
  stopWatching?.();
  stopWatching = undefined;
  const routed = studioPages();
  if (!routed && privateView()) return;
  const keys = projectKeys(catalogOf(projects));
  let notice;
  function clearNotice() {
    notice?.remove();
    notice = undefined;
  }
  function resolveLocation(hash) {
    clearNotice();
    if (!hash.startsWith(routePrefix)) return;
    let key = '';
    try { key = slugOf(decodeURIComponent(hash.slice(routePrefix.length))); } catch { /* Invalid fragment. */ }
    const index = keys.indexOf(key);
    if (index >= 0) {
      reveal(index, true);
      return;
    }
    if (routed) document.dispatchEvent(new CustomEvent('studio:project-missing'));
    const section = document.getElementById('projects');
    if (!section) return;
    notice = document.createElement('p');
    notice.className = 'wrap pr-link-notice';
    notice.setAttribute('role', 'status');
    notice.textContent = 'Проект по этой ссылке недоступен. Выберите другую работу в портфолио.';
    section.prepend(notice);
    notice.scrollIntoView({block: 'center', behavior: 'instant'});
  }
  function restoreRoute(event) {
    const {page, hash, restore} = event.detail || {};
    if (page === 'projects' && restore) resolveLocation(typeof hash === 'string' ? hash : location.hash);
    else clearNotice();
  }
  const readHash = () => resolveLocation(location.hash);
  if (routed) document.addEventListener('studio:route', restoreRoute);
  else addEventListener('hashchange', readHash);
  document.addEventListener('studio:project', clearNotice);
  stopWatching = () => {
    document.removeEventListener('studio:route', restoreRoute);
    removeEventListener('hashchange', readHash);
    document.removeEventListener('studio:project', clearNotice);
    clearNotice();
  };
  readHash();
}

export function createProjectShare(projects, index) {
  const href = projectHref(projects, index);
  if (!href) return null;
  const title = String(catalogOf(projects)[index].title || 'Проект');
  const wrap = document.createElement('div');
  wrap.className = 'pr-share';
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'pr-permalink';
  button.textContent = 'Поделиться проектом';
  const status = document.createElement('small');
  status.className = 'pr-share-status';
  status.setAttribute('role', 'status');
  const manual = document.createElement('input');
  manual.className = 'pr-share-manual';
  manual.type = 'url';
  manual.readOnly = true;
  manual.value = href;
  manual.hidden = true;
  manual.setAttribute('aria-label', 'Ссылка на этот проект');

  let busy = false;
  button.addEventListener('click', async () => {
    if (busy) return;
    busy = true;
    manual.hidden = true;
    status.textContent = '';
    try {
      const payload = {title, url: href};
      const touchDevice = navigator.maxTouchPoints > 0 || matchMedia('(pointer: coarse)').matches;
      if (touchDevice && navigator.share) {
        try {
          if (!navigator.canShare || navigator.canShare(payload)) {
            await navigator.share(payload);
            return;
          }
        } catch (error) { if (error?.name === 'AbortError') return; }
      }
      if (navigator.clipboard?.writeText) {
        try {
          await navigator.clipboard.writeText(href);
          status.textContent = 'Ссылка скопирована.';
          return;
        } catch { /* Display a selectable URL when the browser denies clipboard access. */ }
      }
      manual.hidden = false;
      status.textContent = 'Скопируйте выделенную ссылку.';
      manual.focus();
      manual.select();
    } finally { busy = false; }
  });
  wrap.append(button, status, manual);
  return wrap;
}
