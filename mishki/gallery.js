(() => {
  const filters = document.querySelector('.filters');
  const tiles = Array.from(document.querySelectorAll('.tile'));
  const viewer = document.getElementById('viewer');
  const fullImage = document.getElementById('viewer-img');
  const title = document.getElementById('viewer-title');
  const source = document.getElementById('viewer-source');
  const status = document.getElementById('viewer-position');
  const close = viewer.querySelector('.close-x');
  let visible = tiles;
  let index = 0;
  let trigger;

  function showPhoto(next) {
    index = (next + visible.length) % visible.length;
    const tile = visible[index];
    const thumb = tile.querySelector('img');
    fullImage.src = thumb.currentSrc || thumb.src;
    fullImage.alt = thumb.alt;
    title.textContent = tile.querySelector('h3').textContent;
    source.href = tile.querySelector('a').href;
    status.textContent = title.textContent + ', фотография ' + (index + 1) + ' из ' + visible.length;
    viewer.querySelector('.pager').hidden = visible.length < 2;
  }

  filters.hidden = false;
  filters.addEventListener('click', event => {
    const selected = event.target.closest('button[data-filter]');
    if (!selected) return;
    for (const button of filters.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(button === selected));
    }
    for (const tile of tiles) {
      const show = selected.dataset.filter === 'all' || tile.dataset.kind === selected.dataset.filter;
      tile.classList.toggle('just-shown', show && tile.hidden);
      tile.hidden = !show;
    }
    visible = tiles.filter(tile => !tile.hidden);
  });
  if (typeof viewer.showModal !== 'function') return;

  for (const tile of tiles) {
    const link = tile.querySelector('a');
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      trigger = link;
      showPhoto(visible.indexOf(tile));
      viewer.showModal();
      close.focus();
    });
  }
  close.addEventListener('click', () => viewer.close());
  viewer.addEventListener('close', () => trigger?.focus({preventScroll: true}));
  viewer.addEventListener('click', event => {
    if (event.target === viewer) viewer.close();
    const change = event.target.closest('[data-shift]');
    if (change) showPhoto(index + Number(change.dataset.shift));
  });
  viewer.addEventListener('keydown', event => {
    const step = {ArrowLeft: -1, ArrowRight: 1}[event.key];
    if (step) {
      event.preventDefault();
      showPhoto(index + step);
    }
  });
})();
