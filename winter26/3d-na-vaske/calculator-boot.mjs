const mounts = new WeakMap();

// The section can be reached by scrolling, fragment navigation, or keyboard.
export function mountCalculatorWhenNeeded(host, content) {
  mounts.get(host)?.();
  const controller = new AbortController();
  const { signal } = controller;
  const section = host.closest('section') || host;
  const targets = new Set([section.id, host.id].filter(Boolean).map(id => '#' + id));
  const placeholder = document.createElement('div');
  placeholder.className = 'vcalc';
  // Reserve the space occupied by the two columns (stacked on phones).
  placeholder.style.minBlockSize = matchMedia('(max-width: 52rem)').matches ? '79rem' : '44.5rem';
  const panel = document.createElement('div');
  panel.className = 'vcalc-stage';
  const message = document.createElement('p');
  message.setAttribute('role', 'status');
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'vcalc-filebutton';
  button.textContent = 'Открыть калькулятор';
  panel.append(message, button);
  placeholder.append(panel);
  host.replaceChildren(placeholder);
  let observer;
  let state = 'idle';
  let unmount;

  function cleanup() {
    if (mounts.get(host) !== cleanup) return;
    controller.abort();
    observer?.disconnect();
    unmount?.();
    mounts.delete(host);
  }
  mounts.set(host, cleanup);

  async function load() {
    if (state !== 'idle' || signal.aborted) return;
    state = 'loading';
    observer?.disconnect();
    message.textContent = 'Загружаем калькулятор…';
    button.setAttribute('aria-disabled', 'true');
    try {
      const { mountCalculator } = await import('./calculator.mjs?v=74c6a371d980869e');
      if (signal.aborted) return;
      const restoreFocus = document.activeElement === button;
      unmount = mountCalculator(host, content);
      state = 'ready';
      controller.abort();
      if (restoreFocus) host.querySelector('[data-c="choose"]')?.focus({ preventScroll: true });
    } catch {
      if (signal.aborted) return;
      state = 'error';
      host.replaceChildren(placeholder);
      message.textContent = 'Не удалось загрузить калькулятор. Проверьте подключение и повторите попытку.';
      button.removeAttribute('aria-disabled');
      button.textContent = 'Повторить загрузку';
    }
  }

  button.addEventListener('click', () => {
    if (state === 'error') {
      // A fresh document also retries failed transitive imports in the module map.
      if (section.id) {
        const url = new URL(location.href);
        url.hash = section.id;
        history.replaceState(history.state, '', url);
      }
      location.reload();
    } else load();
  }, { signal });

  function onLink(event) {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    if (event.type === 'keydown' && event.key !== 'Enter') return;
    const link = event.target.closest?.('a[href]');
    if (!link || link.target === '_blank' || !targets.has(link.hash)) return;
    if (link.origin === location.origin && link.pathname === location.pathname && link.search === location.search) load();
  }
  document.addEventListener('click', onLink, { capture: true, signal });
  document.addEventListener('keydown', onLink, { capture: true, signal });
  window.addEventListener('hashchange', () => { if (targets.has(location.hash)) load(); }, { signal });

  if (targets.has(location.hash) || !('IntersectionObserver' in window)) {
    load();
  } else {
    observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) load();
    }, { rootMargin: '260px 0px' });
    observer.observe(section);
  }
  return cleanup;
}