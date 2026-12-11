import { telegramPostUrl } from './coverage.js?v=dojo1';
import { openFilmViewer } from './film-viewer.js?v=dojo1';

// Each cover belongs to this exact public post and stays paired with it when the owner reorders the list.
const covers = new Map([
  ['https://t.me/kinderflip_kzn/281', ['assets/training-281.webp', 'Спортсмен в прыжке над синим ковром.']],
  ['https://t.me/kinderflip_kzn/280', ['assets/training-280.webp', 'Кадр с акробатической дорожки в зале.']],
  ['https://t.me/kinderflip_kzn/286', ['assets/training-286.jpg', 'Упражнение общей физической подготовки в зале.']],
  ['https://t.me/kinderflip_kzn/279', ['assets/training-279.webp', 'Кадр у края дорожки в зале.']],
]);
const defaultCover = new URL('assets/training-281.webp', document.baseURI).href;

function coverURL(value) {
  if (!value) return '';
  try {
    const url = new URL(value, document.baseURI);
    return ['https:', 'http:'].includes(url.protocol) ? url.href : '';
  } catch { return ''; }
}

export function initCoachReel(stage) {
  const panel = stage.querySelector('.hero-reel');
  const image = stage.querySelector('#hero-image');
  const name = panel.querySelector('.reel-title');
  const count = panel.querySelector('.reel-count');
  const switcher = panel.querySelector('.reel-switcher');
  const play = panel.querySelector('.reel-play');
  let items = [];
  let index = 0;
  let hero = {};
  let visible = false;

  function paint() {
    const item = items[index];
    panel.hidden = !visible || !item;
    stage.classList.toggle('has-coach-reel', !panel.hidden);
    const selectedCover = coverURL(hero.image);
    let src = selectedCover;
    let alt = hero.imageAlt || '';
    if (!panel.hidden) {
      name.textContent = item.title;
      play.setAttribute('aria-label', 'Смотреть видео «' + item.title + '» в плеере Telegram');
      count.textContent = (index + 1) + ' / ' + items.length;
      switcher.hidden = items.length < 2;
      if (!src || src === defaultCover) {
        const cover = covers.get(item.url);
        src = coverURL(cover?.[0]);
        alt = cover?.[1] || '';
      }
    }
    image.hidden = !src;
    stage.classList.toggle('reel-no-cover', !panel.hidden && !src);
    if (src && image.src !== src) image.src = src;
    image.alt = alt;
  }
  function step(delta) {
    index = (index + delta + items.length) % items.length;
    paint();
    if (document.documentElement.dataset.motion !== 'paused') {
      name.animate?.([{opacity:0,translate:'0 4px'}, {opacity:1,translate:'0 0'}], {duration:240});
    }
  }
  panel.querySelector('.reel-prev').addEventListener('click', () => step(-1));
  panel.querySelector('.reel-next').addEventListener('click', () => step(1));
  play.addEventListener('click', () => openFilmViewer(items[index], play));

  return {
    update(nextHero, coverage) {
      const previousURL = items[index]?.url;
      hero = nextHero;
      const unique = new Map();
      for (const entry of Array.isArray(coverage) ? coverage : []) {
        const url = telegramPostUrl(entry?.url);
        const title = typeof entry?.title === 'string' ? entry.title.trim() : '';
        if (url && title && !unique.has(url)) unique.set(url, {url, title});
      }
      items = Array.from(unique.values());
      index = Math.max(0, items.findIndex(item => item.url === previousURL));
    },
    show(active) {
      visible = active;
      paint();
    },
  };
}
