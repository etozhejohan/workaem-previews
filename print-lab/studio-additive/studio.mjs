import { initHoliday } from './holiday.mjs';
import { mountShowcase, openWorkPhoto } from './showcase.mjs';
import { mountCalculatorWhenNeeded } from './calculator-boot.mjs';
import { mountRequestGuide } from './request-guide.mjs';
import { mountMotion } from './motion.mjs';
import { mountStudy } from './study.mjs';
import { mountBrand } from './brand.mjs';
const slug = document.documentElement.dataset.studio;
import { mountTitleMotion } from './title-motion.mjs';
import { mountGearStudyWhenVisible } from './gear-study-boot.mjs';
import { currentPublicFaq, defaultEditorial } from './editorial.mjs';
import { loadPublicContent } from './source.mjs';

const byId = id => document.getElementById(id);
const make = (tag, className, value) => {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (value) el.textContent = value;
  return el;
};
const drawings = [
  '<path d="m3 8 9-5 9 5-9 5zM3 12l9 5 9-5M3 16l9 5 9-5"/>',
  '<path d="m5 7 3-4h8l3 4-7 14zM5 7h14m-11-4 4 18 4-18"/>',
  '<path d="m3 8 9-5 9 5-9 5zM3 8v9l9 5 9-5V8m-9 5v9"/>',
  '<path d="M3 8V3h5m8 0h5v5M3 16v5h5m8 0h5v-5M7 12l5-3 5 3-5 3z"/>'
];
function technologyIcon(i) {
  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  icon.setAttribute('viewBox','0 0 24 24');
  icon.setAttribute('aria-hidden','true');
  icon.setAttribute('fill','none');
  icon.setAttribute('stroke','currentColor');
  icon.setAttribute('stroke-width','1.5');
  icon.setAttribute('stroke-linejoin','round');
  icon.innerHTML = drawings[i];
  return icon;
}

function setupMenu() {
  const nav = byId('navigation'), button = byId('menu-button');
  const narrow = matchMedia('(max-width: 800px)');
  function setOpen(open) {
    nav.classList.toggle('is-open',open);
    button.setAttribute('aria-expanded',String(open));
    button.setAttribute('aria-label',open ? 'Закрыть меню' : 'Открыть меню');
  }
  button.addEventListener('click', () => {
    const open = button.getAttribute('aria-expanded') !== 'true';
    setOpen(open);
    if (open) nav.querySelector('a').focus();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) { setOpen(false); button.focus(); }
  });
  document.addEventListener('click', e => {
    if (!nav.contains(e.target) && !button.contains(e.target)) setOpen(false);
  });
  nav.addEventListener('click', e => {
    if (!e.target.closest('a') || !nav.classList.contains('is-open')) return;
    setOpen(false);
    const heading = document.querySelector(e.target.closest('a').hash + ' h2');
    if (heading) { heading.tabIndex = -1; heading.focus({preventScroll:true}); }
  });
  narrow.addEventListener('change', () => setOpen(false));
}

function renderServices(services) {
  const body = byId('services-body'), shortcuts = byId('service-shortcuts');
  services.forEach((service,i) => {
    const row = make('details','service-row');
    row.id = 'service-' + i;
    const summary = make('summary');
    const rate = /^(От [\d\s]+₽)\.\s*/i.exec(service.description);
    summary.append(make('strong','service-title',service.title));
    if (rate) summary.append(make('span','service-price',rate[1]));
    const plus = make('i','service-plus'); plus.setAttribute('aria-hidden','true'); summary.append(plus);
    row.append(summary,make('p','',rate ? service.description.slice(rate[0].length) : service.description));
    body.append(row);
    if (i < drawings.length) {
      const link = make('a','tech-item'); link.href = '#' + row.id;
      link.append(technologyIcon(i),make('span','',service.title));
      link.addEventListener('click', () => { row.open = true; });
      shortcuts.append(link);
    }
  });
  byId('services').hidden = !services.length;
  shortcuts.parentElement.hidden = !services.length;
}

function renderHero(hero, works) {
  byId('hero-title-main').textContent = hero.title;
  byId('hero-accent').textContent = hero.accent;
  byId('hero-description').textContent = hero.description;
  const photo = byId('hero-photo');
  const modePhoto = byId('photo-mode');
  const figure = photo.closest('figure');
  if (!hero.image) { figure.hidden = true; return; }
  const source = new URL(hero.image,document.baseURI).href;
  photo.src = source;
  photo.alt = hero.caption || 'Деталь';
  byId('specimen-name').textContent = photo.alt;
  const link = byId('case-link');
  const item = works.find(work => work.image && new URL(work.image, document.baseURI).href === source);
  link.hidden = !item;
  if (item) link.addEventListener('click', event => { if (openWorkPhoto(item.image, link)) event.preventDefault(); });
}

function renderContact(contact, legal) {
  const map = new URL('https://yandex.ru/maps/');
  map.searchParams.set('text',contact.address);
  const entries = [
    ['Адрес',contact.address,contact.address && map.href],
    ['Телефон',contact.phone,contact.phone && 'tel:' + contact.phone.replace(/[^+\d]/g,'')],
    ['Почта',legal.email,legal.email && 'mailto:' + legal.email],
    ['Telegram',contact.telegram && '@' + new URL(contact.telegram).pathname.slice(1),contact.telegram],
    ['Проекты',contact.channel && 'Канал мастерской',contact.channel],
    ['Отзывы',contact.reviewsUrl && 'Прочитать отзывы о мастерской',contact.reviewsUrl],
    ['Посещение',contact.hours]
  ];
  for (const [label,value,href] of entries) {
    if (!value) continue;
    const group = make('div'), item = make(href ? 'a' : 'span','',value);
    if (href) {
      item.href = href;
      if (href.startsWith('https:')) { item.target = '_blank'; item.rel = 'noopener noreferrer'; }
    }
    group.append(make('small','',label),item); byId('contact-details').append(group);
  }
  if (contact.telegram) byId('contact-btn').href = contact.telegram;
  else byId('contact-btn').hidden = true;
}

async function start() {
  setupMenu();
  initHoliday(document.querySelector('[data-holiday-toggle]'));
  let catalogNotice;
  window.addEventListener('vaske:content-fallback', event => {
    catalogNotice = make('aside','catalog-notice',event.detail.message);
    catalogNotice.setAttribute('role','status');
    byId('main').before(catalogNotice);
  });
  window.addEventListener('vaske:live-available', () => {
    if (!catalogNotice) return;
    const url = new URL(location.href);
    url.searchParams.set('catalog','live');
    const link = make('a','','Открыть актуальные данные в новой вкладке');
    link.href = url.href;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    catalogNotice.append(' ',link);
  });
  const demo = new URLSearchParams(location.search).get('demo') === '1';
  const content = demo ? await (await import('./demo-admin.mjs')).loadDemoContent() : await loadPublicContent();
  const copy = {...defaultEditorial,...content.editorial};
  for (const field of document.querySelectorAll('[data-copy]')) field.textContent = copy[field.dataset.copy] || '';
  for (const brand of document.querySelectorAll('[data-brand]')) brand.textContent = content.brand;
  document.title = demo ? content.brand + ' — 3D-печать' : content.pageTitle;
  renderHero(content.hero,content.works);
  const hero = document.querySelector('.hero');
  const releaseHeroMotion = mountStudy(document.querySelector('.specimen'),slug);
  const releaseTitleMotion = mountTitleMotion(hero);
  renderServices(content.services);
  const releaseGearStudy = mountGearStudyWhenVisible(document.querySelector('.gear-study'));
  window.addEventListener('pagehide',event => {
    if (!event.persisted) { releaseHeroMotion(); releaseTitleMotion(); releaseGearStudy(); }
  });
  renderContact(content.contact,content.legal);
  mountShowcase({...content, faq: currentPublicFaq(content.faq)});
  byId('media').hidden = !content.media?.length;
  mountBrand(content);
  mountCalculatorWhenNeeded(byId('calculator-body'),content);
  mountRequestGuide(byId('request-guide'),content);
  mountMotion(document);
  for (const button of document.querySelectorAll('[data-legal]')) {
    button.addEventListener('click',async () => {
      try {
        const {mountLegal} = await import('./legal.mjs');
        if (!byId('legal-root').querySelector('dialog[open]')) mountLegal(byId('legal-root'),content,button.dataset.legal);
      } catch {
        const error = byId('startup-error');
        error.hidden = false;
        error.textContent = 'Документ временно недоступен. Повторите попытку или напишите мастерской.';
      }
    });
  }
  if (demo) {
    const banner = make('aside','demo-preview');
    banner.append(make('span','','Предпросмотр ваших правок'));
    const link = make('a','','Вернуться в редактор'); link.href = './admin.html?demo=1';
    banner.append(link);
    document.body.prepend(banner);
  }
}
start().catch(() => {
  const note = byId('startup-error');
  note.textContent = 'Не удалось загрузить содержимое мастерской. Обновите страницу или свяжитесь с мастером в разделе контактов.';
  note.hidden = false;
});
