const examples = {
  olscraft: 'Фланец с шестью отверстиями',
  'studio-additive': 'Партия втулок на столе принтера',
  setiboy: 'Адаптер противотуманной фары',
  bondars: 'Медвежонок в шарфе',
};

/** Mount a separate study beside the workshop photograph. Geometry is loaded on demand. */
export function mountStudy(figure, slug) {
  const title = examples[slug];
  if (!figure || !title) return () => {};
  const photo = figure.querySelector('#hero-photo');
  const panel = figure.querySelector('#hero-three');
  const original = figure.querySelector('#photo-mode');
  const preview = figure.querySelector('#three-mode');
  const contour = figure.querySelector('#model-mode');
  const label = figure.querySelector('#view-label');
  const caption = figure.querySelector('#specimen-name');
  const overline = figure.querySelector('#hero-over');
  const link = figure.querySelector('#case-link');
  const savedCaption = caption.textContent;
  const savedOverline = overline.textContent;
  const savedLabel = label.cloneNode(true);
  const hasLink = !link.hidden;
  const events = new AbortController();
  const { signal } = events;
  let loading = false;
  let viewer;
  if (contour) contour.hidden = true;
  original.parentElement.hidden = false;
  original.disabled = preview.disabled = false;
  preview.textContent = '3D-пример';
  panel.dataset.study = slug;

  function status(text) {
    const note = document.createElement('p');
    note.className = 'case-loading';
    note.setAttribute('role', 'status');
    note.textContent = text;
    panel.replaceChildren(note);
  }

  async function load() {
    if (loading || viewer) return;
    loading = true;
    status('Готовим модель…');
    panel.setAttribute('aria-busy', 'true');
    try {
      const [{ mountVenza3D }, { buildStudy }] = await Promise.all([
        import('./study-renderer.mjs'), import('./geometry.mjs'),
      ]);
      if (signal.aborted || panel.hidden) return;
      viewer = mountVenza3D(panel, buildStudy(slug));
      panel.querySelector('.v3d-title').textContent = 'Пример 3D-модели';
      panel.querySelector('.v3d-surface').setAttribute('aria-label',
        title + '. Вращайте перетаскиванием или стрелками. Home возвращает исходный ракурс.');
      panel.querySelector('.v3d-help').textContent = 'Потяните, чтобы повернуть';
      panel.querySelector('[data-view="front"]').textContent = 'Спереди';
      panel.querySelector('[data-view="back"]').textContent = 'Сзади';
    } catch {
      viewer?.destroy();
      viewer = undefined;
      if (!signal.aborted) status('Модель не открылась. Нажмите «3D-пример» ещё раз.');
    } finally {
      loading = false;
      panel.removeAttribute('aria-busy');
    }
  }

  function select(showStudy) {
    figure.dataset.view = showStudy ? '3d' : 'photo';
    original.setAttribute('aria-pressed', String(!showStudy));
    preview.setAttribute('aria-pressed', String(showStudy));
    photo.hidden = showStudy;
    panel.hidden = !showStudy;
    caption.textContent = showStudy ? title : savedCaption;
    overline.textContent = showStudy ? 'Интерактивный пример' : savedOverline;
    link.hidden = showStudy || !hasLink;
    if (showStudy) label.textContent = '3D-просмотр';
    else label.replaceChildren(...savedLabel.cloneNode(true).childNodes);
    viewer?.setActive(showStudy);
    if (showStudy) void load();
  }

  function dispose() {
    events.abort();
    viewer?.destroy();
  }
  original.addEventListener('click', () => select(false), { signal });
  preview.addEventListener('click', () => select(true), { signal });
  window.addEventListener('pagehide', event => {
    if (event.persisted) viewer?.setActive(false);
    else dispose();
  }, { signal });
  window.addEventListener('pageshow', () => viewer?.setActive(!panel.hidden), { signal });
  select(new URLSearchParams(location.search).get('view') === '3d');
  return dispose;
}
