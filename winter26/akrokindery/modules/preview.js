import { defaults } from '../data.js?v=flight2';
import { apiOrigin } from '../store.js';

const storagePrefix = 'akrokindery.editor-preview.';

export function openEditorPreview(draft, demo) {
  const child = window.open('about:blank', '_blank');
  if (!child) throw new Error('Разрешите открывать новую вкладку для предпросмотра.');
  try {
    const data = structuredClone(draft);
    let localMedia = false;
    function prepare(object, key, fallback = '') {
      const value = object[key];
      if (typeof value !== 'string') return;
      if (value.startsWith('/media/')) object[key] = new URL(value, apiOrigin()).href;
      if (value.startsWith('blob:')) {
        localMedia = true;
        object[key] = fallback;
      }
    }
    prepare(data.hero, 'image', defaults.hero.image);
    prepare(data.hero, 'video');
    prepare(data.coach, 'image');
    for (const program of data.programs) {
      prepare(program, 'image', defaults.programs.find(item => item.id === program.id)?.image || '');
    }
    for (const item of data.media) {
      prepare(item, 'url');
      prepare(item, 'poster');
    }
    const nonce = crypto.randomUUID();
    const target = new URL('../', location.href);
    target.searchParams.set('preview', nonce);
    child.opener = null;
    child.sessionStorage.setItem(storagePrefix + nonce, JSON.stringify({
      data, demo: Boolean(demo), localMedia, expiresAt: Date.now() + 120000,
    }));
    child.location.replace(target.href);
  } catch {
    child.close();
    throw new Error('Не удалось передать черновик в новую вкладку. Проверьте доступ к хранилищу браузера.');
  }
}

export function readEditorPreview() {
  const current = new URL(location.href);
  const nonce = current.searchParams.get('preview');
  if (!nonce || !/^[\da-f-]{36}$/i.test(nonce)) return null;
  const key = storagePrefix + nonce;
  let packet;
  try {
    const raw = sessionStorage.getItem(key);
    sessionStorage.removeItem(key);
    current.searchParams.delete('preview');
    history.replaceState(history.state, '', current.href);
    if (!raw) return null;
    packet = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!packet.data?.hero || !Number.isFinite(packet.expiresAt) || packet.expiresAt < Date.now()) return null;
  const notice = document.createElement('aside');
  notice.setAttribute('aria-label', 'Предпросмотр');
  notice.style.cssText = 'background:#ff572d;color:#181b17;padding:9px 16px;text-align:center;font:600 14px/1.45 "Golos Text",Arial,sans-serif;';
  notice.textContent = packet.demo ? 'Предпросмотр демоверсии · Изменения видны только вам.' :
    'Предпросмотр черновика · Изменения ещё не опубликованы.';
  if (packet.localMedia) notice.append(' Локальные файлы демоверсии доступны в редакторе.');
  document.body.prepend(notice);
  document.title = 'Предпросмотр · ' + document.title;
  return packet.data;
}
