const preferenceKey = 'vaske-holiday';
let detachCurrent;

function readPreference() {
  try { return localStorage.getItem(preferenceKey) === 'on'; }
  catch { return false; }
}

function layer(className, artwork) {
  const box = document.createElement('div');
  box.className = className;
  box.setAttribute('aria-hidden', 'true');
  if (artwork) box.innerHTML = artwork;
  return box;
}

// The northern lights and Neva embankment are static. Only the snow layer moves.
const nightSky = `<svg class="vaske-aurora" viewBox="0 0 1440 470" preserveAspectRatio="none" focusable="false">
  <defs>
    <linearGradient id="vaske-aurora-fill" x1="0" y1="0" x2="1" y2="1" gradientUnits="objectBoundingBox" gradientTransform="rotate(4 .5 .5)">
      <stop stop-color="#789dec" stop-opacity=".05"/><stop offset=".35" stop-color="#84dbcf" stop-opacity=".35"/>
      <stop offset=".61" stop-color="#66b6c6" stop-opacity=".42"/><stop offset=".88" stop-color="#ae94d3" stop-opacity=".29"/><stop offset="1" stop-color="#9bbce5" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="vaske-aurora-veil" x2="0" y2="1" gradientUnits="objectBoundingBox">
      <stop stop-color="#000"/><stop offset=".6" stop-color="#555"/><stop offset="1" stop-color="#fff"/>
    </linearGradient>
    <mask id="vaske-aurora-mask"><rect width="1440" height="470" fill="url(#vaske-aurora-veil)"/></mask>
    <filter id="vaske-aurora-soft" x="-10%" y="-70%" width="120%" height="240%"><feGaussianBlur stdDeviation="13"/></filter>
  </defs>
  <g fill="url(#vaske-aurora-fill)" mask="url(#vaske-aurora-mask)">
    <path d="M-100 225C120 315 264 126 435 135S703 271 864 180 1190 34 1530 78V-140H-100Z"/>
    <path d="M-100 233C119 303 257 145 432 147S708 269 873 177 1210 57 1530 89V-130H-100Z" opacity=".58"/>
  </g>
  <path d="M-70 239C132 294 269 131 449 140S706 270 864 181 1200 39 1500 79" fill="none" stroke="#84ded0" stroke-opacity=".21" stroke-width="17" filter="url(#vaske-aurora-soft)"/>
  <path d="M-70 239C132 294 269 131 449 140S706 270 864 181 1200 39 1500 79" fill="none" stroke="#a1e4d7" stroke-opacity=".10" stroke-width="1"/>
</svg>
<svg class="vaske-embankment" viewBox="0 0 760 91" preserveAspectRatio="xMinYMax meet" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1">
  <defs><radialGradient id="vaske-lantern"><stop stop-color="#ffd27c" stop-opacity=".55"/><stop offset="1" stop-color="#ffd27c" stop-opacity="0"/></radialGradient></defs>
  <g class="vaske-quay-line">
  <path d="M0 74h32v-6h10v-8h32v8h14v-3h22v3h15v-9h29v9h22v-6h18v-6h7v-4h3V36h3v16h3v4h7v6h18v4h18v-9h23v10h19v-5h11v-7h4v-8h2V19h3v28h2v8h4v7h15v6h23v-5h35v4h14v-8h20v7h25v-7h18v7h21v-4h18v4h15v-7h23v7h14v-9h14v-5h5v-2h10v2h5v5h15v9h12v-6h19v6h29v3h36v2h27m-3 4H0m21 4h146m38 0h80m45 0h132m-320 4h80m71 1h48m80 0h112"/>
  </g>
  <g transform="translate(504 11)" stroke-linejoin="round" stroke-linecap="round">
    <path d="M-2 52h4v11h-4z" fill="#806b50" stroke="#ad9875" stroke-width=".8"/>
    <path d="M0 5-9 23l4-1-11 16 6-1-13 18q22 5 46 0L10 37l6 1L5 22l4 1Z" fill="#1e4a4b" stroke="#94b7af" stroke-width="1.25"/>
    <path d="M-8 22q6 1 11-2M-13 37q13 2 24-3m-29 17q21 4 35-2" stroke="#a9cdbe" stroke-width=".8"/>
    <path d="M5 18q-3 7-14 8m20 6Q4 40-12 42m29 4Q6 54-14 54" stroke="#d7a260" stroke-width="1"/>
    <g fill="#ffd797" stroke="none"><circle cx="1" cy="22" r="1.55"/><circle cx="-6" cy="25" r="1.45"/><circle cx="6" cy="36" r="1.45"/><circle cx="-6" cy="41" r="1.6"/><circle cx="12" cy="49" r="1.4"/><circle cx="2" cy="53" r="1.55"/><circle cx="-11" cy="54" r="1.35"/></g>
    <circle r="12" cy="4" fill="url(#vaske-lantern)" stroke="none"/>
    <path d="m0-3 1.8 4 4.3.4-3.3 2.9 1 4.2L0 6.3l-3.8 2.2 1-4.2-3.3-2.9 4.3-.4z" fill="#ffe2a3" stroke="#f6bc61" stroke-width=".7"/>
    <path d="M-8 68h14m-12 3h7" stroke="#eac289" opacity=".37"/>
  </g>
</svg>`;

// Edge-registered frost marks leave the centre of the project photograph clear.
const etching = `<svg class="vaske-plate-corner" viewBox="0 0 160 148" focusable="false">
  <defs><path id="vaske-ice-arm" d="M0 0V-42m0 14-9-8m9 8 9-8M0-18l-13-10m13 10 13-10" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"/></defs>
  <g transform="translate(145 132)" fill="none" stroke="currentColor">
    <g opacity=".45"><circle r="71" stroke-dasharray="2 5"/><path d="M-86 0H0V-86M-78-7v14M-7-78H7"/></g>
    <g opacity=".82" stroke-width="1.7" transform="rotate(15)">
      <use href="#vaske-ice-arm"/><use href="#vaske-ice-arm" transform="rotate(60)"/><use href="#vaske-ice-arm" transform="rotate(120)"/>
      <use href="#vaske-ice-arm" transform="rotate(180)"/><use href="#vaske-ice-arm" transform="rotate(240)"/><use href="#vaske-ice-arm" transform="rotate(300)"/>
    </g>
  </g>
</svg>`;

function mountChime(copy) {
  if (!copy) return {stop() {}, destroy() {}};
  const row = document.createElement('div');
  row.className = 'vaske-winter-location';
  const location = copy.querySelector('.location');
  if (location) {
    location.before(row);
    row.append(location);
  } else copy.append(row);

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'vaske-chime-button';
  button.dataset.holidaySound = '';
  button.innerHTML = '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5 10c3-1 4-3 7-5v14c-3-2-4-4-7-5H3v-4h2zM16 8.5a5 5 0 0 1 0 7m3-10a9 9 0 0 1 0 13"/></svg><span></span>';
  const label = button.querySelector('span');
  const status = document.createElement('span');
  status.className = 'vaske-chime-status';
  status.setAttribute('role', 'status');
  row.append(button, status);
  let clip;

  function showState(state) {
    button.setAttribute('aria-pressed', String(state === 'playing'));
    label.textContent = state === 'playing' ? 'Выключить звук' : state === 'loading' ? 'Отменить загрузку' : 'Включить звук';
    button.title = state === 'idle' ? 'Прослушать новогодний перезвон' : 'Остановить новогодний перезвон';
  }
  function stop() {
    const previous = clip;
    clip = null;
    if (previous) {
      previous.pause();
      previous.removeAttribute('src');
      previous.load();
    }
    showState('idle');
  }
  async function toggleChime() {
    status.textContent = '';
    if (clip) { stop(); return; }
    if (typeof window.Audio !== 'function') {
      status.textContent = 'Этот браузер не поддерживает воспроизведение звука.';
      return;
    }
    let player;
    function failed() {
      if (player && clip !== player) return;
      stop();
      status.textContent = 'Не удалось воспроизвести звук. Попробуйте ещё раз.';
    }
    try {
      player = new window.Audio();
      clip = player;
      showState('loading');
      player.addEventListener('playing', () => { if (clip === player) showState('playing'); });
      player.addEventListener('waiting', () => { if (clip === player) showState('loading'); });
      player.addEventListener('pause', () => { if (clip === player) stop(); });
      player.addEventListener('ended', () => { if (clip === player) stop(); });
      player.addEventListener('error', failed);
      player.volume = .65;
      player.src = new URL('./assets/winter-chime.mp3', import.meta.url).href;
      await player.play();
    } catch { failed(); }
  }
  function onVisibilityChange() { if (document.hidden) stop(); }
  showState('idle');
  button.addEventListener('click', toggleChime);
  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('pagehide', stop);
  function destroy() {
    button.removeEventListener('click', toggleChime);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    window.removeEventListener('pagehide', stop);
    stop();
    if (location) row.before(location);
    row.remove();
  }
  return {stop, destroy};
}

function winterScene(hero, plate, reduced) {
  if (!hero) return () => {};
  const sky = layer('vaske-winter-sky', nightSky);
  const snow = layer('vaske-winter-snow');
  sky.append(snow);
  hero.prepend(sky);
  const skyline = sky.querySelector('.vaske-embankment');
  const copy = hero.querySelector('.hero-copy');
  const chime = mountChime(copy);
  const narrow = window.matchMedia('(max-width: 42rem)');
  function positionSkyline() {
    // On a phone the embankment sits between the introduction and the photograph.
    (narrow.matches && copy ? copy : sky).append(skyline);
  }
  positionSkyline();
  narrow.addEventListener('change', positionSkyline);
  const engraving = layer('vaske-winter-etch', etching);
  plate?.append(engraving);

  // The repeated snow tile has a seamless vertical period. A single compositor
  // animation pauses outside the hero or in a background tab.
  let animation;
  let inView = false;
  function updateMotion() {
    if (!inView) chime.stop();
    if (reduced.matches || document.hidden || !inView) {
      animation?.pause();
      return;
    }
    if (!snow.animate) return;
    if (!animation) {
      animation = snow.animate(
        [{transform:'translateY(-144px)'}, {transform:'translateY(0)'}],
        {duration:10500, iterations:Infinity, easing:'linear'}
      );
    } else {
      animation.play();
    }
  }
  function measure() {
    const rect = hero.getBoundingClientRect();
    inView = rect.bottom > 0 && rect.top < window.innerHeight;
    updateMotion();
  }
  const observer = 'IntersectionObserver' in window ? new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    updateMotion();
  }) : null;
  if (observer) observer.observe(hero);
  else window.addEventListener('scroll', measure, {passive:true});
  document.addEventListener('visibilitychange', updateMotion);
  reduced.addEventListener('change', updateMotion);
  measure();
  return () => {
    chime.destroy();
    animation?.cancel();
    observer?.disconnect();
    window.removeEventListener('scroll', measure);
    document.removeEventListener('visibilitychange', updateMotion);
    reduced.removeEventListener('change', updateMotion);
    narrow.removeEventListener('change', positionSkyline);
    skyline.remove();
    sky.remove();
    engraving.remove();
  };
}

/** Mount the seasonal switch. Call the returned function to release its layers and listeners. */
export function initHoliday(button) {
  detachCurrent?.();
  if (!button) return () => {};
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const themeColor = document.querySelector('meta[name="theme-color"]');
  const originalColor = themeColor?.content;
  let active;
  let removeScene;

  function apply(value) {
    if (active === value) return;
    active = value;
    removeScene?.();
    removeScene = undefined;
    document.body.dataset.holiday = active ? 'on' : 'off';
    if (themeColor) themeColor.content = active ? '#0b192c' : originalColor;
    button.setAttribute('aria-pressed', String(active));
    button.setAttribute('aria-label', 'Новогодний режим');
    button.title = active ? 'Выключить новогодний режим' : 'Включить новогодний режим';
    if (active) {
      const stage = document.querySelector('[data-holiday-stage]');
      const plate = stage?.querySelector('.specimen-stage') || stage;
      removeScene = winterScene(document.querySelector('.hero'), plate, reduced);
    }
  }

  function toggle() {
    apply(!active);
    try { localStorage.setItem(preferenceKey, active ? 'on' : 'off'); }
    catch { /* The preference remains active for the current page. */ }
  }
  function onStorage(event) {
    if (event.key === preferenceKey || event.key === null) apply(readPreference());
  }

  button.addEventListener('click', toggle);
  window.addEventListener('storage', onStorage);
  apply(readPreference());
  const detach = () => {
    if (detachCurrent !== detach) return;
    removeScene?.();
    button.removeEventListener('click', toggle);
    window.removeEventListener('storage', onStorage);
    delete document.body.dataset.holiday;
    if (themeColor) themeColor.content = originalColor;
    detachCurrent = undefined;
  };
  detachCurrent = detach;
  return detach;
}
