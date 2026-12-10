(() => {
  const zones = document.querySelector('.zones');
  const zoneButtons = [...zones.querySelectorAll('button')];
  const services = [...document.querySelectorAll('[data-service]')];
  const status = document.getElementById('zone-status');

  for (const button of zoneButtons) {
    button.addEventListener('click', () => {
      for (const item of zoneButtons) {
        item.setAttribute('aria-pressed', String(item === button));
      }
      const zone = button.dataset.zone;
      for (const service of services) {
        service.hidden = zone !== 'all' && service.dataset.service !== zone;
      }
      status.textContent = 'Количество услуг: ' + services.filter(service => !service.hidden).length;
    });
  }
  zones.hidden = false;

  const samples = [...document.querySelectorAll('.sample')];
  const viewer = document.querySelector('.lightbox');
  if (typeof viewer.showModal !== 'function') return;

  const close = viewer.querySelector('.close-gallery');
  const image = document.getElementById('light-photo');
  const title = document.getElementById('light-title');
  const description = document.getElementById('light-description');
  const source = document.getElementById('light-source');
  const position = document.getElementById('light-index');
  let current = 0;
  let opener = null;

  function show(index) {
    current = (index + samples.length) % samples.length;
    const sample = samples[current];
    const link = sample.querySelector('.sample-link');
    image.alt = sample.querySelector('img').alt;
    image.src = link.href;
    title.textContent = sample.querySelector('h3').textContent;
    description.textContent = sample.querySelector('p').textContent;
    source.href = link.dataset.source;
    position.textContent = (current + 1) + ' / ' + samples.length;
  }

  samples.forEach((sample, index) => {
    const link = sample.querySelector('.sample-link');
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || event.button !== 0) return;
      event.preventDefault();
      opener = link;
      show(index);
      viewer.showModal();
      close.focus({preventScroll: true});
    });
  });
  close.addEventListener('click', () => viewer.close());
  viewer.querySelector('.prev').addEventListener('click', () => show(current - 1));
  viewer.querySelector('.next').addEventListener('click', () => show(current + 1));
  viewer.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      show(current + (event.key === 'ArrowRight' ? 1 : -1));
    }
  });
  viewer.addEventListener('close', () => {
    if (opener) opener.focus({preventScroll: true});
  });
})();
