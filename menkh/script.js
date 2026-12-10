(() => {
  'use strict';

  const choices = Array.from(document.querySelectorAll('.look'));
  const works = choices.map(button => ({
    title: button.querySelector('.look-name').textContent,
    image: 'assets/' + button.dataset.file + '.webp',
    alt: button.dataset.alt,
    description: button.dataset.description,
    source: 'https://t.me/menkh_nails/' + button.dataset.post
  }));
  const stage = document.querySelector('#stage-open');
  const stageImage = document.querySelector('#stage-photo');
  const description = document.querySelector('#look-description');
  const source = document.querySelector('#look-source');
  const viewer = document.querySelector('#viewer');
  const viewerImage = document.querySelector('#viewer-image');
  const viewerTitle = document.querySelector('#viewer-title');
  const viewerSource = document.querySelector('#viewer-source');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let selected = 0;
  let enlarged = 0;
  let touchStart;

  function displayImage(image, work) {
    image.src = work.image;
    image.alt = work.alt;
    if (!reduceMotion.matches) {
      image.getAnimations().forEach(animation => animation.cancel());
      image.animate(
        [{opacity: .58, transform: 'scale(1.025)'}, {opacity: 1, transform: 'scale(1)'}],
        {duration: 380, easing: 'cubic-bezier(.16,.62,.22,1)'}
      );
    }
  }

  function select(index) {
    if (selected === index) return;
    const work = works[index];
    selected = index;
    displayImage(stageImage, work);
    stage.setAttribute('aria-label', 'Увеличить фотографию «' + work.title + '»');
    choices.forEach((choice, position) => choice.setAttribute('aria-pressed', String(index === position)));
    description.textContent = work.description;
    source.href = work.source;
  }

  function showWork(index) {
    enlarged = (index + works.length) % works.length;
    const work = works[enlarged];
    displayImage(viewerImage, work);
    viewerTitle.textContent = work.title;
    viewerSource.href = work.source;
  }

  function openViewer(index) {
    showWork(index);
    viewer.showModal();
  }

  choices.forEach((choice, index) => {
    choice.addEventListener('click', () => select(index));
    choice.addEventListener('keydown', event => {
      const step = {ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1}[event.key];
      if (!step) return;
      event.preventDefault();
      const next = (index + step + works.length) % works.length;
      choices[next].focus();
      select(next);
    });
  });
  stage.addEventListener('click', () => openViewer(selected));
  document.querySelector('#look-enlarge').addEventListener('click', () => openViewer(selected));
  document.querySelectorAll('[data-open-work]').forEach(button => {
    button.addEventListener('click', () => openViewer(Number(button.dataset.openWork)));
  });
  document.querySelector('.close-viewer').addEventListener('click', () => viewer.close());
  document.querySelector('#previous').addEventListener('click', () => showWork(enlarged - 1));
  document.querySelector('#next').addEventListener('click', () => showWork(enlarged + 1));
  viewer.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      showWork(enlarged + (event.key === 'ArrowRight' ? 1 : -1));
    }
  });
  viewer.addEventListener('click', event => {
    if (event.target !== viewer) return;
    const bounds = viewer.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) viewer.close();
  });
  viewerImage.addEventListener('touchstart', event => {
    touchStart = event.touches.length === 1 ? event.touches[0] : null;
  }, {passive: true});
  viewerImage.addEventListener('touchend', event => {
    if (!touchStart || event.touches.length) return;
    const dx = event.changedTouches[0].clientX - touchStart.clientX;
    const dy = event.changedTouches[0].clientY - touchStart.clientY;
    if (Math.abs(dx) > 55 && Math.abs(dx) > 1.5 * Math.abs(dy)) showWork(enlarged + (dx < 0 ? 1 : -1));
    touchStart = null;
  }, {passive: true});
})();
