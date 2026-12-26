(() => {
  'use strict';
  const section = document.getElementById('features');
  if (!section) return;
  const source = new URL(document.currentScript.src);
  const tabs = Array.from(section.querySelectorAll('[data-lab-tab]'));
  const panels = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')));
  const preview = section.querySelector('[data-car-start]');
  const still = preview.querySelector('img');
  const assembled = still.src;
  const counter = section.querySelector('[data-lab-pos]');
  const announcement = section.querySelector('[data-lab-announcement]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const simple = () => reduced.matches || document.documentElement.dataset.motion === 'less';
  const two = n => String(n).padStart(2, '0');
  let index = 0;

  // Play once, in view. Keep the first still if motion or data saving is requested.
  async function illustrate() {
    const connection = navigator.connection;
    if (simple() || document.hidden || index !== 0 || preview.hidden || preview.disabled ||
        connection?.saveData || ['slow-2g', '2g'].includes(connection?.effectiveType)) return;
    const frames = [32, 66, 100].map(value => {
      const image = new Image();
      image.src = assembled.replace('stage-0.webp', 'stage-' + value + '.webp');
      return image;
    });
    try {
      await Promise.all([still, ...frames].map(image => image.decode()));
    } catch { return; }
    for (const [delay, frame] of [[520, 0], [280, 1], [270, 2], [980, 1], [230, 0]]) {
      await new Promise(resolve => setTimeout(resolve, delay));
      if (simple() || document.hidden || preview.hidden || preview.disabled || index !== 0) break;
      still.src = frames[frame].src;
    }
    await new Promise(resolve => setTimeout(resolve, 240));
    if (still.src !== assembled) still.src = assembled;
  }

  // The standalone examples read document.currentScript to locate their local files.
  function load(node) {
    return new Promise((resolve, reject) => {
      node.onload = resolve;
      node.onerror = () => { node.remove(); reject(new Error('Не удалось загрузить пример')); };
      document.head.append(node);
    });
  }
  async function mount(panel) {
    const scene = panel.querySelector('.home-lab__scene');
    if (scene.dataset.state) return;
    const key = panel.dataset.labPanel;
    const host = scene.querySelector('[data-lab-' + key + ']');
    const status = scene.querySelector('.home-lab__status');
    const launching = key === 'car' && document.activeElement === preview;
    // Hold the still in place until the viewer can display its own loading state.
    if (key === 'car') preview.disabled = true;
    status.textContent = key === 'car' ? 'Запускаем 3D…' : 'Загружаем пример…';
    scene.dataset.state = 'loading';
    host.setAttribute('aria-busy', 'true');
    try {
      if (!scene.hasAttribute('data-styled')) {
        const style = document.createElement('link');
        style.rel = 'stylesheet';
        style.href = new URL('../css/lab-' + key + '.css' + source.search, source).href;
        await load(style);
        scene.setAttribute('data-styled', '');
      }
      // A quick change of tabs should not initialise a scene the visitor skipped.
      if (panel.hidden) {
        delete scene.dataset.state;
        status.textContent = '';
        return;
      }
      const script = document.createElement('script');
      script.src = new URL('lab-' + key + '.js' + source.search, source).href;
      await load(script);
      // Some examples defer their first render while their tab is hidden.
      if (!panel.hidden && !host.hasChildNodes()) {
        script.remove();
        throw new Error('Пример не запустился');
      }
      if (key === 'car') preview.hidden = true;
      scene.dataset.state = 'ready';
      status.remove();
      if (launching && !panel.hidden && document.activeElement === document.body) {
        host.querySelector('.bp-car-action')?.focus({ preventScroll: true });
      }
    } catch {
      if (key === 'car') preview.hidden = true;
      scene.dataset.state = 'failed';
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.textContent = 'Загрузить ещё раз';
      retry.addEventListener('click', () => {
        tabs[index].focus({ preventScroll: true });
        delete scene.dataset.state;
        mount(panel);
      });
      status.replaceChildren('Не удалось открыть пример.', retry);
      if (launching && !panel.hidden && document.activeElement === document.body) retry.focus({ preventScroll: true });
    } finally {
      host.removeAttribute('aria-busy');
      if (key === 'car') preview.disabled = false;
    }
  }

  function report(key) {
    document.dispatchEvent(new CustomEvent('bp:goal', {
      detail: { name: 'feature_select', feature: key, placement: 'features' }
    }));
  }
  function select(next, activation) {
    const changed = index !== next;
    index = next;
    tabs.forEach((tab, i) => {
      tab.setAttribute('aria-selected', String(i === index));
      tab.tabIndex = i === index ? 0 : -1;
      panels[i].hidden = i !== index;
    });
    counter.textContent = two(index + 1) + ' / ' + two(tabs.length);
    const key = tabs[index].dataset.labTab;
    const launchCar = key === 'car' && activation && !preview.hidden && !preview.disabled;
    if (key !== 'car' || launchCar) mount(panels[index]);
    if (changed || launchCar) report(key);
    // Keyboard activation leaves the focused tab in view.
    if (activation?.detail && section.getBoundingClientRect().top < -36) {
      section.scrollIntoView({ block: 'start', behavior: simple() ? 'instant' : 'smooth' });
    }
  }
  function step(delta) { return (index + delta + tabs.length) % tabs.length; }
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', event => select(i, event));
    tab.addEventListener('keydown', event => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
      const keys = { ArrowLeft: step(-1), ArrowRight: step(1), Home: 0, End: tabs.length - 1 };
      if (!Object.hasOwn(keys, event.key)) return;
      event.preventDefault();
      select(keys[event.key]);
      tabs[index].focus({ preventScroll: true });
    });
  });
  section.querySelectorAll('[data-lab-step]').forEach(button => {
    button.addEventListener('click', () => {
      select(step(Number(button.dataset.labStep)));
      announcement.textContent = 'Пример ' + (index + 1) + ' из ' + tabs.length + '. ' + tabs[index].textContent;
    });
  });
  preview.addEventListener('click', () => {
    mount(panels[0]);
    report('car');
  });
  section.setAttribute('data-enhanced', '');
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting && entry.intersectionRatio >= .35)) return;
      observer.disconnect();
      illustrate();
    }, { threshold: .35 });
    observer.observe(preview);
  }
})();
