import { mountWinterSnow } from './winter-snow.mjs';

const storage = 'irk-print/holiday/' + new URL('.', import.meta.url).pathname;
let disposePrevious;
function getPreference() {
  try { return localStorage.getItem(storage) === 'on'; } catch { return false; }
}

function box(name, markup = '') {
  const node = document.createElement('div');
  node.className = name;
  node.setAttribute('aria-hidden', 'true');
  node.inert = true;
  node.innerHTML = markup;
  return node;
}

// All layers of the small printed fir are part of the same SVG.
const winterLandscape = `<svg viewBox="0 0 310 78" preserveAspectRatio="xMaxYMid meet" aria-hidden="true" focusable="false">
  <defs>
    <linearGradient id="irk-ridge" x2="1" y2="0">
      <stop stop-color="#83d8fa" stop-opacity="0"/>
      <stop offset=".32" stop-color="#b6e5ff" stop-opacity=".55"/>
      <stop offset=".8" stop-color="#b6e5ff" stop-opacity=".8"/>
      <stop offset="1" stop-color="#83d8fa" stop-opacity=".16"/>
    </linearGradient>
    <linearGradient id="irk-bough">
      <stop stop-color="#316678"/><stop offset=".36" stop-color="#65b7b2"/><stop offset="1" stop-color="#124456"/>
    </linearGradient>
    <radialGradient id="irk-glint"><stop stop-color="#ffecbd" stop-opacity=".92"/><stop offset=".32" stop-color="#ffbc5f" stop-opacity=".45"/><stop offset="1" stop-color="#ffcc72" stop-opacity="0"/></radialGradient>
    <path id="irk-fir" d="M0 0l-4.5 8h2.3l-5 7.5h3l-5 7.5h18l-5-7.5h3l-5-7.5h2.3Z"/>
  </defs>
  <g stroke="url(#irk-ridge)" stroke-width="1" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <path d="M0 50l24-4 14 2 22-11 13 3 35-20 11 8 7-3 25 15 12-6 10 5 17-11 24 9 10-6 29 9 7-7 29 11 20-6" opacity=".46"/>
    <path d="M0 55l27-5 12 3 25-6 20-9 13 3 23-10 14 6 6-2 17 10 9-2 11 6 12-5 25 8 32-1 7-3 10 6 22-7 24 3"/>
    <path d="M65 45l18-6-4 4 9-2 4 3 7-2 8-2 12-8-3 5 5-1 6 5 4-2 13 4m-52-13 15-9-5 6 7-2 3 3 3-1" opacity=".55"/>
    <path d="M4 61q45-9 90-3t77-1 77 1 61-1M78 64h116m12 0h41m7 0h51M138 68h41m11 1h16m20 1h36m-27 4h27" opacity=".62"/>
  </g>
  <g fill="#e1efff"><circle cx="75" cy="21" r="1"/><circle cx="148" cy="21" r="1"/><circle cx="163" cy="9" r="1.2"/><circle cx="201" cy="17" r=".7"/><circle cx="285" cy="23" r=".9"/></g>
  <g fill="#6ba6b7" opacity=".62"><use href="#irk-fir" transform="translate(152 44)scale(.62)"/><use href="#irk-fir" transform="translate(164 42)scale(.68)"/><use href="#irk-fir" transform="translate(180 46)scale(.46)"/><use href="#irk-fir" transform="translate(287 37)scale(.91)"/><use href="#irk-fir" transform="translate(300 44)scale(.62)"/></g>
  <g transform="translate(242 5)">
    <ellipse cx="0" cy="58" rx="32" ry="3" fill="#6eaccc" opacity=".23"/>
    <path d="M-3 52h6v6h-6z" fill="#d1945b"/>
    <g fill="url(#irk-bough)" stroke="#abdfdf" stroke-width=".95" stroke-linejoin="round">
      <path d="M0 24-25 51Q0 62 25 51Z"/>
      <path d="M0 16-21 41Q0 51 21 41Z"/>
      <path d="M0 10-16 31Q0 39 16 31Z"/>
      <path d="M0 5-11 22Q0 28 11 22Z"/>
    </g>
    <path fill="none" stroke="#ffe0a6" stroke-width="1.15" d="M-8 22Q3 23 7 17M-12 30Q4 32 12 26M-15 40Q6 42 17 35M-20 50Q2 54 21 45"/>
    <g fill="#ffefbc" class="irk-baubles">
      <circle cx="-6" cy="22" r="1.6"/><circle cx="3" cy="20" r="1.5"/><circle cx="7" cy="29" r="1.7"/><circle cx="-8" cy="30" r="1.7"/><circle cx="-11" cy="40" r="1.5"/><circle cx="1" cy="40" r="1.7"/><circle cx="12" cy="37" r="1.6"/><circle cx="-16" cy="50.7" r="1.6"/><circle cx="-4" cy="51" r="1.8"/><circle cx="9" cy="49.5" r="1.7"/><circle cx="18" cy="46.5" r="1.6"/>
      <circle cy="6" r="16" fill="url(#irk-glint)"/>
    </g>
    <path d="M0-1 2.2 4 7 4.6 3.2 8 4 13 0 10.3-4 13-3.2 8-7 4.6-2.2 4Z" fill="#ffe1a3" stroke="#ffedbd" stroke-width=".7"/>
  </g>
</svg>`;

const soundIcon = `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round"><path d="M4 10h3l5-4v12l-5-4H4zM16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12"/></svg>`;

function mountScene(copy) {
  if (!copy) return () => {};
  const row = document.createElement('div');
  row.className = 'irk-winter-row';
  const melody = document.createElement('button');
  melody.type = 'button';
  melody.dataset.holidaySound = '';
  melody.innerHTML = soundIcon + '<span></span>';
  const label = melody.querySelector('span');
  const status = document.createElement('span');
  status.className = 'irk-chime-status';
  status.setAttribute('role','status');
  row.append(melody,box('irk-mountains',winterLandscape),status);
  copy.append(row);
  let clip;
  function state(active) {
    label.textContent = active ? 'Остановить' : 'Звон колокольчиков';
    melody.title = active ? 'Остановить перезвон' : 'Включить новогодний перезвон';
    melody.setAttribute('aria-pressed',String(active));
  }
  function stop() {
    const sound = clip;
    clip = null;
    if (sound) {
      sound.pause();
      sound.removeAttribute('src');
      sound.load();
    }
    state(false);
  }
  async function toggleSound() {
    status.textContent = '';
    if (clip) { stop(); return; }
    const player = document.createElement('audio');
    const failed = () => {
      if (clip !== player) return;
      stop();
      status.textContent = 'Звук недоступен. Попробуйте ещё раз.';
    };
    clip = player;
    state(true);
    try {
      player.addEventListener('ended',() => { if (clip === player) stop(); },{once:true});
      player.addEventListener('error',failed,{once:true});
      player.volume = .58;
      player.src = new URL('./assets/winter-chime.mp3', import.meta.url).href;
      await player.play();
    } catch { failed(); }
  }
  function visibility() { if (document.hidden) stop(); }
  state(false);
  melody.addEventListener('click',toggleSound);
  document.addEventListener('visibilitychange',visibility);
  window.addEventListener('pagehide',stop);
  return () => {
    window.removeEventListener('pagehide',stop);
    document.removeEventListener('visibilitychange',visibility);
    melody.removeEventListener('click',toggleSound);
    stop();
    row.remove();
  };
}

// Small, compositor-only glints radiate from the snowflake. They never intercept a gesture.
function sparkle(trigger) {
  if (matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)').matches || document.hidden) return () => {};
  const bounds = (trigger.querySelector('svg') || trigger).getBoundingClientRect();
  const stars = box('irk-sparkles');
  stars.style.left = (bounds.left + bounds.width/2) + 'px';
  stars.style.top = (bounds.top + bounds.height/2) + 'px';
  for (let i=0;i<13;i++) {
    const dot = document.createElement('i');
    const angle = (i*2*Math.PI/13) + .25;
    const distance = 55 + (i*53 % 76);
    dot.style.setProperty('--dx', (Math.cos(angle)*distance).toFixed(1)+'px');
    dot.style.setProperty('--dy', (Math.sin(angle)*distance).toFixed(1)+'px');
    dot.style.animationDelay = ((i%3)*45)+'ms';
    stars.append(dot);
  }
  document.body.append(stars);
  const timeout = setTimeout(clear,970);
  function clear() { clearTimeout(timeout); stars.remove(); }
  return clear;
}

export function initHoliday(button) {
  disposePrevious?.();
  if (!button) return () => {};
  const theme = document.querySelector('meta[name="theme-color"]');
  const normal = theme?.content;
  const controller = new AbortController();
  const { signal } = controller;
  let active,unmountScene,unmountSnow,stopSparkle,sky;
  function apply(enabled) {
    if (enabled === active) return;
    active = enabled;
    stopSparkle?.(); unmountScene?.(); unmountSnow?.(); sky?.remove();
    stopSparkle = unmountScene = unmountSnow = sky = undefined;
    document.body.dataset.holiday = active ? 'on' : 'off';
    button.setAttribute('aria-pressed', String(active));
    button.setAttribute('aria-label','Новогодний режим');
    button.title = active ? 'Выключить новогодний режим' : 'Включить новогодний режим';
    if (theme) theme.content = active ? '#0a192d' : normal;
    if (active) {
      sky = box('irk-north');
      document.body.prepend(sky);
      unmountScene = mountScene(document.querySelector('.hero-copy'));
      unmountSnow = mountWinterSnow(document);
    }
  }
  button.addEventListener('click',() => {
    apply(!active);
    stopSparkle = sparkle(button);
    try { localStorage.setItem(storage,active ? 'on' : 'off'); } catch { /* Private tab. */ }
  },{signal});
  window.addEventListener('storage',e => {
    if (e.key === storage || e.key === null) apply(getPreference());
  },{signal});
  apply(getPreference());
  const dispose = () => {
    if (disposePrevious !== dispose) return;
    controller.abort();
    stopSparkle?.();
    apply(false);
    delete document.body.dataset.holiday;
    disposePrevious = undefined;
  };
  disposePrevious = dispose;
  return dispose;
}
