import { defaults } from './data.js?v=dojo1';
import { loadContent } from './store.js?v=dojo1';
import { mountPrograms } from './modules/programs.js?v=coachfilms';
import { mountSchedule } from './modules/schedule.js?v=coachfilms';
import { mountCalculator } from './modules/calculator.js?v=dojo1';
import { mountMedia } from './modules/media.js?v=dojo1';
import { mountCoach, mountReviews, mountFaq } from './modules/details.js';
import { mountLegal } from './modules/legal.js?v=dojo1';
import { initSeason } from './modules/season.js?v=flight2';
import { initBrief } from './modules/brief.js?v=coachfilms';
import { readEditorPreview } from './modules/preview.js?v=dojo1';
import { initHeroMotion } from './modules/hero-motion.js?v=dojo1';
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
  setHeroMedia(hero, data.coverage);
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
} else {
  render(defaults);
  const published = await loadContent();
  if (JSON.stringify(published) !== JSON.stringify(defaults)) render(published);
}
const legacyTarget = {'#work':'programs','#services':'calculator','#brief':'contact'}[location.hash];
if (legacyTarget) byId(legacyTarget).scrollIntoView();
