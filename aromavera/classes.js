const rubles = new Intl.NumberFormat('ru-RU', {
  style: 'currency', currency: 'RUB', maximumFractionDigits: 2, minimumFractionDigits: 0
});
const plurals = new Intl.PluralRules('ru');
const guests = n => ({ one: 'участник', few: 'участника', many: 'участников' })[plurals.select(n)] || 'участников';
const observers = new WeakMap();
const motion = matchMedia('(prefers-reduced-motion: no-preference)');
const curve = 'cubic-bezier(.19,.8,.25,1)';

// Keep the current value in the DOM, even when a new tap interrupts the transition.
const transitions = new WeakMap();
function tween(node, frames, duration, delay = 0) {
  transitions.get(node)?.cancel();
  if (!motion.matches || !node.animate) return;
  const animation = node.animate(frames, { duration, delay, easing: curve, fill: 'backwards' });
  transitions.set(node, animation);
  return animation;
}

function splash(target, radius) {
  if (!motion.matches || !target.animate) return;
  target.querySelector('.mc-splash')?.remove();
  const spray = document.createElement('i');
  spray.className = 'mc-splash';
  spray.setAttribute('aria-hidden', 'true');
  target.append(spray);
  for (let i = 0; i < 9; i++) {
    const dot = document.createElement('i');
    spray.append(dot);
    const angle = i * 40 + 18;
    const point = size => `rotate(${angle}deg) translateX(${size}px)`;
    tween(dot, [
      { transform: point(radius * .46), opacity: .9 },
      { transform: point(radius * (i % 2 ? .82 : 1)) + ' scale(.15)', opacity: 0 }
    ], 510);
  }
  tween(spray, [{ opacity: 1 }, { opacity: 0 }], 620).onfinish = () => spray.remove();
}

// Percentages keep the central piece in the photo clear. The bubbles occupy
// the margins and use compositor transforms instead of a continuous JS loop.
const bubbles = [
  // horizontal position, diameter, phase, seconds per rise
  [6, 8, .70, 19], [9, 5, .37, 14], [12, 12, .18, 22], [15, 6, .83, 16],
  [21, 4, .45, 13], [26, 7, .07, 17], [42, 3.6, .76, 17], [73, 4, .22, 21],
  [81, 6, .91, 13], [91, 9.5, .54, 18], [95, 4, .28, 14], [98, 6, .83, 18]
];
function ambience(layer, type) {
  if (layer.dataset.effect === type) return;
  layer.dataset.effect = type;
  layer.replaceChildren();
  if (!type) return;
  const soap = type === 'soap';
  const particles = soap ? bubbles : Array.from({length: 29}, (_, i) =>
    [6 + (i * 37) % 93, .35 + (i % 5) * .17, (i * .23) % 1, 5 + i % 7]);
  particles.forEach(([x, width, phase, seconds], i) => {
    const flight = document.createElement('div');
    flight.className = 'mc-flight';
    flight.style.cssText = `left:${x}%;width:${width}%;--drift:${i % 2 ? -1 : 1};animation-duration:${seconds}s;animation-delay:${-phase * seconds}s;`;
    const orb = document.createElement('i');
    orb.className = soap ? 'mc-orb' : 'mc-spark';
    flight.append(orb);
    if (soap) {
      const pop = () => {
        if (flight.classList.contains('mc-popped')) return;
        flight.classList.add('mc-popped');
        splash(flight, flight.offsetWidth * .95);
      };
      orb.addEventListener('pointerenter', pop);
      orb.addEventListener('pointerdown', pop);
      flight.addEventListener('animationiteration', event => {
        if (event.target === flight) flight.classList.remove('mc-popped');
      });
    }
    layer.append(flight);
  });
}

function observeWorkshop(root, stage, body, effects) {
  if (!('IntersectionObserver' in window)) {
    effects.classList.add('mc-playing');
    return;
  }
  let arrived = false;
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.target === stage) {
        effects.classList.toggle('mc-playing', entry.isIntersecting);
        if (!arrived && entry.isIntersecting) {
          arrived = true;
          tween(stage, [{ opacity: 0, transform: 'translateY(25px)' }, { opacity: 1, transform: 'none' }], 850);
        }
      } else if (entry.isIntersecting) {
        observer.unobserve(body);
        Array.from(body.children).forEach((row, i) => {
          tween(row, [{ opacity: 0, transform: 'translateY(22px)' }, { opacity: 1, transform: 'none' }], 610, i * 80);
        });
      }
    }
  });
  observer.observe(stage);
  observer.observe(body);
  observers.set(root, observer);
}

// Only static markup goes into the template. The editor's content is inserted as text.
export function renderClasses(root, data) {
  observers.get(root)?.disconnect();
  const classes = data.classes.filter(item => item.visible);
  root.hidden = !classes.length;
  root.replaceChildren();
  if (!classes.length) return;

  root.setAttribute('aria-labelledby', 'mc-title');
  root.innerHTML = `
    <div class="wrap mc-layout">
      <div class="mc-stage">
        <div class="mc-photo"></div>
        <div class="mc-effects" aria-hidden="true"></div>
      </div>
      <div class="mc-body">
        <h2 id="mc-title"></h2>
        <div class="mc-options" role="group" aria-label="Выберите мастер-класс"></div>
        <div class="mc-copy">
          <p class="mc-intro"></p>
          <ul class="mc-meta">
            <li><svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/></svg><span></span></li>
            <li><svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M2 20v-1a7 6 0 0 1 14 0v1M16 5a3.5 3.5 0 0 1 0 6.5m2 2c2.8 1.1 4 3.2 4 6.5"/></svg><span></span></li>
            <li><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 2.5 15 9l7 .8-5.2 4.7 1.5 7-6.3-3.6-6.3 3.6 1.5-7L2 9.8 9 9Z"/></svg><span></span></li>
          </ul>
        </div>
        <div class="mc-count">
          <div><p>Участники</p><p class="mc-rate"></p></div>
          <div class="mc-counter" role="group" aria-label="Количество участников">
            <button type="button" aria-label="Убрать участника">−</button>
            <output class="mc-qty" aria-label="Число участников"></output>
            <button type="button" aria-label="Добавить участника">+</button>
          </div>
        </div>
        <div class="mc-checkout">
          <div class="mc-total" aria-live="polite" aria-atomic="true">
            <span>За группу</span>
            <strong></strong>
          </div>
          <a class="mc-book" target="_blank" rel="noopener noreferrer">
            <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m2.8 10.7 17.4-7a.9.9 0 0 1 1.2 1L18.3 20c-.1.8-1 1-1.6.6l-7.1-5.3 7-7.1-8.8 5.7-5-1.6a.85.85 0 0 1 0-1.6Z"/></svg>
            Обсудить дату
          </a>
        </div>
      </div>
    </div>`;

  const el = selector => root.querySelector(selector);
  el('#mc-title').textContent = data.site.classTitle;
  const options = el('.mc-options');
  const [less, more] = root.querySelectorAll('.mc-counter button');
  const [duration, group, age] = root.querySelectorAll('.mc-meta span');
  const picture = el('.mc-photo');
  const effects = el('.mc-effects');
  const marker = document.createElement('i');
  marker.className = 'mc-marker';
  marker.setAttribute('aria-hidden', 'true');
  const booking = el('.mc-book');
  const quantities = classes.map(item => item.min);
  const handle = data.site.telegram.replace(/^@/, '');
  let active, shown, pending;

  function updateTotal(direction = 0) {
    const item = classes[active];
    const count = quantities[active];
    const sum = rubles.format(count * item.price);
    const quantity = el('.mc-qty');
    quantity.textContent = count;
    less.disabled = count <= item.min;
    more.disabled = count >= item.max;
    el('.mc-total span').textContent = count === 1 ? 'За одного' : 'За группу';
    const total = el('.mc-total strong');
    total.textContent = item.price ? sum : 'По запросу';
    if (direction) {
      tween(quantity, [
        { transform: `translateY(${direction * 11}px) scale(.8)`, opacity: .3 },
        { transform: 'translateY(0) scale(1.13)', opacity: 1, offset: .6 },
        { transform: 'none', opacity: 1 }
      ], 380);
      splash(direction > 0 ? more : less, 41);
    }
    if (direction || shown) tween(total, [
      { opacity: .45, transform: `translateY(${(direction || 1) * 9}px)`, color: '#ffc79c' },
      { opacity: 1, transform: 'none', color: '#fff8eb' }
    ], 440);

    const message = `Здравствуйте! Хочу записаться на мастер-класс «${item.title}». У нас ${count} ${guests(count)}.` +
      (item.price ? ` На сайте получилось ${sum}.` : '') + ' Подскажите, пожалуйста, свободные даты и точную стоимость.';
    booking.hidden = !/^[a-z0-9_]{5,32}$/i.test(handle);
    if (!booking.hidden) booking.href = `https://t.me/${handle}?text=${encodeURIComponent(message)}`;
  }

  function choose(index) {
    if (active === index) return;
    const first = active === undefined;
    const direction = index > active ? 1 : -1;
    const previous = marker.getBoundingClientRect();
    active = index;
    const item = classes[index];
    for (const [i, option] of Array.from(options.children).entries()) {
      option.setAttribute('aria-pressed', String(i === index));
    }
    options.children[index].append(marker);
    transitions.get(marker)?.cancel();
    const next = marker.getBoundingClientRect();
    if (previous.width && next.width) {
      tween(marker, [
        { transform: `translate(${previous.left - next.left}px,${previous.top - next.top}px) scaleX(${previous.width / next.width})` },
        { transform: 'none' }
      ], 470);
    }
    ambience(effects, item.id === 'candle' || /свеч/i.test(item.title) ? 'candle'
      : item.id === 'soap' || /мыл/i.test(item.title) ? 'soap' : '');

    pending?.remove();
    const photo = document.createElement('img');
    pending = photo;
    photo.loading = first ? 'lazy' : 'eager';
    photo.alt = item.title;
    photo.style.opacity = '0';
    photo.onload = () => {
      if (pending !== photo || !photo.isConnected) return;
      const old = shown;
      pending = null;
      shown = photo;
      picture.replaceChildren(...(old ? [old, photo] : [photo]));
      photo.style.opacity = '';
      if (old) {
        old.alt = '';
        tween(old, [{ transform: 'scale(1)' }, { transform: `scale(1.08) translateX(${-2 * direction}%)` }], 830);
      }
      const fade = tween(photo, [
        { opacity: 0, transform: `scale(1.13) translateX(${3 * direction}%)` },
        { opacity: 1, transform: 'none' }
      ], 810);
      if (fade) fade.onfinish = () => old?.remove();
      else old?.remove();
    };
    photo.onerror = () => {
      if (pending !== photo) return;
      picture.replaceChildren();
      pending = shown = null;
    };
    photo.src = item.image;
    picture.append(photo);
    el('.mc-intro').textContent = item.description;
    duration.textContent = item.duration;
    group.textContent = (item.min === item.max ? item.min : `${item.min}–${item.max}`) + ' чел.';
    age.textContent = item.age;
    age.parentElement.hidden = !item.age;
    duration.parentElement.hidden = !item.duration;
    el('.mc-rate').textContent = item.price ? rubles.format(item.price) + ' за человека' : 'Уточните стоимость у мастера';
    if (!first) tween(el('.mc-copy'), [
      { opacity: .15, transform: `translateX(${direction * 12}px)` }, { opacity: 1, transform: 'none' }
    ], 440);
    updateTotal();
  }

  classes.forEach((item, index) => {
    const option = document.createElement('button');
    option.type = 'button';
    option.textContent = item.title;
    option.addEventListener('click', () => choose(index));
    options.append(option);
  });
  less.addEventListener('click', () => { quantities[active]--; updateTotal(-1); });
  more.addEventListener('click', () => { quantities[active]++; updateTotal(1); });
  choose(0);
  observeWorkshop(root, el('.mc-stage'), el('.mc-body'), effects);
}
