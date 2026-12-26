(() => {
  'use strict';
  const viewer = document.querySelector('[data-film-viewer]');
  if (!viewer) return;

  const process = document.getElementById('film-process');
  const toggle = document.querySelector('.film-process-toggle');
  if (toggle && process) {
    toggle.addEventListener('click', () => {
      process.hidden = !process.hidden;
      toggle.setAttribute('aria-expanded', String(!process.hidden));
      if (window.ScrollTrigger) window.ScrollTrigger.refresh();
    });
  }

  const catalog = document.querySelector('[data-archive-register]');
  const picks = Array.from(document.querySelectorAll('[data-film-pick]'), image =>
    document.getElementById(image.dataset.filmPick)
  ).filter(card => card && card.dataset.filmSrc);
  const feature = document.querySelector('[data-film-reel]');
  const video = viewer.querySelector('video');
  const title = viewer.querySelector('#film-now');
  const position = viewer.querySelector('[data-film-position]');
  const order = viewer.querySelector('[data-film-order]');
  const project = viewer.querySelector('[data-film-case]');
  const error = viewer.querySelector('.film-viewer__error');
  const file = viewer.querySelector('[data-film-file]');
  const steps = viewer.querySelectorAll('[data-film-step]');
  let playlist = [];
  let index = 0;

  function showFilm(next) {
    index = (next + playlist.length) % playlist.length;
    const card = playlist[index];
    viewer.dataset.shape = card.dataset.filmShape || '';
    title.textContent = card.querySelector('h2').textContent;
    position.textContent = (index + 1) + ' / ' + playlist.length;
    order.href = card.dataset.filmBrief;
    project.href = card.href;
    file.href = card.dataset.filmSrc;
    error.hidden = true;
    const poster = card.querySelector('img');
    if (poster) video.poster = poster.src;
    else video.removeAttribute('poster');
    video.setAttribute('aria-label', title.textContent);
    video.src = card.dataset.filmSrc;
    // Some mobile browsers require another tap between clips. Native controls stay available.
    video.play().catch(() => {
      if (video.error && viewer.open) error.hidden = false;
    });
  }

  function openFilms(cards, first) {
    playlist = cards;
    steps.forEach(button => { button.disabled = cards.length < 2; });
    viewer.showModal();
    showFilm(first);
  }

  if (feature) feature.addEventListener('click', () => {
    if (!picks.length) return;
    if (typeof viewer.showModal !== 'function') location.assign(picks[0].href);
    else openFilms(picks, 0);
  });

  catalog.addEventListener('click', event => {
    if (!catalog.classList.contains('archive-films') || event.defaultPrevented ||
        event.button || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
        typeof viewer.showModal !== 'function') return;
    const card = event.target.closest('[data-film-src]');
    if (!card) return;
    // Dense grid placement can fill gaps with later cards. Follow the visible reading order.
    const available = Array.from(catalog.querySelectorAll('[data-film-src]:not([hidden])'))
      .sort((a, b) => a.offsetTop - b.offsetTop || a.offsetLeft - b.offsetLeft);
    event.preventDefault();
    openFilms(available, available.indexOf(card));
  });

  steps.forEach(button => button.addEventListener('click', () => showFilm(index + Number(button.dataset.filmStep))));
  viewer.addEventListener('keydown', event => {
    if (event.target === video || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    if (playlist.length > 1) showFilm(index + (event.key === 'ArrowLeft' ? -1 : 1));
  });
  video.addEventListener('error', () => { if (viewer.open && video.error) error.hidden = false; });
  video.addEventListener('ended', () => {
    if (viewer.open && playlist === picks && index + 1 < playlist.length) showFilm(index + 1);
  });

  function close() {
    if (viewer.open) viewer.close();
  }
  viewer.addEventListener('click', event => { if (event.target === viewer) close(); });
  viewer.addEventListener('close', () => {
    if (viewer.open) return;
    video.pause();
    video.removeAttribute('src');
    video.load();
  });
  window.addEventListener('pagehide', close);
  window.addEventListener('popstate', close);
})();
