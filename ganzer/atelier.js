(() => {
  const viewer = document.querySelector('#viewer');
  const image = document.querySelector('#viewer-image');
  const caption = document.querySelector('#viewer-caption');
  const works = [...document.querySelectorAll('.work-link')];

  if (!viewer || typeof viewer.showModal !== 'function' || !works.length) return;

  let selected = 0;
  const display = (index) => {
    selected = (index + works.length) % works.length;
    const work = works[selected];
    image.src = work.href;
    image.alt = work.querySelector('img').alt;
    caption.textContent = work.closest('figure').querySelector('.work-title').textContent;
  };
  works.forEach((work, index) => {
    work.addEventListener('click', (event) => {
      if (event.ctrlKey || event.shiftKey || event.metaKey || event.altKey) return;
      event.preventDefault();
      display(index);
      viewer.showModal();
    });
  });
  viewer.querySelector('[data-close]').addEventListener('click', () => viewer.close());
  viewer.querySelectorAll('[data-step]').forEach((button) => {
    button.addEventListener('click', () => display(selected + Number(button.dataset.step)));
  });
  viewer.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      display(selected + (event.key === 'ArrowLeft' ? -1 : 1));
    }
  });
  viewer.addEventListener('click', (event) => {
    if (event.target !== viewer) return;
    const bounds = viewer.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientY < bounds.top ||
        event.clientX > bounds.right || event.clientY > bounds.bottom) viewer.close();
  });
})();
