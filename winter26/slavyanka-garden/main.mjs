import {readContent, mediaUrl} from './store.mjs';
import {mountPractice} from './practice.mjs?v=atelier2';
import {mountPortfolio} from './portfolio.mjs?v=atelier2';
import {mountMedia, mountReviews} from './media.mjs?v=atelier2';
import {mountCalculator} from './calculator.mjs?v=atelier2';
import {mountLegal} from './legal.mjs';
import {mountSeason} from './season.mjs?v=atelier2';
import {mountProof} from './proof.mjs';

const byId = id => document.getElementById(id);
const nav = byId('primary-nav');
const toggle = byId('menu-toggle');
function setMenu(open) {
  nav.classList.toggle('is-open', open);
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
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

async function showContent(data, previous) {
  const {profile, copy, contact} = data;
  for (const [id, value] of Object.entries({
    lead:profile.lead,
    'cover-role':profile.role, 'contact-title':copy.contactTitle, 'contact-intro':copy.contactIntro,
  })) byId(id).textContent = value || '';
  setDisplayLine(byId('headline'), profile.headline);
  setDisplayLine(byId('accent'), profile.accent);
  document.querySelectorAll('[data-name]').forEach(node => { node.textContent = profile.name; });
  if (profile.name) document.title = profile.name + ' · Проектная практика';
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
  if (/^https:\/\/t\.me\/[A-Za-z0-9_]+\/?$/.test(contact.telegram || '')) {
    byId('contact-action').href = contact.telegram;
    byId('contact-action').hidden = false;
  } else {
    byId('contact-action').hidden = true;
    byId('contact-action').removeAttribute('href');
  }
  const changed = (...keys) => !previous || keys.some(key =>
    JSON.stringify(previous[key]) !== JSON.stringify(data[key]));
  const copyChanged = (...keys) => !previous || keys.some(key => previous.copy[key] !== copy[key]);
  const practiceChanged = !previous || Object.keys({...previous.profile, ...profile}).some(key =>
    /^(about|architecture|interior|landscape)/.test(key) && previous.profile[key] !== profile[key]);
  if (practiceChanged) mountPractice(byId('practice'), data);
  if (changed('projects') || copyChanged('projectsTitle', 'projectsIntro')) mountPortfolio(byId('projects'), data);
  if (changed('rates', 'contact') || copyChanged('calculatorTitle', 'calculatorIntro', 'calculatorPeriod')) {
    mountCalculator(byId('calculator'), data);
  }
  const placeholdersChanged = !data.media?.length && changed('projects');
  if (changed('media') || placeholdersChanged || copyChanged('mediaTitle', 'mediaIntro')) mountMedia(byId('journal'), data);
  if (changed('reviews') || copyChanged('reviewsTitle')) mountReviews(byId('reviews'), data);
  if (changed('legal', 'contact')) mountLegal(byId('legal'), data);
  document.querySelectorAll('main section h2:not(.motion-enter)').forEach(heading => reveal?.observe(heading));
}
// Render the local edition immediately while checking for a published revision.
const seed = await fetch(new URL('./content.json', import.meta.url)).then(response => response.json());
await showContent(seed);
const latest = await readContent();
if (JSON.stringify(latest) !== JSON.stringify(seed)) await showContent(latest, seed);
