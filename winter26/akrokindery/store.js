import { defaults } from './data.js?v=dojo1';
import { backendOrigin } from './runtime.js';

const retiredDemoFilm = new URL('./assets/flight-film.mp4', import.meta.url);
let editorFilm = '';

export function apiOrigin() {
  const localPreview = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  if (localPreview && new URLSearchParams(location.search).get('api') !== 'remote') {
    return location.origin;
  }
  return backendOrigin ? new URL(backendOrigin).origin : location.origin;
}

// The former demo asset must never override the club's posts on older publications.
export function preserveHeroMedia(merged, saved) {
  if (!saved) return;
  const formerCoverText = 'Спортсмен в оранжевой футболке выполняет прыжок в группировке. Постановочная иллюстрация.';
  if (saved.image === 'assets/hero.webp' && (saved.imageAlt == null || saved.imageAlt === formerCoverText)) {
    merged.image = defaults.hero.image;
    merged.imageAlt = defaults.hero.imageAlt;
  }
  if (isRetiredFilm(saved.video) || !saved.video) {
    merged.video = '';
    merged.videoCredit = '';
  } else if (typeof saved.videoCredit !== 'string') {
    merged.videoCredit = '';
  }
}

export function updateDemoCoverage(content) {
  const former = [
    { id: 'flip', title: 'Прыжок с вращением', url: 'https://t.me/kinderflip_kzn/281' },
    { id: 'track', title: 'Работа на дорожке', url: 'https://t.me/kinderflip_kzn/280' },
    { id: 'floor', title: 'Покрытие в зале', url: 'https://t.me/kinderflip_kzn/279' },
  ];
  if (!Array.isArray(content.coverage) || content.coverage.length !== former.length) return;
  const isOriginal = content.coverage.every((item, index) => item && Object.keys(item).length === 3
    && Object.entries(former[index]).every(([key, value]) => item[key] === value));
  if (isOriginal) content.coverage = structuredClone(defaults.coverage);
}

function isRetiredFilm(value) {
  if (typeof value !== 'string' || !value) return false;
  try {
    const url = new URL(value, import.meta.url);
    return url.origin === retiredDemoFilm.origin && url.pathname === retiredDemoFilm.pathname;
  } catch { return false; }
}

// A local demo upload is playable only in the preview tab that received its draft.
export function allowEditorFilm(value) {
  editorFilm = '';
  try {
    const url = new URL(value);
    if (url.protocol === 'blob:' && url.origin === location.origin) editorFilm = url.href;
  } catch { /* The draft may use a regular upload or no video. */ }
}

export function heroVideoUrl(value, pageBase = document.baseURI) {
  if (typeof value !== 'string' || !value || value.startsWith('//') || /[\\\u0000-\u0020]/.test(value)) return '';
  if (value === editorFilm) return editorFilm;
  if (isRetiredFilm(value)) return '';
  try {
    const assets = new URL('assets/', pageBase);
    const storage = apiOrigin();
    const url = new URL(value, value.startsWith('/media/') ? storage : pageBase);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || !/\.(?:mp4|webm)$/i.test(url.pathname)) return '';
    const bundled = url.origin === assets.origin && url.pathname.startsWith(assets.pathname);
    const uploaded = url.origin === storage && /^\/media\/[a-z\d][\w.-]*$/i.test(url.pathname);
    return bundled || uploaded ? url.href : '';
  } catch { return ''; }
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function mergeContent(initial, saved) {
  if (Array.isArray(initial)) {
    return structuredClone(Array.isArray(saved) ? saved : initial);
  }
  if (isRecord(initial)) {
    const source = isRecord(saved) ? saved : {};
    return Object.fromEntries(Object.entries(initial).map(([field, value]) => [
      field, mergeContent(value, source[field]),
    ]));
  }
  return typeof saved === typeof initial && saved !== null ? saved : initial;
}

function resolveUploadedMedia(content, origin) {
  const fields = [
    [content.hero, 'image'], [content.hero, 'video'], [content.coach, 'image'],
    ...(content.programs || []).map(program => [program, 'image']),
    ...(content.media || []).flatMap(item => [[item, 'url'], [item, 'poster']]),
  ];
  for (const [object, field] of fields) {
    const value = object?.[field];
    if (typeof value === 'string' && value.startsWith('/media/')) {
      object[field] = new URL(value, origin).href;
    }
  }
  return content;
}

export async function loadContent() {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 2800);
  let saved;
  try {
    const response = await fetch(new URL('/api/content', apiOrigin()), {
      signal: controller.signal,
      credentials: 'omit',
      cache: 'no-store',
      referrerPolicy: 'no-referrer',
    });
    if (response.ok && response.headers.get('content-type')?.includes('application/json')) {
      saved = await response.json();
    }
  } catch {
    // The published site remains usable with its bundled content when offline.
  } finally {
    clearTimeout(timeout);
  }
  const content = mergeContent(defaults, saved);
  preserveHeroMedia(content.hero, saved?.hero);
  updateDemoCoverage(content);
  if (content.hero.video && !heroVideoUrl(content.hero.video)) content.hero.video = '';
  return resolveUploadedMedia(content, apiOrigin());
}
