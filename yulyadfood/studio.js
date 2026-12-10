'use strict';

for (const link of document.querySelectorAll('[data-draft]')) {
  const destination = new URL(link.href);
  destination.searchParams.set('text', 'Юлия, здравствуйте! Хочу узнать о ' + link.dataset.draft + '.');
  link.href = destination.href;
}

const photos = Array.from(document.querySelectorAll('.photo'));
const viewer = document.getElementById('viewer');
const largePhoto = viewer.querySelector('img');
const position = viewer.querySelector('[aria-live]');
let current = 0;
let opener;

function showPhoto(index) {
  current = (index + photos.length) % photos.length;
  const link = photos[current];
  largePhoto.src = link.href;
  largePhoto.alt = link.querySelector('img').alt;
  const caption = link.closest('figure').querySelector('figcaption').textContent;
  position.textContent = (current + 1) + ' из ' + photos.length + ' · ' + caption;
}

for (const [index, link] of photos.entries()) {
  link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || !viewer.showModal) return;
    event.preventDefault();
    opener = link;
    showPhoto(index);
    viewer.showModal();
  });
}
viewer.querySelector('[data-prev]').addEventListener('click', () => showPhoto(current - 1));
viewer.querySelector('[data-next]').addEventListener('click', () => showPhoto(current + 1));
viewer.querySelector('[data-close]').addEventListener('click', () => viewer.close());
viewer.addEventListener('click', event => {
  const bounds = viewer.getBoundingClientRect();
  if (event.target === viewer && (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom)) viewer.close();
});
viewer.addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    showPhoto(current + (event.key === 'ArrowLeft' ? -1 : 1));
  }
});
viewer.addEventListener('close', () => opener?.focus({preventScroll:true}));
