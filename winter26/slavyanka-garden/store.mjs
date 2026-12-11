import * as config from './config.mjs';
import {isVideoFrame} from './project-media.mjs?v=atelier5';

const {API_ORIGIN, STUDIO_ORIGIN} = config;
const site = new URL('./', import.meta.url);
export const isDemo = new URLSearchParams(location.search).get('demo') === '1';
const mediaPrefix = './demo-media/';
const databaseName = 'marina-vasetskaia-editor-v1:' + site.pathname;
const previews = new Map();
const uploadedPath = /^\/media\/[a-f0-9]{64}\.(?:jpg|png|webp|mp4|webm)$/;
const formats = new Map([
  ['image/jpeg', 'jpg'], ['image/png', 'png'], ['image/webp', 'webp'],
  ['video/mp4', 'mp4'], ['video/webm', 'webm'],
]);
let token = '';
let database;

function failure(message, status) {
  return Object.assign(new Error(message), {status});
}

function storageFailure(error) {
  if (error?.status) return error;
  if (error?.name === 'QuotaExceededError') {
    return failure('Хранилище браузера заполнено. Освободите место или выберите меньший файл.', 507);
  }
  return failure('Браузер не смог сохранить или прочитать данные демоверсии. Проверьте разрешение на хранение данных сайта.', 503);
}

function openDatabase() {
  if (!database) {
    database = new Promise((resolve, reject) => {
      const request = indexedDB.open(databaseName, 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore('content');
        request.result.createObjectStore('media');
      };
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => { db.close(); database = undefined; };
        resolve(db);
      };
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(failure('Закройте другие вкладки демоверсии и повторите попытку.', 503));
    }).catch(error => {
      database = undefined;
      throw storageFailure(error);
    });
  }
  return database;
}

async function getRecord(store, key) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const request = db.transaction(store).objectStore(store).get(key);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(storageFailure(request.error));
  });
}

async function fetchJSON(url, options = {}, timeout = 10000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(url, {
      ...options, signal: controller.signal, credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer',
    });
    if (response.status === 204) return null;
    const result = await response.json().catch(error => {
      if (controller.signal.aborted) throw error;
      return null;
    });
    if (!response.ok) {
      const message = result?.message || result?.error;
      if (response.status === 401) token = '';
      const error = failure(typeof message === 'string' ? message : 'Сервер отклонил запрос. Попробуйте ещё раз.', response.status);
      error.retryable = [408, 500, 502, 503, 504].includes(response.status);
      throw error;
    }
    if (result === null) throw failure('Сервер вернул неполные данные.', 502);
    return result;
  } catch (error) {
    if (error.status) throw error;
    const unavailable = failure(controller.signal.aborted
      ? 'Сервер не ответил вовремя. Попробуйте ещё раз.'
      : 'Нет связи с сервером. Проверьте подключение и повторите попытку.', 503);
    unavailable.retryable = true;
    throw unavailable;
  } finally {
    clearTimeout(timer);
  }
}

function api(path, options = {}, timeout) {
  if (!API_ORIGIN) throw failure('Сервер публикации ещё не подключён.', 503);
  const headers = new Headers(options.headers);
  if (token) headers.set('Authorization', 'Bearer ' + token);
  return fetchJSON(new URL(path, API_ORIGIN), {...options, headers}, timeout);
}

function seed() {
  return fetchJSON(new URL('content.json', site));
}

async function demoSnapshot() {
  const saved = await getRecord('content', 'draft');
  return saved ?? {content: await seed(), revision: null};
}

async function publishedSnapshot() {
  let saved;
  try {
    saved = await api('/api/content', {}, 9000);
  } catch (error) {
    if (!error.retryable) throw error;
    await new Promise(resolve => setTimeout(resolve, 400));
    saved = await api('/api/content', {}, 9000);
  }
  // The API explicitly returns this pair until the owner's first publication.
  if (saved?.content === null && saved.revision === null) return {content: await seed(), revision: null};
  const doc = saved?.content;
  if (typeof saved?.revision !== 'string' || !doc ||
      !['profile', 'copy', 'contact', 'legal'].every(key => doc[key] && typeof doc[key] === 'object' && !Array.isArray(doc[key])) ||
      !['projects', 'rates', 'media', 'reviews'].every(key => Array.isArray(doc[key]))) {
    throw failure('Не удалось прочитать опубликованную версию сайта.', 502);
  }
  return saved;
}

export async function readPublishedContent() {
  const {content} = await publishedSnapshot();
  return resolveContentMedia(content);
}

export async function readContent() {
  if (!isDemo) return readPublishedContent();
  let content;
  try {
    ({content} = await demoSnapshot());
  } catch {
    content = await seed();
  }
  return resolveContentMedia(content);
}

export async function openEditor() {
  if (!isDemo) {
    if (!token || !(await api('/api/session')).authenticated) {
      token = '';
      throw failure('Введите пароль владельца.', 401);
    }
  }
  return isDemo ? demoSnapshot() : publishedSnapshot();
}

export async function login(password) {
  if (isDemo) return;
  const result = await api('/api/login', {
    method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({password}),
  });
  if (typeof result.token !== 'string' || !result.token) {
    throw failure('Сервер не подтвердил вход. Повторите попытку.', 401);
  }
  token = result.token;
}

export async function logout() {
  if (!token || isDemo) return;
  try {
    await api('/api/logout', {method: 'POST'});
  } finally {
    token = '';
    for (const url of previews.values()) URL.revokeObjectURL(url);
    previews.clear();
  }
}

function demoMediaReferences(content) {
  const refs = new Set();
  function collect(value) {
    if (typeof value === 'string' && value.startsWith(mediaPrefix)) refs.add(value);
    else if (value && typeof value === 'object') Object.values(value).forEach(collect);
  }
  collect(content);
  return refs;
}

export async function saveContent(content, revision) {
  if (!isDemo) {
    if (!token) throw failure('Войдите в панель, чтобы опубликовать изменения.', 401);
    return api('/api/content', {
      method: 'PUT', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({content, revision}),
    });
  }
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(['content', 'media'], 'readwrite');
    const store = tx.objectStore('content');
    const current = store.get('draft');
    const removed = [];
    let updated;
    let conflict;
    current.onsuccess = () => {
      if ((current.result?.revision ?? null) !== revision) {
        conflict = failure('Данные изменились в другой вкладке. Откройте свежую версию перед сохранением.', 409);
        tx.abort();
        return;
      }
      updated = {content, revision: crypto.randomUUID()};
      store.put(updated, 'draft');
      const retained = demoMediaReferences(content);
      for (const src of demoMediaReferences(current.result?.content)) {
        if (retained.has(src)) continue;
        tx.objectStore('media').delete(src);
        removed.push(src);
      }
    };
    tx.oncomplete = () => {
      for (const src of removed) {
        if (previews.has(src)) URL.revokeObjectURL(previews.get(src));
        previews.delete(src);
      }
      resolve(updated);
    };
    tx.onabort = () => reject(conflict || storageFailure(tx.error));
  });
}

function matchesType(bytes, extension) {
  const signature = String.fromCharCode(...bytes);
  switch (extension) {
    case 'jpg': return bytes.length >= 4 && signature.startsWith('\xff\xd8\xff');
    case 'png': return bytes.length >= 33 && signature.startsWith('\x89PNG\r\n\x1a\n') && signature.slice(12, 16) === 'IHDR';
    case 'webp': return bytes.length >= 20 && signature.startsWith('RIFF') && signature.slice(8, 12) === 'WEBP' &&
      ['VP8 ', 'VP8L', 'VP8X'].includes(signature.slice(12, 16));
    case 'mp4': return bytes.length >= 16 && new DataView(bytes.buffer, bytes.byteOffset, 4).getUint32(0) >= 16 &&
      signature.slice(4, 8) === 'ftyp';
    case 'webm': return bytes.length >= 8 && signature.startsWith('\x1a\x45\xdf\xa3') && signature.includes('webm');
    default: return false;
  }
}

export async function uploadMedia(file) {
  const extension = formats.get(file?.type);
  if (!extension) throw failure('Выберите фото JPG, PNG, WebP или видео MP4, WebM.', 415);
  const limit = file.type.startsWith('video/') ? 64 : 12;
  if (!file.size || file.size > limit * 1024 * 1024) {
    throw failure('Размер файла должен быть от 1 байта до ' + limit + ' МиБ.', 413);
  }
  if (!matchesType(new Uint8Array(await file.slice(0, 4096).arrayBuffer()), extension)) {
    throw failure('Формат содержимого файла не соответствует его типу.', 415);
  }
  if (!isDemo) {
    if (!token) throw failure('Войдите в панель для загрузки файлов.', 401);
    const result = await api('/api/media', {method: 'POST', headers: {'Content-Type': file.type}, body: file}, 180000);
    if (typeof result.src !== 'string' || !result.src) throw failure('Сервер не вернул адрес файла.', 502);
    let src = result.src;
    if (STUDIO_ORIGIN) {
      // Keep new uploads portable between the www alias and the primary host.
      const url = new URL(src, STUDIO_ORIGIN);
      if (url.origin !== STUDIO_ORIGIN || url.username || url.password || url.search || url.hash ||
          !uploadedPath.test(url.pathname)) {
        throw failure('Сервер вернул неверный адрес файла.', 502);
      }
      src = url.pathname;
    }
    previews.set(src, URL.createObjectURL(file));
    return src;
  }
  const src = mediaPrefix + crypto.randomUUID() + '.' + extension;
  const db = await openDatabase();
  await new Promise((resolve, reject) => {
    const tx = db.transaction('media', 'readwrite');
    tx.objectStore('media').add(file, src);
    tx.oncomplete = resolve;
    tx.onabort = () => reject(storageFailure(tx.error));
  });
  return src;
}

export async function mediaUrl(src) {
  if (typeof src !== 'string' || !src.trim()) return '';
  if (previews.has(src)) return previews.get(src);
  if (!src.startsWith(mediaPrefix)) {
    try {
      if (src.startsWith('/media/')) return API_ORIGIN ? new URL(src, API_ORIGIN).href : '';
      const url = new URL(src, site);
      return url.protocol === 'https:' || (url.origin === site.origin && ['http:', 'blob:'].includes(url.protocol)) ? src : '';
    } catch { return ''; }
  }
  if (!isDemo) return '';
  if (!previews.has(src)) {
    const file = await getRecord('media', src);
    if (!file) return '';
    if (!previews.has(src)) previews.set(src, URL.createObjectURL(file));
  }
  return previews.get(src);
}

// A draft may reference a new file which only its editor can read. Return the
// Blob itself so the preview creates an object URL in its own document.
export async function draftMedia(src, signal) {
  const resolved = await mediaUrl(src);
  if (!resolved) throw failure('Файл черновика недоступен. Выберите его в редакторе ещё раз.', 404);
  const url = new URL(resolved, site);
  const options = {signal, credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', redirect: 'error'};
  if (url.protocol === 'blob:' && url.origin === site.origin) {
    const response = await fetch(url, options);
    if (!response.ok) throw failure('Не удалось открыть загруженный файл.', 404);
    return response.blob();
  }
  // Public assets stay as normal URLs. A previously uploaded private file
  // can be retrieved only from this site's exact media endpoint.
  if (!token || !API_ORIGIN || url.origin !== new URL(API_ORIGIN).origin || url.username || url.password ||
      !uploadedPath.test(url.pathname) || url.search || url.hash) return resolved;
  const probe = await fetch(url, {...options, method: 'HEAD'});
  if (probe.ok) return resolved;
  const response = await fetch(url, {...options, headers: {Authorization: 'Bearer ' + token}});
  const type = (response.headers.get('Content-Type') || '').split(';')[0];
  if (!response.ok || !formats.has(type)) throw failure('Не удалось загрузить файл для предпросмотра.', response.status);
  return response.blob();
}

export async function resolveContentMedia(content, resolve = mediaUrl) {
  const copy = structuredClone(content);
  const fields = [[copy.profile, 'heroImage'], [copy.profile, 'brandLogo']];
  for (const project of copy.projects || []) {
    fields.push([project, 'cover']);
    for (const frame of project.frames || []) fields.push([frame, 'src', true]);
  }
  for (const item of copy.media || []) fields.push([item, 'src'], [item, 'poster']);
  await Promise.all(fields.map(async ([item, key, projectFrame]) => {
    if (!item?.[key]) return;
    // A blob: URL no longer carries the extension of a legacy video frame.
    const wasVideo = projectFrame && isVideoFrame(item);
    item[key] = await resolve(item[key]);
    if (projectFrame && (wasVideo || isVideoFrame(item))) item.kind = 'video';
  }));
  return copy;
}
