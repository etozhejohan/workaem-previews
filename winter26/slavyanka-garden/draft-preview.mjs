import {draftMedia, isDemo, resolveContentMedia} from './store.mjs?v=atelier5';

const editor = new URL('./admin.html', import.meta.url);
export const previewPages = Object.freeze({
  studio:'Главная', practice:'Практика', projects:'Портфолио', estimate:'Калькулятор', contact:'Контакт',
});
const previewPaths = new Set(Object.keys(previewPages).map(name => new URL('./' + name + '.html', editor).pathname));
const keyName = 'draft-preview';
const query = new URLSearchParams(location.search);
export const previewMode = query.has(keyName);
const channelName = 'marina-studio:draft-preview';
const sections = ['profile', 'copy', 'contact', 'legal', 'projects', 'rates', 'media', 'reviews'];
const connectTimeout = 15000;
const mediaTimeout = 90000;
let closeActive;

function isEditor(tab) {
  try {
    const url = new URL(tab.location.href);
    return url.origin === editor.origin && url.pathname === editor.pathname;
  } catch { return false; }
}

function isPreview(tab, key) {
  try {
    const url = new URL(tab.location.href);
    return url.origin === editor.origin && previewPaths.has(url.pathname) &&
      url.searchParams.get(keyName) === key && url.searchParams.getAll(keyName).length === 1;
  } catch { return false; }
}

function disconnected() {
  return new Error('Связь с редактором потеряна. Откройте предпросмотр заново из панели.');
}

export function closeDraftPreview() {
  closeActive?.();
}

export async function openDraftPreview(content, name = 'studio') {
  if (typeof name !== 'string' || !Object.hasOwn(previewPages,name)) throw new Error('Выберите страницу сайта для просмотра.');
  const key = crypto.randomUUID().replaceAll('-', '');
  const url = new URL('./' + name + '.html', editor);
  url.searchParams.set(keyName, key);
  if (isDemo) url.searchParams.set('demo', '1');
  const snapshot = structuredClone(Object.fromEntries(sections.map(name => [name, content[name]])));
  const child = window.open(url.href, '_blank');
  if (!child) throw new Error('Разрешите всплывающие окна для сайта и нажмите «Предпросмотр» ещё раз.');
  closeDraftPreview();

  return new Promise((resolve, reject) => {
    const controller = new AbortController();
    const ports = new Set();
    let connected = false;
    let prepared;
    let deadline = setTimeout(() => stop(disconnected()), connectTimeout);
    const closed = setInterval(() => {
      if (child.closed || (connected && !isPreview(child, key))) stop(disconnected());
    }, 1000);
    const close = () => {
      if (isPreview(child, key)) child.close();
      stop(disconnected());
    };
    closeActive = close;

    function stop(error) {
      if (controller.signal.aborted) return;
      controller.abort();
      clearInterval(closed);
      clearTimeout(deadline);
      window.removeEventListener('message', respond);
      window.removeEventListener('pagehide', close);
      for (const port of ports) port.close();
      ports.clear();
      if (closeActive === close) closeActive = undefined;
      reject(error);
    }

    async function respond(event) {
      const {data} = event;
      if (event.origin !== editor.origin || event.source !== child || data?.type !== channelName ||
          data.key !== key || event.ports.length !== 1 || !isPreview(child, key)) return;
      connected = true;
      const port = event.ports[0];
      ports.add(port);
      port.postMessage({type: 'connected', key});
      clearTimeout(deadline);
      deadline = setTimeout(() => stop(disconnected()), mediaTimeout);
      port.onmessage = ({data: reply}) => {
        if (reply?.type !== 'shown' || reply.key !== key) return;
        clearTimeout(deadline);
        ports.delete(port);
        port.close();
        resolve();
      };
      try {
        if (!prepared) {
          const files = new Map();
          prepared = resolveContentMedia(snapshot, src => {
            if (!files.has(src)) files.set(src, draftMedia(src, controller.signal));
            return files.get(src);
          });
        }
        const content = await prepared;
        if (!controller.signal.aborted && isPreview(child,key)) port.postMessage({type: 'content', key, content});
      } catch {
        const message = 'Не удалось прочитать материалы черновика. Проверьте вложения и откройте предпросмотр ещё раз.';
        if (!controller.signal.aborted) port.postMessage({type: 'error', key, message});
        stop(new Error(message));
      }
    }
    window.addEventListener('message', respond);
    window.addEventListener('pagehide', close, {once: true});
  });
}

// Each page load requests the same immutable snapshot from its own opener.
// The capability in the URL is insufficient without that window relationship.
export async function readDraftPreview() {
  const key = query.get(keyName);
  const parent = window.opener;
  if (!/^[a-f0-9]{32}$/.test(key || '') || !isPreview(window,key) || !parent || parent.closed || !isEditor(parent)) {
    throw new Error('Откройте предпросмотр кнопкой в редакторе и оставьте вкладку редактора открытой.');
  }
  const {port1, port2} = new MessageChannel();
  return new Promise((resolve, reject) => {
    const urls = new Map();
    let deadline = setTimeout(() => fail(disconnected()), connectTimeout);
    const closed = setInterval(() => { if (parent.closed) fail(disconnected()); }, 1000);
    const cancel = () => fail(disconnected());
    function finish() {
      clearTimeout(deadline);
      clearInterval(closed);
      window.removeEventListener('pagehide', cancel);
      port1.close();
    }
    function revoke() {
      for (const url of urls.values()) URL.revokeObjectURL(url);
      urls.clear();
    }
    function fail(error) {
      finish();
      revoke();
      reject(error);
    }
    port1.onmessage = async ({data}) => {
      if (data?.key !== key) return;
      if (data.type === 'connected') {
        clearTimeout(deadline);
        deadline = setTimeout(() => fail(disconnected()), mediaTimeout);
        return;
      }
      if (data.type === 'error') return fail(new Error(data.message));
      if (data.type !== 'content' || !isEditor(parent) || !isPreview(window,key)) return fail(disconnected());
      try {
        const content = await resolveContentMedia(data.content, value => {
          if (!(value instanceof Blob)) return value;
          if (!urls.has(value)) urls.set(value, URL.createObjectURL(value));
          return urls.get(value);
        });
        port1.postMessage({type: 'shown', key});
        finish();
        window.addEventListener('pagehide', event => { if (!event.persisted) revoke(); });
        resolve(content);
      } catch { fail(disconnected()); }
    };
    port1.onmessageerror = cancel;
    window.addEventListener('pagehide', cancel, {once: true});
    try { parent.postMessage({type: channelName, key}, editor.origin, [port2]); }
    catch { fail(disconnected()); }
  });
}
