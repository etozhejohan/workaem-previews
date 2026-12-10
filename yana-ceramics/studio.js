(() => {
  const links = Array.from(document.querySelectorAll('[data-photo]'));
  const viewer = document.getElementById('viewer');
  if (typeof viewer.showModal !== 'function') return;

  const image = document.getElementById('viewer-photo');
  const title = document.getElementById('viewer-title');
  const count = document.getElementById('viewer-count');
  const source = document.getElementById('viewer-source');
  let current = 0;

  function showPhoto(index) {
    current = (index + links.length) % links.length;
    const link = links[current];
    image.src = link.href;
    image.alt = link.querySelector('img').alt;
    title.textContent = link.dataset.title;
    count.textContent = (current + 1) + ' из ' + links.length;
    source.href = link.dataset.source;
  }

  links.forEach((link, index) => {
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      showPhoto(index);
      viewer.showModal();
    });
  });

  viewer.querySelectorAll('[data-step]').forEach(button => {
    button.addEventListener('click', () => showPhoto(current + Number(button.dataset.step)));
  });
  viewer.querySelector('.viewer-close').addEventListener('click', () => viewer.close());
  viewer.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      showPhoto(current + (event.key === 'ArrowLeft' ? -1 : 1));
    }
  });
  viewer.addEventListener('click', event => {
    if (event.target !== viewer) return;
    const box = viewer.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) viewer.close();
  });
})();
