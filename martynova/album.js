(() => {
  const cards = Array.from(document.querySelectorAll('.gallery figure'));
  const photos = cards.map(card => ({
    file: card.querySelector('.plate').getAttribute('href'),
    alt: card.querySelector('img').alt,
    title: card.querySelector('h3').textContent,
    kind: card.querySelector('figcaption span').textContent
  }));
  const posts = [455, 402, 312, 312, 312, 440];
  const covers = [0, 5];
  const slideButtons = document.querySelectorAll('[data-slide]');
  const scenes = document.querySelectorAll('.scene');
  const coverLink = document.querySelector('#open-cover');
  const heroTitle = document.querySelector('#hero-title');
  const filters = document.querySelectorAll('[data-filter]');
  const viewer = document.querySelector('#viewer');
  const large = document.querySelector('#large-image');
  let visibleIndexes = cards.map((_, index) => index);
  let currentGroup = [];
  let currentIndex = 0;
  let opener;

  document.querySelector('.slide-controls').hidden = false;
  slideButtons.forEach((button, slide) => button.addEventListener('click', () => {
    const index = covers[slide];
    scenes.forEach((scene, i) => scene.classList.toggle('active', i === slide));
    slideButtons.forEach((control, i) => control.setAttribute('aria-pressed', String(i === slide)));
    heroTitle.textContent = photos[index].title;
    coverLink.dataset.index = String(index);
    coverLink.href = photos[index].file;
  }));

  document.querySelector('.filters').hidden = false;
  filters.forEach(button => button.addEventListener('click', () => {
    const kind = button.dataset.filter;
    visibleIndexes = [];
    cards.forEach((card, index) => {
      card.hidden = kind !== 'all' && card.dataset.kind !== kind;
      if (!card.hidden) visibleIndexes.push(index);
    });
    filters.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
  }));

  function display(index) {
    currentIndex = index;
    const item = photos[index];
    large.src = item.file;
    large.alt = item.alt;
    document.querySelector('#viewer-title').textContent = item.title;
    document.querySelector('#viewer-kind').textContent = item.kind;
    document.querySelector('#position').textContent = (currentGroup.indexOf(index) + 1) + ' / ' + currentGroup.length;
    document.querySelector('#original').href = 'https://t.me/Martynova_Interior_Designer/' + posts[index];
  }
  function step(direction) {
    const position = currentGroup.indexOf(currentIndex);
    display(currentGroup[(position + direction + currentGroup.length) % currentGroup.length]);
  }
  document.querySelectorAll('a[data-index]').forEach(link => link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || typeof viewer.showModal !== 'function') return;
    event.preventDefault();
    opener = link;
    currentGroup = link === coverLink ? cards.map((_, index) => index) : visibleIndexes.slice();
    display(Number(link.dataset.index));
    viewer.showModal();
    document.querySelector('#close-viewer').focus();
  }));
  document.querySelector('#close-viewer').addEventListener('click', () => viewer.close());
  document.querySelector('#previous').addEventListener('click', () => step(-1));
  document.querySelector('#next').addEventListener('click', () => step(1));
  viewer.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      step(event.key === 'ArrowLeft' ? -1 : 1);
    }
  });
  viewer.addEventListener('click', event => {
    if (event.target === viewer) viewer.close();
  });
  viewer.addEventListener('close', () => opener?.focus({preventScroll: true}));
})();
