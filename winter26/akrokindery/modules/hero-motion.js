import { initFlightStage } from './flight-stage.js?v=blond';
import { heroVideoUrl } from '../store.js?v=dojo1';
import { initCoachReel } from './coach-reel.js?v=dojo1';
import { openViewer } from './media.js?v=dojo1';

const motionKey = 'akrokindery:motion';

export function initHeroMotion(stage) {
  const root = document.documentElement;
  const frame = stage.querySelector('.hero-photo');
  const reel = initCoachReel(stage);
  const flight = stage.querySelector('.hero-flight');
  const video = stage.querySelector('video');
  const controls = stage.querySelector('.hero-director');
  const credit = controls.querySelector('.hero-film-credit');
  const buttons = controls.querySelectorAll('[data-scene]');
  const pause = controls.querySelector('.hero-motion-toggle');
  const speed = controls.querySelector('.hero-speed');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const connection = navigator.connection;
  const manual = document.createElement('button');
  manual.type = 'button';
  manual.className = 'hero-native-play';
  manual.hidden = true;
  manual.setAttribute('aria-haspopup', 'dialog');
  manual.textContent = 'Смотреть видео';
  credit.after(manual);
  let userPaused = false;
  try { userPaused = localStorage.getItem(motionKey) === 'paused'; } catch { /* Optional preference */ }
  let scene = 'frame';
  let inView = true;
  let mountedFlight = false;
  let userSelected = false;
  let failedURL = '';
  let blockedURL = '';
  let filmURL = '';
  let filmCredit = '';
  let playedFrame = false;

  function showCredit() {
    credit.textContent = filmCredit;
    credit.hidden = !filmCredit || !filmURL;
    credit.classList.toggle('credit-muted',scene !== 'frame' || !playedFrame);
  }
  function playback() {
    const running = inView && !document.hidden && root.dataset.motion !== 'paused';
    const nativeFilm = Boolean(filmURL && filmURL !== failedURL);
    const manualOnly = connection?.saveData || root.dataset.motion === 'paused' || blockedURL === filmURL;
    manual.hidden = scene !== 'frame' || !nativeFilm || !manualOnly;
    speed.hidden = scene === 'frame' && (!nativeFilm || manualOnly);
    speed.disabled = root.dataset.motion === 'paused';
    stage.classList.toggle('hero-resting', !running);
    if (!running || scene !== 'frame' || !nativeFilm || manualOnly) {
      video.pause();
      return;
    }
    if (video.src !== filmURL) video.src = filmURL;
    if (video.paused) {
      const requestedURL = filmURL;
      video.play().catch(error => {
        if (error.name === 'AbortError' || requestedURL !== filmURL) return;
        blockedURL = requestedURL;
        playback();
      });
    }
  }
  manual.addEventListener('click', () => {
    const poster = stage.querySelector('#hero-image');
    const card = { type: 'video', title: 'Видео с тренировки', description: filmCredit };
    openViewer(card, filmURL, poster.hidden ? '' : poster.src, manual, true);
  });
  function showScene(next) {
    if (next === 'flight' && !mountedFlight) {
      mountedFlight = Boolean(initFlightStage(flight));
      if (!mountedFlight) {
        const switcher = controls.querySelector('[data-scene="flight"]');
        if (switcher === document.activeElement) controls.querySelector('[data-scene="frame"]').focus({preventScroll:true});
        switcher.hidden = true;
        next = 'frame';
      }
    }
    const changed = stage.dataset.scene !== next;
    scene = next;
    stage.dataset.scene = next;
    flight.hidden = next !== 'flight';
    frame.setAttribute('aria-hidden',String(next !== 'frame'));
    reel.show(next === 'frame' && (!filmURL || filmURL === failedURL));
    for (const button of buttons) button.setAttribute('aria-pressed',String(button.dataset.scene === next));
    if (changed && root.dataset.motion !== 'paused') {
      (next === 'flight' ? flight : frame).animate?.(
        [{opacity:.2,transform:'translateX(9px)'},{opacity:1,transform:'none'}],
        {duration:420,easing:'cubic-bezier(.16,.76,.24,1)'}
      );
    }
    showCredit();
    playback();
  }
  function syncMotion() {
    const paused = userPaused || reduced.matches;
    root.dataset.motion = paused ? 'paused' : 'active';
    const label = reduced.matches ? 'Движение отключено в настройках устройства'
      : paused ? 'Включить анимацию сайта' : 'Приостановить анимацию сайта';
    pause.disabled = reduced.matches;
    pause.setAttribute('aria-label',label);
    pause.title = label;
    pause.dataset.paused = String(paused);
    document.dispatchEvent(new CustomEvent('akro:motion',{detail:{paused}}));
    playback();
  }
  pause.addEventListener('click',() => {
    userPaused = !userPaused;
    try { localStorage.setItem(motionKey,userPaused ? 'paused' : 'active'); } catch { /* Optional preference */ }
    syncMotion();
  });
  speed.addEventListener('click',() => {
    const slow = speed.getAttribute('aria-pressed') !== 'true';
    const rate = slow ? .5 : 1;
    speed.setAttribute('aria-pressed',String(slow));
    speed.title = slow ? 'Вернуть обычную скорость' : 'Замедлить вдвое';
    video.playbackRate = rate;
    video.defaultPlaybackRate = rate;
    flight.dataset.playbackRate = String(rate);
    flight.dispatchEvent(new CustomEvent('akro:rate',{detail:{rate}}));
  });
  for (const button of buttons) button.addEventListener('click',() => {
    userSelected = true;
    showScene(button.dataset.scene);
  });
  video.addEventListener('playing',() => {
    if (video.currentSrc !== filmURL) return;
    playedFrame = true;
    stage.classList.add('hero-has-film');
    showCredit();
  });
  video.addEventListener('error',() => {
    if (!filmURL || video.currentSrc !== filmURL) return;
    failedURL = filmURL;
    playedFrame = false;
    stage.classList.remove('hero-has-film');
    showScene(scene);
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      playback();
    }).observe(stage);
  }
  document.addEventListener('visibilitychange',playback);
  connection?.addEventListener?.('change', playback);
  reduced.addEventListener('change',syncMotion);
  syncMotion();
  controls.hidden = false;
  if (new URLSearchParams(location.search).get('scene') === 'flight') {
    userSelected = true;
    showScene('flight');
  }
  return function setHeroMedia(hero, coverage) {
    reel.update(hero, coverage);
    const nextURL = heroVideoUrl(hero.video);
    if (nextURL !== filmURL) {
      filmURL = nextURL;
      failedURL = '';
      blockedURL = '';
      playedFrame = false;
      stage.classList.remove('hero-has-film');
      video.pause();
      if (video.hasAttribute('src')) {
        video.removeAttribute('src');
        video.load();
      }
    }
    filmCredit = typeof hero.videoCredit === 'string' ? hero.videoCredit.trim() : '';
    showScene(userSelected ? scene : 'frame');
  };
}
