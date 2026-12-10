(() => {
  const gallery = document.querySelector('.gallery');
  const cards = [...gallery.querySelectorAll('figure')];
  const filters = document.querySelector('.filters');
  const dialog = document.querySelector('#viewer');
  const photo = document.querySelector('#viewer-image');
  const caption = document.querySelector('#viewer-caption');
  const closeButton = dialog.querySelector('.viewer-close');
  let visibleCards = cards;
  let viewerCards = [];
  let current = 0;
  let opener = null;

  filters.hidden = false;
  filters.addEventListener('click', event => {
    const selected = event.target.closest('[data-filter]');
    if (!selected || selected.getAttribute('aria-pressed') === 'true') return;
    filters.querySelectorAll('button').forEach(button => {
      button.setAttribute('aria-pressed', String(button === selected));
    });
    const group = selected.dataset.filter;
    cards.forEach(card => { card.hidden = group !== 'all' && card.dataset.group !== group; });
    visibleCards = cards.filter(card => !card.hidden);
    gallery.classList.remove('refreshed');
    requestAnimationFrame(() => gallery.classList.add('refreshed'));
  });

  function showPhoto(index) {
    current = (index + viewerCards.length) % viewerCards.length;
    const card = viewerCards[current];
    const thumbnail = card.querySelector('img');
    photo.src = card.querySelector('a').href;
    photo.alt = thumbnail.alt;
    caption.textContent = card.querySelector('figcaption strong').textContent;
  }

  if (typeof dialog.showModal !== 'function') return;
  document.querySelectorAll('.photo-open').forEach(link => {
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
      event.preventDefault();
      opener = link;
      viewerCards = gallery.contains(link) ? visibleCards : cards;
      const position = viewerCards.findIndex(card => card.querySelector('a').dataset.image === link.dataset.image);
      showPhoto(position);
      dialog.showModal();
      closeButton.focus();
    });
  });
  closeButton.addEventListener('click', () => dialog.close());
  document.querySelector('#previous').addEventListener('click', () => showPhoto(current - 1));
  document.querySelector('#next').addEventListener('click', () => showPhoto(current + 1));
  dialog.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      showPhoto(current + (event.key === 'ArrowRight' ? 1 : -1));
    }
  });
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => {
    if (opener?.isConnected) opener.focus({preventScroll:true});
  });
})();
