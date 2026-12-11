import { defaults } from '../data.js?v=dojo1';
import { allowEditorFilm, apiOrigin, preserveHeroMedia, updateDemoCoverage } from '../store.js?v=dojo1';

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
    const hasDemoFilm = demo && data.hero.video?.startsWith('blob:');
    if (!hasDemoFilm) prepare(data.hero, 'video');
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
  preserveHeroMedia(packet.data.hero, packet.data.hero);
  updateDemoCoverage(packet.data);
  if (packet.demo) allowEditorFilm(packet.data.hero.video);
  const notice = document.createElement('aside');
  notice.setAttribute('aria-label', 'Предпросмотр');
  notice.style.cssText = 'background:#ff572d;color:#181b17;padding:9px 16px;text-align:center;font:600 14px/1.45 "Golos Text",Arial,sans-serif;';
  notice.textContent = packet.demo ? 'Предпросмотр демоверсии · Изменения видны только вам.' :
    'Предпросмотр черновика · Изменения ещё не опубликованы.';
  if (packet.localMedia) notice.append(' Локальные файлы демоверсии доступны в редакторе.');
  if (packet.demo && packet.data.hero.video?.startsWith('blob:')) notice.append(' Для показа загруженного ролика держите вкладку редактора открытой.');
  document.body.prepend(notice);
  document.title = 'Предпросмотр · ' + document.title;
  return packet.data;
}
