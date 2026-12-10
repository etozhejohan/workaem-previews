import { apiOrigin } from '../store.js';

const photos = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'];
const videos = ['video/mp4', 'video/webm'];
const supported = [...photos, ...videos];
export const MEDIA_ACCEPT = supported.join(',');

export function acceptFor(type) {
  if (type === 'photo') return photos.join(',');
  if (type === 'video') return videos.join(',');
  return MEDIA_ACCEPT;
}

function uploadError(status) {
  const messages = {
    400: 'Сервер отклонил файл. Проверьте формат и попробуйте ещё раз.',
    401: 'Сессия истекла. Войдите в панель и повторите загрузку.',
    403: 'Сервер отклонил доступ к загрузке. Войдите в панель повторно.',
    413: 'Файл превышает лимит хранилища.',
    415: 'Содержимое файла не соответствует поддерживаемому формату.',
    429: 'Слишком много загрузок подряд. Повторите немного позже.',
    503: 'Файловое хранилище временно недоступно.',
  };
  return new Error(messages[status] || 'Загрузка не удалась. Повторите попытку позже.');
}

export async function uploadMedia(file, { onProgress, signal, token, endpoint } = {}) {
  if (!(file instanceof Blob) || !file.size) throw new Error('Выберите непустой файл.');
  if (!supported.includes(file.type)) throw new Error('Выберите фото JPEG, PNG, WebP, GIF, AVIF или видео MP4, WebM.');
  const limitMiB = videos.includes(file.type) ? 48 : 12;
  if (file.size > limitMiB * 1024 * 1024) throw new Error('Максимальный размер файла — ' + limitMiB + ' МиБ.');
  const expected = new URL('/api/media', apiOrigin() || location.origin);
  const target = new URL(endpoint || expected, location.origin);
  if (target.href !== expected.href) throw new Error('Адрес хранилища не совпадает с настройками сайта.');
  const crossOrigin = target.origin !== location.origin;
  if (crossOrigin && (!token || target.protocol !== 'https:')) throw new Error('Для загрузки войдите в панель через защищённое соединение.');
  const canceled = () => new DOMException('Загрузка отменена.', 'AbortError');
  if (signal?.aborted) throw canceled();
  // The storage API keeps up to 160 Unicode code points in the display name.
  const fileName = typeof file.name === 'string' ? Array.from(file.name.trim()).slice(0, 160).join('') : '';
  const encodedName = fileName ? encodeURIComponent(new TextDecoder().decode(new TextEncoder().encode(fileName))) : '';

  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    const abort = () => request.abort();
    request.open('POST', target.href);
    request.responseType = 'json';
    request.timeout = 10 * 60 * 1000;
    request.withCredentials = !crossOrigin;
    request.setRequestHeader('Content-Type', file.type);
    if (encodedName) request.setRequestHeader('X-File-Name', encodedName);
    if (crossOrigin) request.setRequestHeader('Authorization', 'Bearer ' + token);
    signal?.addEventListener('abort', abort, { once: true });
    request.addEventListener('loadend', () => signal?.removeEventListener('abort', abort), { once: true });
    if (typeof onProgress === 'function') {
      request.upload.addEventListener('progress', event => {
        if (event.lengthComputable) onProgress(Math.round(event.loaded / event.total * 100));
      });
    }
    request.addEventListener('abort', () => reject(canceled()));
    request.addEventListener('error', () => reject(new Error('Нет связи с файловым хранилищем. Проверьте соединение и попробуйте ещё раз.')));
    request.addEventListener('timeout', () => reject(new Error('Не удалось дождаться загрузки файла. Повторите попытку.')));
    request.addEventListener('load', () => {
      if (request.status < 200 || request.status >= 300) {
        reject(uploadError(request.status));
        return;
      }
      const path = request.response?.url;
      if (typeof path !== 'string' || !/^\/media\/[a-z\d][\w.-]*$/i.test(path)) {
        reject(new Error('Хранилище не вернуло адрес загруженного файла.'));
        return;
      }
      resolve({ url: path });
    });
    request.send(file);
  });
}
