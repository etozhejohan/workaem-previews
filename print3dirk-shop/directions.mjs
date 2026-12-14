const locationKey = 'Иркутск, ул. Донская, 24/1'.toLowerCase();
const coordinates = '52.263006,104.318102';
const external = 'target="_blank" rel="noopener noreferrer"';
const symbols = {
  auto: '<path d="M3 16v3h3v-2h12v2h3v-6l-2-3-2-5H7l-2 5-2 3zM5 10h14M6 14h2m8 0h2"/>',
  mt: '<rect x="4" y="3" width="16" height="16" rx="3"/><path d="M7 19v2m10-2v2M4 13h16M4 7h16M8 16h.1M16 16h.1"/>',
  pd: '<circle cx="14" cy="4" r="2"/><path d="m6 12 2-4 4-1 3 4 4 1m-7-5-2 6 5 3 2 5M10 13l-2 5-4 3"/>',
  arrow: '<path d="M6 18 18 6M7 6h11v11"/>',
  phone: '<path d="M8 3H5a2 2 0 0 0-2 2c1 9 7 15 16 16a2 2 0 0 0 2-2v-3l-5-2-2 2a16 16 0 0 1-6-6l2-2z"/>',
};
const icon = name => `<svg class="ic" aria-hidden="true" viewBox="0 0 24 24">${symbols[name]}</svg>`;
const modes = [['auto', 'Авто'], ['mt', 'Транспорт'], ['pd', 'Пешком']];

// Local street plan from OSM. Coordinates in metres relative to the building.
// The highlighted pavement starts at the stop on the workshop side of the road.
function mapMarkup() {
  return `<figure class="dir-map">
    <a class="dir-place" href="https://yandex.ru/maps/org/azbuka_3d_pechati/16621188207/" ${external}
       aria-label="Открыть мастерскую на Яндекс Картах, Иркутск, Донская улица, 24/1">
      <div class="dir-art" aria-hidden="true">
        <img src="./assets/directions.svg" width="720" height="450" alt="" loading="lazy" decoding="async">
        <svg viewBox="-360 -171 720 450" fill="none">
          <g class="dir-roads">
            <text class="dir-baikal" transform="translate(-177 82) rotate(32)">Байкальская ул.</text>
            <text transform="translate(128 -63) rotate(-19)">Донская ул.</text>
            <text transform="translate(184 80) rotate(71)">ул. Карла Либкнехта</text>
            <text class="dir-edge" transform="translate(-268 -125) rotate(-19)">Волжская ул.</text>
            <text class="dir-edge" transform="translate(279 84) rotate(-17)">Цимлянская ул.</text>
          </g>
          <g stroke-linejoin="round" stroke-linecap="round">
            <path d="M28 181 -6 162 -99 108 -61 39 -37 -1 -22 -7 -12 -10" stroke="#1b1b20" stroke-width="10"/>
            <path class="dir-walk" d="M28 181 -6 162 -99 108 -61 39 -37 -1 -22 -7 -12 -10" stroke="var(--signal)" stroke-width="5.5" stroke-dasharray="3 10"/>
          </g>
          <circle class="dir-halo" r="26" fill="var(--signal)" opacity=".18"/>
          <g class="dir-pin">
            <path d="M0 0C-7-9-27-25-27-42a27 27 0 0 1 54 0C27-25 7-9 0 0Z" fill="var(--signal)" stroke="#16181b" stroke-width="3"/>
            <text y="-36" font-weight="730" font-size="18" fill="#141414" text-anchor="middle">24/1</text>
          </g>
          <g transform="translate(28 181)">
            <circle r="19" fill="#f3f5f8" stroke="#191c20" stroke-width="3"/>
            <g stroke="#191c20" fill="none" transform="translate(-12 -12)" stroke-width="2.1" stroke-linecap="round">${symbols.mt}</g>
            <text class="dir-stop" x="27" y="6">Цимлянская</text>
          </g>
        </svg>
      </div>
      <span class="dir-expand">${icon('arrow')}</span>
    </a>
    <figcaption><a href="https://www.openstreetmap.org/copyright" ${external}>© OpenStreetMap contributors</a></figcaption>
  </figure>`;
}

export function mountDirections(container, data) {
  if (!container) return;
  const address = String(data?.contact?.address || '').trim().replace(/\s+/g, ' ');
  const phone = String(data?.contact?.phone || '').trim();
  const number = phone.replace(/[^\d+]/g, '');
  const known = address.toLowerCase() === locationKey;
  container.replaceChildren();
  container.hidden = !address;
  if (!address) return;

  // Keep the address and phone from the editor out of HTML and URL syntax.
  const destination = known ? coordinates : encodeURIComponent(address.replace(/~/g, ' '));
  container.innerHTML = `
    <div class="dir-info">
      <h3>Как добраться</h3>
      <a class="dir-address" ${external}></a>
      ${known ? '<p class="dir-hint">Остановка «Цимлянская улица» в 250&nbsp;м.</p>' : ''}
      <fieldset class="dir-modes">
        <legend class="sr">Как поедете в мастерскую?</legend>
        ${modes.map(([code, label], index) => `<label>
          <input type="radio" name="workshop-travel" value="${code}" ${index ? '' : 'checked'}>
          <span>${icon(code)}${label}</span>
        </label>`).join('')}
      </fieldset>
      <div class="dir-links">
        <a class="action primary dir-route" ${external}>Маршрут в Яндекс Картах ${icon('arrow')}</a>
        ${known ? `<a class="dir-entrance" href="https://2gis.ru/irkutsk/firm/70000001094241256" ${external}>Найти вход в 2ГИС ${icon('arrow')}</a>` : ''}
      </div>
      <p class="dir-call">Перед визитом согласуйте время и вход.</p>
    </div>
    ${known ? mapMarkup() : ''}`;
  const addressLink = container.querySelector('.dir-address');
  addressLink.textContent = address;
  addressLink.href = 'https://yandex.ru/maps/?text=' + encodeURIComponent(address);
  if (/^\+?\d{7,15}$/.test(number)) {
    const call = document.createElement('a');
    call.href = 'tel:' + number;
    call.innerHTML = icon('phone');
    call.append(phone);
    container.querySelector('.dir-call').replaceChildren('Позвоните заранее, чтобы уточнить время и вход.', call);
  }
  const route = container.querySelector('.dir-route');
  const updateRoute = () => {
    const code = container.querySelector('.dir-modes input:checked').value;
    route.href = `https://yandex.ru/maps/?mode=routes&rtext=~${destination}&rtt=${code}`;
  };
  container.querySelector('.dir-modes').addEventListener('change', updateRoute);
  updateRoute();

  if (known && 'IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('dir-visible');
      observer.disconnect();
    }, {threshold: .2});
    observer.observe(container.querySelector('.dir-map'));
  }
}
