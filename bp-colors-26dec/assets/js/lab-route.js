(() => {
  'use strict';
  const root = document.querySelector('[data-lab-route]');
  if (!root) return;
  const panel = root.closest('[data-lab-panel]');

  // Южный берег из ОЛЬХОН38. Позиции соответствуют viewBox файла coast.svg.
  const stops = [
    {
      name: 'Хужир', label: 'Хужир', x: 504, y: 429, photo: 'khuzhir',
      alt: 'Хивус и его пассажиры на зеркальном льду Малого Моря в лучах рассвета',
      text: 'Из Хужира отправляемся на юг Ольхона. На рассвете хивус скользит по льду, в котором отражается небо.'
    },
    {
      name: 'Остров Хоргой', label: 'Хоргой', x: 296, y: 489, photo: 'khorgoy',
      alt: 'Скальный грот Хоргоя с белыми наплесками льда',
      text: 'Волны замерзают на скалах слой за слоем. Загляните под своды грота, чтобы увидеть ледяные занавеси.'
    },
    {
      name: 'Остров Огой', label: 'Огой', x: 185, y: 527, photo: 'ogoy',
      alt: 'Белая Ступа Просветления на вершине острова Огой летом',
      text: 'На фото летний Огой со Ступой Просветления на вершине. Зимой у берега катаются на коньках.'
    },
    {
      name: 'Мыс Кобылья Голова', label: 'Кобылья Голова', x: 95, y: 659, photo: 'cape',
      alt: 'Застывшие брызги волн на скале мыса Кобылья Голова',
      text: 'Издалека скала напоминает голову лошади. Вблизи видны тысячи сосулек, которые ветер и волны оставили на камне.'
    },
    {
      name: 'Ольхонские Ворота', label: 'Ольхонские Ворота', x: 118, y: 745, photo: 'strait',
      alt: 'Хивус на зимней переправе между Ольхоном и материком',
      text: 'Здесь Ольхон отделяет от материка узкий пролив. Летом через него ходит паром, а зимой мы пересекаем его на хивусе.'
    }
  ];
  const number = i => String(i + 1).padStart(2, '0');
  const points = stops.map((stop, i) =>
    `<button type="button" class="bp-route-pin" style="left:${(stop.x + 20) / 6.3}%;top:${(stop.y - 265) / 5.25}%"
       aria-label="${i + 1} из ${stops.length}. ${stop.name}" aria-controls="bp-route-place" aria-pressed="${!i}">
       <b>${i + 1}</b><span>${stop.label}</span>
     </button>`
  ).join('');
  const legPaths = [
    'M504 429 C445 400 347 466 296 489',
    'M296 489 C251 506 225 491 185 527',
    'M185 527 C133 569 110 590 95 659',
    'M95 659 C88 696 107 712 118 745'
  ];
  const arrow = '<svg viewBox="0 0 24 24" width="23" height="23" aria-hidden="true"><path d="M3 12h17m-7-7 7 7-7 7" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  root.innerHTML = `
    <div class="bp-route-map" role="group" aria-label="Остановки на схеме южного берега Ольхона">
      <div class="bp-route-title">Юг Ольхона<small>4 часа на хивусе</small></div>
      <svg class="bp-route-track" viewBox="-20 265 630 525" aria-hidden="true" fill="none" stroke-linecap="round">
        <path d="${legPaths.join(' ')}" stroke="#f1fffc" stroke-width="7" opacity=".85"/>
        <path d="${legPaths.join(' ')}" stroke="#186b72" stroke-width="3.5" stroke-dasharray="5 8"/>
        ${legPaths.map(d => `<path class="bp-route-leg" d="${d}" pathLength="1" stroke="#004d50" stroke-width="5"/>`).join('')}
        <g text-anchor="middle" font-weight="700" font-size="14" letter-spacing="3">
          <text fill="#1e636e" x="398" y="368" transform="rotate(-26 398 368)">МАЛОЕ МОРЕ</text>
          <text fill="#48716a" x="414" y="567" transform="rotate(-23 414 567)">ОЛЬХОН</text>
          <text fill="#164f5c" x="513" y="747">БАЙКАЛ</text>
        </g>
      </svg>
      ${points}
    </div>
    <div class="bp-route-view">
      <div class="bp-route-photos"></div>
      <div class="bp-route-info" id="bp-route-place" aria-live="polite" aria-atomic="true"></div>
      <div class="bp-route-bar">
        <div class="bp-route-count" aria-hidden="true"><strong>01</strong><span>/</span>${number(stops.length - 1)}</div>
        <div class="bp-route-arrows">
          <button type="button" aria-label="Предыдущая остановка" aria-controls="bp-route-place">${arrow}</button>
          <button type="button" aria-label="Следующая остановка" aria-controls="bp-route-place">${arrow}</button>
        </div>
      </div>
    </div>`;

  const pins = Array.from(root.querySelectorAll('.bp-route-pin'));
  const legs = root.querySelectorAll('.bp-route-leg');
  const view = root.querySelector('.bp-route-view');
  const photos = root.querySelector('.bp-route-photos');
  const info = root.querySelector('.bp-route-info');
  const current = root.querySelector('.bp-route-count strong');
  const [prev, next] = root.querySelectorAll('.bp-route-arrows button');
  let index = 0;

  // Keep the five local images out of the critical path of the initial 3D tab.
  function loadPhotos() {
    if (panel && panel.hidden) return;
    if (photos.childElementCount) return;
    photos.innerHTML = stops.map((stop, i) =>
      `<img src="assets/lab/route/${stop.photo}.webp" alt="${stop.alt}" draggable="false" aria-hidden="${i !== index}">`
    ).join('');
  }
  if (panel && panel.hidden) {
    const observer = new MutationObserver(() => {
      if (panel.hidden) return;
      loadPhotos();
      observer.disconnect();
    });
    observer.observe(panel, { attributes: true, attributeFilter: ['hidden'] });
  } else loadPhotos();

  function show(position) {
    index = (position + stops.length) % stops.length;
    pins.forEach((pin, i) => pin.setAttribute('aria-pressed', String(i === index)));
    legs.forEach((leg, i) => leg.classList.toggle('is-travelled', i < index));
    Array.from(photos.children).forEach((photo, i) => photo.setAttribute('aria-hidden', String(i !== index)));
    current.textContent = number(index);
    info.innerHTML = `<h2>${stops[index].name}</h2><p>${stops[index].text}</p>`;
  }
  show(0);
  pins.forEach((pin, i) => pin.addEventListener('click', () => show(i)));
  prev.addEventListener('click', () => show(index - 1));
  next.addEventListener('click', () => show(index + 1));
  root.addEventListener('keydown', event => {
    if (event.ctrlKey || event.altKey || event.metaKey || event.defaultPrevented) return;
    const positions = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: stops.length - 1 };
    if (!Object.hasOwn(positions, event.key)) return;
    event.preventDefault();
    show(positions[event.key]);
    if (pins.includes(event.target)) pins[index].focus({ preventScroll: true });
  });

  let start;
  view.addEventListener('pointerdown', event => {
    start = null;
    if (!event.isPrimary || event.button !== 0 || event.target.closest('button')) return;
    start = { x: event.clientX, y: event.clientY, id: event.pointerId };
    view.setPointerCapture(event.pointerId);
  });
  view.addEventListener('pointercancel', () => { start = null; });
  view.addEventListener('pointerup', event => {
    if (!start || start.id !== event.pointerId) return;
    const dx = event.clientX - start.x, dy = event.clientY - start.y;
    start = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > 1.5 * Math.abs(dy)) show(index + (dx > 0 ? -1 : 1));
  });
})();
