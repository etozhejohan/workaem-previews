(() => {
  'use strict';

  const toggleSelector = 'button[data-season-toggle]';
  const ownScript = document.currentScript || Array.from(document.scripts).find(script =>
    script.src && new URL(script.src).pathname.endsWith('/shared/season.js'));
  const scriptURL = ownScript?.src ? new URL(ownScript.src) : null;
  const rootPath = scriptURL ? new URL('../', scriptURL).pathname : '/';
  const path = location.pathname.startsWith(rootPath) ? location.pathname.slice(rootPath.length) : location.pathname;
  const site = path.split('/').filter(Boolean)[0] || '';
  const storageKey = 'workaem:season:' + rootPath + site;
  let scene;

  function makeSwag() {
    const swag = document.createElement('span');
    swag.className = 'workaem-winter-swag';
    const heights = [44, 75, 92, 100, 92, 75, 44];
    heights.forEach((height, index) => {
      const bulb = document.createElement('i');
      bulb.className = 'workaem-winter-bulb';
      bulb.style.setProperty('--winter-x', (4 + index * 15.33) + '%');
      bulb.style.setProperty('--winter-y', height + '%');
      swag.append(bulb);
    });
    return swag;
  }

  function makeScene() {
    const layer = document.createElement('div');
    layer.className = 'workaem-winter-scene';
    layer.setAttribute('aria-hidden', 'true');
    layer.inert = true;
    layer.append(makeSwag(), makeSwag());
    document.body.append(layer);
    return layer;
  }

  function show(enabled) {
    if (enabled) {
      document.documentElement.dataset.season = 'winter';
      if (!scene?.isConnected) scene = makeScene();
      scene.toggleAttribute('data-paused', document.hidden);
    } else {
      if (document.documentElement.dataset.season === 'winter') delete document.documentElement.dataset.season;
      scene?.remove();
      scene = null;
    }
    document.querySelectorAll(toggleSelector).forEach(button => {
      if (!button.hasAttribute('type')) button.type = 'button';
      if (!button.textContent.trim() && !button.hasAttribute('aria-label') && !button.hasAttribute('aria-labelledby')) {
        button.setAttribute('aria-label', 'Новогодний режим');
      }
      button.setAttribute('aria-pressed', String(enabled));
    });
  }

  function start() {
    if (scriptURL) {
      const css = new URL('season.css', scriptURL);
      const linked = Array.from(document.querySelectorAll('link[rel~="stylesheet"][href]')).some(link => {
        const href = new URL(link.href);
        return href.origin === css.origin && href.pathname === css.pathname;
      });
      if (!linked) {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = css.href;
        document.head.append(link);
      }
    }
    let winter = false;
    try { winter = localStorage.getItem(storageKey) === 'winter'; } catch { /* Local storage can be disabled. */ }
    show(winter);
    document.addEventListener('click', event => {
      const button = event.target instanceof Element && event.target.closest(toggleSelector);
      if (!button || button.disabled) return;
      const enabled = document.documentElement.dataset.season !== 'winter';
      show(enabled);
      try {
        if (enabled) localStorage.setItem(storageKey, 'winter');
        else localStorage.removeItem(storageKey);
      } catch { /* The switch still works for this page. */ }
    });
    document.addEventListener('visibilitychange', () => scene?.toggleAttribute('data-paused', document.hidden));
    window.addEventListener('storage', event => {
      if (event.key === storageKey || event.key === null) show(event.key === storageKey && event.newValue === 'winter');
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, {once:true});
  else start();
})();
