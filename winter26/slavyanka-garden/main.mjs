import {readContent, mediaUrl, isDemo} from './store.mjs?v=atelier5';
import {previewMode, readDraftPreview} from './draft-preview.mjs?v=atelier6';
import {mountShowcase} from './showcase.mjs?v=atelier7';
import {mountProjectLinks} from './project-link.mjs?v=atelier7';
import {telegramProfile} from './contact.mjs';
import {mountPractice} from './practice.mjs?v=atelier7';
import {mountPortfolio} from './portfolio.mjs?v=atelier8';
import {mountMedia, mountReviews} from './media.mjs?v=atelier5';
import {mountCalculator} from './calculator.mjs?v=atelier8';
import {createInquiry} from './inquiry.mjs?v=atelier8';
import {mountLegal} from './legal.mjs?v=atelier8';
import {mountSeason} from './season.mjs?v=atelier7';
import {mountProof} from './proof.mjs?v=atelier7';

const byId = id => document.getElementById(id);
const studio = document.body.hasAttribute('data-studio');
if (studio) {
  byId('main').addEventListener('load', event => {
    if (event.target.matches?.('.pr-cover img, .showcase-plate img')) event.target.classList.add('is-developed');
  }, true);
}
const starter = studio && !previewMode && new URLSearchParams(location.search).get('edition') === 'start';
if (starter) {
  for (const link of document.querySelectorAll('[data-label="navPractice"], [data-label="navCalculator"]')) link.hidden = true;
  const discuss = document.querySelector('[data-label="heroSecondaryAction"]');
  discuss.href = 'contact.html?edition=start';
  discuss.textContent = 'Обсудить проект';
  for (const link of document.querySelectorAll('a[href$=".html"]')) {
    if (['studio.html', 'projects.html', 'contact.html'].includes(link.getAttribute('href'))) link.search = '?edition=start';
  }
}
if (previewMode) {
  document.documentElement.classList.add('draft-view');
  byId('draft-notice').hidden = false;
  byId('return-to-editor').addEventListener('click', () => {
    if (window.opener && !window.opener.closed) {
      window.opener.focus();
      window.close();
    } else {
      location.replace(isDemo ? 'admin.html?demo=1' : 'admin.html');
    }
  });
}
const nav = byId('primary-nav');
const toggle = byId('menu-toggle');
const labels = [...document.querySelectorAll('[data-label]')].map(element => ({
  element, key: element.dataset.label, fallback: element.textContent,
}));
function setMenu(open) {
  nav.classList.toggle('is-open', open);
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
}
const navTargets = new Map([
  ['featured', 'projects'], ['practice', 'practice'], ['projects', 'projects'],
  ['calculator', 'calculator'], ['contact', 'contact'],
]);
function updateNavLocation() {
  const marker = Math.max(byId('top').offsetHeight + 8, innerHeight * .24);
  let current;
  for (const [section, key] of navTargets) {
    const bounds = byId(section).getBoundingClientRect();
    if (bounds.top <= marker && marker < bounds.bottom) current = key;
  }
  for (const link of nav.querySelectorAll('a[href^="#"]')) {
    if (link.hash.slice(1) === current) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}
if (!studio && 'IntersectionObserver' in window) {
  const trackSection = new IntersectionObserver(updateNavLocation, {rootMargin:'-23% 0px -75% 0px'});
  for (const section of navTargets.keys()) trackSection.observe(byId(section));
}
toggle.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') === 'false'));
nav.addEventListener('click', () => setMenu(false));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
    setMenu(false);
    toggle.focus();
  }
});
mountSeason(byId('season'));
mountProof(byId('proof-stage'));

function setDisplayLine(node, value) {
  const text = value || '';
  if (node.textContent === text) return;
  const punctuation = text.match(/[.!?…]+$/u);
  if (!punctuation) {
    node.textContent = text;
    return;
  }
  const stop = document.createElement('span');
  stop.className = 'ink-stop';
  stop.textContent = punctuation[0];
  node.replaceChildren(text.slice(0, -stop.textContent.length), stop);
}

const reveal = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    entry.target.classList.add('motion-enter');
    reveal.unobserve(entry.target);
  }
}, {threshold: .2}) : null;

async function showContent(data, pageModules) {
  if (starter) {
    data = {...data, copy:{...data.copy, showPracticePage:false, showEstimatePage:false,
      navPractice:'', navCalculator:'', heroSecondaryAction:'Обсудить проект'}};
  }
  const {profile, copy, contact} = data;
  for (const {element, key, fallback} of labels) {
    const text = copy[key] ?? fallback;
    element.textContent = text;
    element.hidden = !text.trim();
  }
  for (const [id, value] of Object.entries({
    lead:profile.lead,
    'cover-role':profile.role, 'contact-title':copy.contactTitle, 'contact-intro':copy.contactIntro,
  })) byId(id).textContent = value || '';
  setDisplayLine(byId('headline'), profile.headline);
  setDisplayLine(byId('accent'), profile.accent);
  document.querySelectorAll('[data-name]').forEach(node => { node.textContent = profile.name; });
  document.title = profile.name ? profile.name + ' · Проектная практика' : 'Проектная практика';
  const wordmark = document.querySelector('.wordmark');
  wordmark.setAttribute('aria-label', profile.name ? profile.name + ', на главную' : 'На главную');
  const logo = wordmark.querySelector('img');
  const logoUrl = await mediaUrl(profile.brandLogo ?? 'assets/favicon.svg?v=atelier2');
  logo.hidden = !logoUrl;
  if (logoUrl) logo.src = logoUrl;
  else logo.removeAttribute('src');
  const cover = byId('cover-photo');
  const coverUrl = await mediaUrl(profile.heroImage);
  byId('cover-picture').hidden = !coverUrl;
  const mobileCover = byId('mobile-cover');
  if (profile.heroImage === 'assets/hero.webp') mobileCover.srcset = 'assets/hero-small.webp';
  else mobileCover.removeAttribute('srcset');
  if (coverUrl) cover.src = coverUrl;
  else cover.removeAttribute('src');
  cover.alt = profile.heroAlt || '';
  byId('cover-caption').textContent = profile.heroCaption ?? '';
  byId('cover-caption').parentElement.hidden = !(coverUrl && profile.heroCaption);
  const telegram = telegramProfile(contact.telegram);
  if (telegram && byId('contact-action').textContent.trim()) {
    byId('contact-action').href = telegram;
    byId('contact-action').hidden = false;
  } else {
    byId('contact-action').hidden = true;
    byId('contact-action').removeAttribute('href');
  }
  byId('contact').hidden = false;
  const featured = byId('featured');
  mountShowcase(featured, data);
  document.querySelector('[data-label="heroPrimaryAction"]').href = studio ? 'projects.html' : featured.hidden ? '#projects' : '#featured';
  mountPractice(byId('practice'), data);
  mountPortfolio(byId('projects'), data);
  const inquiry = studio ? createInquiry() : null;
  mountCalculator(byId('calculator'), data, copy.showEstimatePage === false ? null : inquiry);
  if (!studio || data.media?.length) mountMedia(byId('journal'), data);
  mountReviews(byId('reviews'), data);
  if (studio) {
    const [{mountStudio}, {mountPracticePage}, {mountContactPage}, {mountSelection}] = pageModules;
    mountPracticePage(byId('practice'), data);
    mountContactPage(byId('contact'), data);
    mountSelection(data, {previewMode, isDemo, inquiry, closeMenu: () => setMenu(false)});
    byId('journal').hidden = !data.media?.length;
    mountStudio(data, () => setMenu(false));
  }
  // Read a legal fragment only after the router has selected the initial page.
  mountLegal(byId('legal'), data);
  mountProjectLinks(data.projects);
  if (!studio) updateNavLocation();
  document.querySelectorAll('main section h2:not(.motion-enter), .showcase-project').forEach(element => reveal?.observe(element));
}
const editionStatus = byId('edition-status');
const retry = byId('edition-retry');
let loading = false;
async function loadEdition() {
  if (loading) return;
  loading = true;
  retry.hidden = true;
  byId('edition-message').textContent = previewMode ? 'Открываем черновик…' : 'Загружаем проекты и тарифы…';
  const timer = setTimeout(() => { editionStatus.hidden = false; }, 700);
  try {
    const [data, pageModules] = await Promise.all([
      previewMode ? readDraftPreview() : readContent(),
      studio && Promise.all([
        import('./studio-router.mjs?v=atelier7'), import('./practice-page.mjs?v=atelier7'),
        import('./contact-page.mjs?v=atelier7'), import('./selection.mjs?v=atelier8'),
      ]),
    ]);
    await showContent(data, pageModules);
    document.documentElement.classList.remove('edition-unavailable');
    editionStatus.hidden = true;
    const section = document.getElementById(location.hash.slice(1));
    const restoredProject = section?.id === 'calculator' && section.querySelector('.mc-project-reference:focus');
    if (section && !restoredProject && (section.tagName === 'SECTION' || section.id === 'project-detail')) {
      section.scrollIntoView({behavior: 'instant'});
    }
  } catch (error) {
    document.documentElement.classList.add('edition-unavailable');
    document.title = 'Не удалось загрузить сайт';
    setMenu(false);
    editionStatus.hidden = false;
    byId('edition-message').textContent = previewMode
      ? error?.message || 'Откройте предпросмотр заново из редактора.'
      : 'Не удалось загрузить опубликованные проекты и тарифы.';
    retry.hidden = false;
  } finally {
    clearTimeout(timer);
    loading = false;
  }
}
retry.addEventListener('click', loadEdition);
window.addEventListener('online', () => { if (!retry.hidden) loadEdition(); });
await loadEdition();
