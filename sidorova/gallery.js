(() => {
  const tiles = Array.from(document.querySelectorAll('.project-strip .tile'));
  if (!tiles.length) return;

  const stage = document.querySelector('#stage-image');
  const enlarge = document.querySelector('#enlarge');
  const lightbox = document.querySelector('#lightbox');
  const lightImage = document.querySelector('#light-image');
  const lightCaption = document.querySelector('#light-caption');
  const information = document.querySelector('#legend-content');
  const counter = document.querySelector('#counter');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let selected = 0;

  function show(index) {
    selected = (index + tiles.length) % tiles.length;
    const tile = tiles[selected];
    tiles.forEach((item) => {
      if (item === tile) item.setAttribute('aria-current', 'true');
      else item.removeAttribute('aria-current');
    });
    const data = tile.dataset;
    stage.classList.toggle('is-portrait', tile.dataset.shape === 'portrait');
    stage.src = tile.href;
    stage.alt = data.desc;
    enlarge.href = tile.href;
    document.querySelector('#project-meta').textContent = data.meta;
    document.querySelector('#project-name').textContent = data.title;
    document.querySelector('#project-desc').textContent = data.desc;
    document.querySelector('#source').href = data.source;
    counter.textContent = [selected + 1, tiles.length].map(value => String(value).padStart(2, '0')).join(' / ');
    if (lightbox.open) {
      lightImage.src = tile.href;
      lightImage.alt = data.desc;
      lightCaption.textContent = data.title + ' · ' + data.meta;
    }
    if (!reducedMotion.matches && typeof stage.animate === 'function') {
      stage.getAnimations().forEach(animation => animation.cancel());
      information.getAnimations().forEach(animation => animation.cancel());
      stage.animate([
        { clipPath: 'inset(0 0 0 10%)', opacity: .7 },
        { clipPath: 'inset(0)', opacity: 1 }
      ], { duration: 370, easing: 'cubic-bezier(.15,.83,.3,1)' });
      information.animate([{ transform: 'translateX(7px)' }, { transform: 'none' }], { duration: 300 });
    }
  }

  document.querySelector('.navigation').hidden = false;
  document.querySelectorAll('[data-direction]').forEach(button => {
    button.addEventListener('click', () => show(selected + Number(button.dataset.direction)));
  });
  tiles.forEach((tile, index) => {
    tile.addEventListener('click', event => {
      if (event.ctrlKey || event.shiftKey || event.metaKey || event.altKey) return;
      event.preventDefault();
      show(index);
    });
    tile.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      if (event.key === 'Home') show(0);
      else if (event.key === 'End') show(tiles.length - 1);
      else show(index + (event.key === 'ArrowLeft' ? -1 : 1));
      tiles[selected].focus({ preventScroll: true });
    });
  });
  if (typeof lightbox.showModal !== 'function') return;
  enlarge.addEventListener('click', event => {
    if (event.ctrlKey || event.shiftKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    lightImage.src = tiles[selected].href;
    lightImage.alt = tiles[selected].dataset.desc;
    lightCaption.textContent = tiles[selected].dataset.title + ' · ' + tiles[selected].dataset.meta;
    lightbox.showModal();
  });
  document.querySelector('#close-light').addEventListener('click', () => lightbox.close());
  lightbox.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    show(selected + (event.key === 'ArrowLeft' ? -1 : 1));
  });
  lightbox.addEventListener('click', event => {
    if (event.target !== lightbox) return;
    const box = lightbox.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) lightbox.close();
  });
})();
