import { defaults } from './data.js?v=flight2';
import { backendOrigin } from './runtime.js';

export function apiOrigin() {
  const localPreview = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  if (localPreview && new URLSearchParams(location.search).get('api') !== 'remote') {
    return location.origin;
  }
  return backendOrigin ? new URL(backendOrigin).origin : location.origin;
}

// A custom photo in a pre-video publication stays the owner's chosen cover.
export function preserveHeroMedia(merged, saved) {
  if (!saved) return;
  if (typeof saved.video !== 'string' && typeof saved.image === 'string' && saved.image !== defaults.hero.image) {
    merged.video = '';
    merged.videoCredit = '';
  } else if (typeof saved.video === 'string' && saved.video !== defaults.hero.video && typeof saved.videoCredit !== 'string') {
    merged.videoCredit = '';
  }
}

export function heroVideoUrl(value, pageBase = document.baseURI) {
  if (typeof value !== 'string' || !value || value.startsWith('//') || /[\\\u0000-\u0020]/.test(value)) return '';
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
  if (content.hero.video && !heroVideoUrl(content.hero.video)) content.hero.video = '';
  return resolveUploadedMedia(content, apiOrigin());
}
