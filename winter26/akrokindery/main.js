import { defaults } from './data.js?v=flight2';
import { loadContent } from './store.js?v=flight2';
import { mountPrograms } from './modules/programs.js';
import { mountSchedule } from './modules/schedule.js?v=flight2';
import { mountCalculator } from './modules/calculator.js?v=flight2';
import { mountMedia } from './modules/media.js?v=flight2';
import { mountCoach, mountReviews, mountFaq } from './modules/details.js';
import { mountLegal } from './modules/legal.js?v=flight2';
import { initSeason } from './modules/season.js?v=flight2';
import { initBrief } from './modules/brief.js';
import { readEditorPreview } from './modules/preview.js?v=flight2';
import { initHeroMotion } from './modules/hero-motion.js?v=blond';
import { observePageMotion } from './modules/page-motion.js';

const byId = id => document.getElementById(id);
function setText(id, value) {
  const el = byId(id);
  el.textContent = value || '';
  el.hidden = !value;
}
function setWebLink(el, value) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password) throw new Error();
    el.href = url.href;
    el.hidden = false;
  } catch {
    el.removeAttribute('href');
    el.hidden = true;
  }
}
function heroImageURL(value) {
  try {
    if (!value) return null;
    const url = new URL(value, document.baseURI);
    return ['https:','http:'].includes(url.protocol) ? url : null;
  } catch {
    return null;
  }
}
function render(data) {
  const { hero, contact, branding = {} } = data;
  if (branding.name) {
    document.querySelectorAll('.brand span').forEach(el => {el.textContent = branding.name.toLocaleUpperCase('ru');});
    document.querySelector('.mast .brand').setAttribute('aria-label', branding.name + ', в начало');
  }
  for (const [id, value] of Object.entries({
    'hero-first':hero.title, 'hero-accent':hero.accent, 'hero-kicker':hero.eyebrow,
    'hero-desc':hero.description, 'hero-cta':hero.cta, 'contact-address':contact.address,
    'contact-phone':contact.phone, 'short-address':branding.shortAddress ?? contact.city,
    'hero-disciplines':branding.disciplines ?? 'Акробатика и ОФП',
    'hero-format':branding.format ?? 'Индивидуальный формат',
    'visit-head':branding.contactTitle ?? 'Увидимся в зале.',
  })) setText(id,value);
  const image = byId('hero-image');
  const source = heroImageURL(hero.image);
  if (source) {
    if (image.src !== source.href) image.src = source.href;
    image.alt = hero.imageAlt || '';
    image.hidden = false;
  } else image.hidden = true;
  const phone = byId('contact-phone');
  phone.href = 'tel:' + (contact.phone || '').replace(/[^\d+]/g,'');
  document.querySelectorAll('[data-channel]').forEach(el => setWebLink(el,contact.channelUrl));
  document.querySelectorAll('[data-coach-link]').forEach(el => setWebLink(el,contact.telegramUrl));
  if (branding.mapUrl !== undefined) setWebLink(byId('map-url'),branding.mapUrl);
  if (branding.mapLabel) byId('map-url').textContent = branding.mapLabel;
  if (branding.contactCta) document.querySelector('.visit [data-brief]').textContent = branding.contactCta;
  for (const [id, mount] of [
    ['programs',mountPrograms],['coach',mountCoach],['schedule',mountSchedule],
    ['calculator',mountCalculator],['media',mountMedia],['reviews',mountReviews],
    ['faq',mountFaq],['legal',mountLegal],
  ]) mount(byId(id),data);
  initBrief(document.querySelectorAll('[data-brief]'),data);
  observePageMotion();
}

const menu = byId('main-nav');
const toggle = byId('menu-toggle');
function toggleMenu(open) {
  menu.classList.toggle('open',open);
  toggle.setAttribute('aria-expanded',String(open));
  toggle.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
}
toggle.addEventListener('click',() => toggleMenu(toggle.getAttribute('aria-expanded') !== 'true'));
menu.addEventListener('click',() => toggleMenu(false));
document.addEventListener('keydown',event => {
  if (event.key === 'Escape' && menu.classList.contains('open')) {
    toggleMenu(false);
    toggle.focus();
  }
});
document.addEventListener('pointerdown', event => {
  if (menu.classList.contains('open') && !event.target.closest('.mast')) toggleMenu(false);
});
matchMedia('(min-width:761px)').addEventListener('change',() => toggleMenu(false));
const setHeroMedia = initHeroMotion(document.querySelector('.hero-stage'));
initSeason(document.querySelector('.season-toggle'));
const preview = readEditorPreview();
if (preview) {
  render(preview);
  setHeroMedia(preview.hero);
} else {
  render(defaults);
  const published = await loadContent();
  if (JSON.stringify(published) !== JSON.stringify(defaults)) render(published);
  setHeroMedia(published.hero);
}
const legacyTarget = {'#work':'programs','#services':'calculator','#brief':'contact'}[location.hash];
if (legacyTarget) byId(legacyTarget).scrollIntoView();
