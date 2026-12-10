(() => {
  const viewer = document.querySelector('#viewer');
  if (typeof viewer?.showModal !== 'function') return;

  const images = Array.from(document.querySelectorAll('.gallery a[data-image]'));
  const photo = document.querySelector('#view-photo');
  const title = document.querySelector('#view-title');
  const source = document.querySelector('#view-source');
  const counter = document.querySelector('#view-counter');
  const close = document.querySelector('#view-close');
  let selected = 0;
  let opener;

  function display(index) {
    selected = (index + images.length) % images.length;
    const link = images[selected];
    photo.src = link.href;
    photo.alt = link.querySelector('img').alt;
    title.textContent = link.closest('figure').querySelector('figcaption').textContent;
    source.href = link.dataset.source;
    counter.textContent = (selected + 1) + ' / ' + images.length;
  }

  images.forEach((link, index) => {
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      opener = link;
      display(index);
      viewer.showModal();
      close.focus();
    });
  });
  close.addEventListener('click', () => viewer.close());
  document.querySelector('#view-prev').addEventListener('click', () => display(selected - 1));
  document.querySelector('#view-next').addEventListener('click', () => display(selected + 1));
  viewer.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      display(selected + (event.key === 'ArrowLeft' ? -1 : 1));
    }
  });
  viewer.addEventListener('click', event => {
    if (event.target === viewer) viewer.close();
  });
  viewer.addEventListener('close', () => opener?.focus({ preventScroll: true }));
})();
