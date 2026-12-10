import {readContent, mediaUrl} from './store.mjs';
import {mountPractice} from './practice.mjs';
import {mountPortfolio} from './portfolio.mjs';
import {mountMedia, mountReviews} from './media.mjs';
import {mountCalculator} from './calculator.mjs';
import {mountLegal} from './legal.mjs';
import {mountSeason} from './season.mjs';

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

async function showContent(data, previous) {
  const {profile, copy, contact} = data;
  for (const [id, value] of Object.entries({
    headline:profile.headline, accent:profile.accent, lead:profile.lead,
    'cover-role':profile.role, 'contact-title':copy.contactTitle, 'contact-intro':copy.contactIntro,
  })) byId(id).textContent = value || '';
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
  if (changed('profile')) mountPractice(byId('practice'), data);
  if (changed('projects', 'copy')) mountPortfolio(byId('projects'), data);
  if (changed('rates', 'contact', 'copy')) mountCalculator(byId('calculator'), data);
  if (changed('media', 'copy')) mountMedia(byId('journal'), data);
  if (changed('reviews', 'copy')) mountReviews(byId('reviews'), data);
  if (changed('legal', 'contact')) mountLegal(byId('legal'), data);
}
// Render the local edition immediately while checking for a published revision.
const seed = await fetch(new URL('./content.json', import.meta.url)).then(response => response.json());
await showContent(seed);
const latest = await readContent();
if (JSON.stringify(latest) !== JSON.stringify(seed)) await showContent(latest, seed);
