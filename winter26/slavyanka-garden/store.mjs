import {API_ORIGIN} from './config.mjs';

const site = new URL('./', import.meta.url);
export const isDemo = new URLSearchParams(location.search).get('demo') === '1';
const mediaPrefix = './demo-media/';
const databaseName = 'marina-vasetskaia-editor-v1:' + site.pathname;
const previews = new Map();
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
    const result = await response.json().catch(() => null);
    if (!response.ok) {
      const message = result?.message || result?.error;
      if (response.status === 401) token = '';
      throw failure(typeof message === 'string' ? message : 'Сервер отклонил запрос. Попробуйте ещё раз.', response.status);
    }
    if (result === null) throw failure('Сервер вернул неполные данные.', 502);
    return result;
  } catch (error) {
    if (error.status) throw error;
    throw failure(error.name === 'AbortError'
      ? 'Сервер не ответил вовремя. Проверьте соединение и откройте последнюю сохранённую версию.'
      : 'Нет связи с сервером. Проверьте подключение и повторите попытку.', 503);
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

async function snapshot(demo, timeout) {
  const saved = demo
    ? await getRecord('content', 'draft')
    : await api('/api/content', {}, timeout);
  if (saved?.content) return saved;
  return {content: await seed(), revision: saved?.revision ?? null};
}

export async function readContent() {
  let content;
  try {
    ({content} = await snapshot(isDemo, 3200));
  } catch {
    content = await seed();
  }
  return isDemo ? resolveContentMedia(content) : content;
}

export async function openEditor() {
  if (!isDemo) {
    if (!token || !(await api('/api/session')).authenticated) {
      token = '';
      throw failure('Введите пароль владельца.', 401);
    }
  }
  return snapshot(isDemo);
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

export async function saveContent(content, revision) {
  if (!isDemo) {
    if (!token) throw failure('Войдите в панель, чтобы опубликовать изменения.', 401);
    return api('/api/content', {
      method: 'PUT', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({content, revision}),
    });
  }
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('content', 'readwrite');
    const store = tx.objectStore('content');
    const current = store.get('draft');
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
    };
    tx.oncomplete = () => resolve(updated);
    tx.onabort = () => reject(conflict || storageFailure(tx.error));
  });
}

function matchesType(bytes, extension) {
  const signature = String.fromCharCode(...bytes);
  switch (extension) {
    case 'jpg': return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
    case 'png': return signature.startsWith('\x89PNG\r\n\x1a\n');
    case 'webp': return signature.startsWith('RIFF') && signature.slice(8, 12) === 'WEBP';
    case 'mp4': return signature.slice(4, 8) === 'ftyp';
    case 'webm': return signature.startsWith('\x1a\x45\xdf\xa3');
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
  if (!matchesType(new Uint8Array(await file.slice(0, 16).arrayBuffer()), extension)) {
    throw failure('Формат содержимого файла не соответствует его типу.', 415);
  }
  if (!isDemo) {
    if (!token) throw failure('Войдите в панель для загрузки файлов.', 401);
    const result = await api('/api/media', {method: 'POST', headers: {'Content-Type': file.type}, body: file}, 180000);
    if (typeof result.src !== 'string' || !result.src) throw failure('Сервер не вернул адрес файла.', 502);
    previews.set(result.src, URL.createObjectURL(file));
    return result.src;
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

export async function resolveContentMedia(content) {
  const copy = structuredClone(content);
  const fields = [[copy.profile, 'heroImage']];
  for (const project of copy.projects || []) {
    for (const frame of project.frames || []) fields.push([frame, 'src']);
  }
  for (const item of copy.media || []) fields.push([item, 'src'], [item, 'poster']);
  await Promise.all(fields.map(async ([item, key]) => {
    if (item?.[key]) item[key] = await mediaUrl(item[key]);
  }));
  return copy;
}
