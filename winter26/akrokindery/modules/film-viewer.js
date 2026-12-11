import { telegramPostUrl } from './coverage.js?v=dojo1';

const telegramOrigin = 'https://t.me';
let activeDialog = null;

export function closeFilmViewer() {
  if (activeDialog?.open) activeDialog.close();
}

export function openFilmViewer(film, trigger) {
  const post = telegramPostUrl(film?.url);
  if (!post) return;
  closeFilmViewer();

  const dialog = document.createElement('dialog');
  dialog.className = 'ak-film-viewer';
  const header = document.createElement('header');
  const heading = document.createElement('h2');
  heading.id = 'ak-film-viewer-title';
  heading.textContent = typeof film.title === 'string' && film.title.trim() ? film.title.trim() : 'Видео секции';
  dialog.setAttribute('aria-labelledby', heading.id);
  const close = document.createElement('button');
  close.className = 'ak-film-viewer__close';
  close.type = 'button';
  close.setAttribute('aria-label', 'Закрыть видео');
  close.autofocus = true;
  close.addEventListener('click', () => dialog.close());
  header.append(heading, close);

  const viewport = document.createElement('div');
  viewport.className = 'ak-film-viewer__viewport';
  const iframe = document.createElement('iframe');
  iframe.title = heading.textContent + ' — публикация в Telegram';
  iframe.referrerPolicy = 'no-referrer';
  iframe.allowFullscreen = true;
  const widget = new URL(post);
  widget.search = new URLSearchParams({embed: '1', mode: 'tme', dark: '1'}).toString();

  const source = document.createElement('a');
  source.className = 'ak-film-viewer__source';
  source.textContent = 'Открыть в Telegram';
  source.href = post;
  source.target = '_blank';
  source.rel = 'noopener noreferrer';

  const status = document.createElement('p');
  status.className = 'ak-film-viewer__status';
  status.setAttribute('role', 'status');
  const loadingTimer = window.setTimeout(() => {
    status.textContent = 'Если видео ещё не появилось, откройте публикацию по ссылке ниже.';
  }, 9000);

  function resizeWidget(event) {
    if (event.origin !== telegramOrigin || event.source !== iframe.contentWindow) return;
    if (typeof event.data !== 'string') return;
    try {
      const message = JSON.parse(event.data);
      if (message?.event !== 'resize' && message?.event !== 'ready') return;
      window.clearTimeout(loadingTimer);
      status.textContent = '';
      if (message.event !== 'resize') return;
      const height = Number(message.height);
      if (Number.isFinite(height) && height > 0) {
        iframe.style.height = Math.min(8000, Math.ceil(height)) + 'px';
      }
    } catch { /* Other widget messages do not affect the viewer. */ }
  }

  function closeWhenHidden() {
    if (document.hidden && dialog.open) dialog.close();
  }

  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => {
    window.clearTimeout(loadingTimer);
    window.removeEventListener('message', resizeWidget);
    document.removeEventListener('visibilitychange', closeWhenHidden);
    iframe.remove();
    dialog.remove();
    if (activeDialog === dialog) {
      activeDialog = null;
      if (trigger?.isConnected) trigger.focus({preventScroll: true});
    }
  }, {once: true});

  window.addEventListener('message', resizeWidget);
  document.addEventListener('visibilitychange', closeWhenHidden);
  dialog.append(header, viewport, status, source);
  document.body.append(dialog);
  activeDialog = dialog;
  dialog.showModal();
  iframe.src = widget.href;
  viewport.append(iframe);
}
