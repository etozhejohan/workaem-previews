(() => {
  const cards = [...document.querySelectorAll('.piece')];
  const filterGroup = document.querySelector('.filters');
  const filterButtons = [...filterGroup.querySelectorAll('button')];
  const result = document.getElementById('results');
  const dialog = document.querySelector('.viewer');
  const image = document.getElementById('viewer-image');
  const title = document.getElementById('viewer-title');
  const count = document.getElementById('viewer-count');
  const source = document.getElementById('viewer-source');
  const closeButton = dialog.querySelector('.dismiss');
  let visibleCards = cards;
  let position = 0;
  let opener = null;

  function filter(button) {
    const kind = button.dataset.filter;
    for (const card of cards) {
      card.hidden = kind !== 'all' && card.dataset.kind !== kind;
    }
    for (const item of filterButtons) {
      item.setAttribute('aria-pressed', String(item === button));
    }
    visibleCards = cards.filter(card => !card.hidden);
    result.textContent = 'Показано работ: ' + visibleCards.length;
  }

  function display(index) {
    position = (index + visibleCards.length) % visibleCards.length;
    const card = visibleCards[position];
    const link = card.querySelector('.piece-link');
    image.alt = card.querySelector('img').alt;
    image.src = link.href;
    title.textContent = card.querySelector('h3').textContent;
    count.textContent = (position + 1) + ' / ' + visibleCards.length;
    source.href = link.dataset.source;
  }

  filterGroup.hidden = false;
  filterButtons.forEach(button => button.addEventListener('click', () => filter(button)));
  if (typeof dialog.showModal !== 'function') return;

  for (const card of cards) {
    const link = card.querySelector('.piece-link');
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
      event.preventDefault();
      opener = link;
      display(visibleCards.indexOf(card));
      dialog.showModal();
      closeButton.focus({preventScroll: true});
    });
  }

  closeButton.addEventListener('click', () => dialog.close());
  dialog.querySelector('.prev').addEventListener('click', () => display(position - 1));
  dialog.querySelector('.next').addEventListener('click', () => display(position + 1));
  dialog.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      display(position + (event.key === 'ArrowRight' ? 1 : -1));
    }
  });
  dialog.addEventListener('close', () => {
    if (opener) opener.focus({preventScroll: true});
  });
})();
