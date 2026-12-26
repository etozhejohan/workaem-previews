(() => {
  'use strict';
  const root = document.querySelector('[data-lab-rent]');
  if (!root) return;

  // «Будь на коне»: ставки из демонстрационного каталога. Экипировка оплачивается за поездку.
  const bikes = [
    { name: 'Yamaha XT660Z', model: 'Ténéré', kind: 'Турэндуро', price: 8000, photo: 'tenere' },
    { name: 'Yamaha XV1100', model: 'Virago', kind: 'Круизер', price: 7000, photo: 'virago' },
    { name: 'Harley-Davidson', model: 'Electra Glide Ultra Classic', kind: 'Туринг', price: 15000, photo: 'electra' }
  ];
  const gear = ['Шлем', 'Перчатки', 'Мотогарнитура'];
  const oneItem = 500;
  const rubles = new Intl.NumberFormat('ru-RU', { useGrouping: true });
  const money = n => rubles.format(n) + '\u00a0₽';
  const daysText = n => n + ' ' + (n === 1 ? 'день' : n < 5 ? 'дня' : 'дней');
  const arrow = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>';

  root.innerHTML = `
    <div class="br-fleet" role="group" aria-label="Выбор мотоцикла">
      <div class="br-photos">${bikes.map(bike =>
        `<img loading="lazy" decoding="async" src="assets/lab/rent/${bike.photo}.webp" alt="" draggable="false">`
      ).join('')}</div>
      <div class="br-caption">
        <div aria-live="polite" aria-atomic="true"><strong></strong><small></small></div>
        <button type="button" data-bike="-1" aria-label="Предыдущий мотоцикл">${arrow}</button>
        <button type="button" data-bike="1" aria-label="Следующий мотоцикл">${arrow}</button>
      </div>
    </div>
    <div class="br-controls">
      <div class="br-heading"><h2>Аренда мотоцикла</h2><p class="br-rate"></p></div>
      <div class="br-term">
        <div class="br-step">
          <label for="br-duration">Срок аренды</label>
          <button type="button" data-rent-step="-1" aria-label="Уменьшить срок на день">−</button>
          <b aria-hidden="true"></b>
          <button type="button" data-rent-step="1" aria-label="Увеличить срок на день">+</button>
        </div>
        <input id="br-duration" type="range" min="1" max="14" value="3" step="1">
      </div>
      <div class="br-gear" role="group" aria-labelledby="br-gear-title">
        <div id="br-gear-title">Снаряжение <small>на весь срок</small></div>
        ${gear.map(name => `<label><input type="checkbox"><span>${name}</span><span>+ ${money(oneItem)}</span></label>`).join('')}
      </div>
      <div class="br-price"><div>Примерный расчёт<small></small></div>
        <output aria-label="Итоговая стоимость" aria-live="polite" aria-atomic="true"></output>
      </div>
    </div>`;

  const get = selector => root.querySelector(selector);
  const range = get('#br-duration');
  const photos = get('.br-photos');
  const options = [...root.querySelectorAll('.br-gear input')];
  let selected = 0;

  function update() {
    const days = range.valueAsNumber;
    const rate = bikes[selected].price;
    const extras = oneItem * options.filter(input => input.checked).length;
    get('.br-step b').textContent = daysText(days);
    range.setAttribute('aria-valuetext', daysText(days));
    range.style.setProperty('--br-progress', (days - range.min) / (range.max - range.min) * 100 + '%');
    get('[data-rent-step="-1"]').disabled = days <= Number(range.min);
    get('[data-rent-step="1"]').disabled = days >= Number(range.max);
    get('.br-price small').textContent = `${money(rate)} × ${days}${extras ? ' + ' + money(extras) : ''}`;
    get('output').value = money(rate * days + extras);
  }

  function switchBike(delta) {
    selected = (selected + delta + bikes.length) % bikes.length;
    const bike = bikes[selected];
    [...photos.children].forEach((img, i) => img.classList.toggle('br-current', i === selected));
    get('.br-caption strong').textContent = bike.name;
    get('.br-caption small').textContent = bike.model + ' · ' + bike.kind;
    get('.br-rate').textContent = money(bike.price) + ' в сутки';
    update();
  }

  root.querySelectorAll('[data-bike]').forEach(button => {
    button.addEventListener('click', () => switchBike(Number(button.dataset.bike)));
  });
  root.querySelectorAll('[data-rent-step]').forEach(button => {
    button.addEventListener('click', () => {
      range.valueAsNumber += Number(button.dataset.rentStep);
      update();
    });
  });
  range.addEventListener('input', update);
  options.forEach(input => input.addEventListener('change', update));

  let start;
  photos.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    photos.setPointerCapture(event.pointerId);
    start = { x: event.clientX, y: event.clientY };
  });
  photos.addEventListener('pointerup', event => {
    if (!event.isPrimary || !start) return;
    const dx = event.clientX - start.x;
    if (Math.abs(dx) > Math.max(40, Math.abs(event.clientY - start.y) * 1.4)) switchBike(dx > 0 ? -1 : 1);
    start = null;
  });
  photos.addEventListener('pointercancel', () => { start = null; });
  switchBike(0);
})();
