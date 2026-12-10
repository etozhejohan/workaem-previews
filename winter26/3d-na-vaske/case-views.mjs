export function mountCaseViews(figure) {
  const views = ['photo','contour','3d'];
  const buttons = ['photo-mode','model-mode','three-mode'].map(id => figure.querySelector('#' + id));
  const panels = ['hero-photo','hero-object','hero-three'].map(id => figure.querySelector('#' + id));
  const listeners = new AbortController();
  const {signal} = listeners;
  const pending = new Set();
  let selected = 'photo';
  let disposeContour, viewer;

  function notice(panel,text) {
    const message = document.createElement('p');
    message.className = 'case-loading';
    message.setAttribute('role','status');
    message.textContent = text;
    panel.replaceChildren(message);
  }
  async function load(view, panel) {
    if (pending.has(view) || (view === 'contour' ? disposeContour : viewer)) return;
    pending.add(view);
    notice(panel, view === 'contour' ? 'Загружаем контур…' : 'Загружаем 3D-модель…');
    panel.setAttribute('aria-busy','true');
    try {
      if (view === 'contour') {
        const {mountVenzaStudy} = await import('./venza-study.mjs?v=81b8dfa321cd2d8c');
        if (!signal.aborted && selected === view) disposeContour = mountVenzaStudy(panel);
      } else {
        const [{mountVenza3D},{buildVenzaMesh}] = await Promise.all([import('./venza-3d.mjs?v=81b8dfa321cd2d8c'),import('./venza-mesh.mjs?v=81b8dfa321cd2d8c')]);
        if (!signal.aborted && selected === view) {
          panel.replaceChildren();
          viewer = mountVenza3D(panel,buildVenzaMesh());
          viewer.setActive(true);
        }
      }
    } catch {
      if (!signal.aborted) notice(panel, 'Не удалось открыть этот вид. Нажмите его кнопку ещё раз.');
    } finally {
      pending.delete(view);
      panel.removeAttribute('aria-busy');
    }
  }
  function select(index) {
    selected = views[index];
    figure.dataset.view = selected;
    views.forEach((value,i) => {
      panels[i].hidden = i !== index;
      buttons[i].setAttribute('aria-pressed',String(i === index));
    });
    viewer?.setActive(selected === '3d');
    if (index) void load(selected,panels[index]);
  }
  buttons.forEach((button,index) => {
    button.disabled = false;
    button.addEventListener('click',() => select(index),{signal});
  });
  const requested = new URLSearchParams(location.search).get('view');
  select(Math.max(0,views.indexOf(requested)));
  function release() {
    listeners.abort();
    viewer?.destroy();
    disposeContour?.();
  }
  window.addEventListener('pagehide',event => {
    if (event.persisted) viewer?.setActive(false);
    else release();
  },{signal});
  window.addEventListener('pageshow',() => viewer?.setActive(selected === '3d'),{signal});
  return release;
}
