import { projectImages, projectHasVideo } from './project-media.mjs?v=atelier5';
import { navigateToProject, projectHref } from './project-link.mjs?v=atelier6';

const categories = new Map([
  ['architecture', 'Архитектура'],
  ['interior', 'Интерьеры'],
  ['landscape', 'Ландшафт'],
  ['other', 'Другое']
]);

const illustratedPaths = new Set(
  ['case-frame.webp', 'case-interior.webp', 'case-timber.webp']
    .map(file => new URL('./assets/' + file, import.meta.url).href)
);

function isIllustration(src) {
  const url = new URL(src);
  url.search = '';
  url.hash = '';
  return illustratedPaths.has(url.href);
}

function safeUrl(value, image = false) {
  if (typeof value !== 'string' || !value.trim()) return '';
  try {
    const url = new URL(value, document.baseURI);
    if (url.username || url.password) return '';
    if (url.protocol === 'https:' || (url.protocol === 'http:' && url.origin === location.origin)) return url.href;
    if (image && url.protocol === 'blob:' && url.origin === location.origin) return url.href;
  } catch { /* An incomplete draft link is skipped. */ }
  return '';
}

export function selectFeaturedProjects(raw) {
  const projects = (Array.isArray(raw) ? raw : []).filter(project => project && typeof project === 'object');
  if (projects.some(project => typeof project.featured === 'boolean')) {
    return projects.filter(project => project.featured === true).slice(0, 3);
  }
  const available = projects.map(project => ({project, hasImage: projectImages(project).length > 0}))
    .sort((a, b) => Number(b.hasImage) - Number(a.hasImage)).map(entry => entry.project);
  const seen = new Set();
  const selected = [];
  for (const project of available) {
    if (seen.has(project.category)) continue;
    seen.add(project.category);
    selected.push(project);
    if (selected.length === 3) return selected;
  }
  return [...selected, ...available.filter(project => !selected.includes(project))].slice(0, 3);
}

function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

function projectLink(project, index, catalog) {
  const link = node('a', 'showcase-project');
  link.href = projectHref(catalog, index) || '#projects';
  link.addEventListener('click', event => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button > 0) return;
    if (navigateToProject(catalog, index)) event.preventDefault();
  });

  const plate = node('span', 'showcase-plate');
  const credits = node('span', 'showcase-credits', 'Иллюстрация');
  const image = node('img');
  image.alt = '';
  image.loading = 'lazy';
  image.decoding = 'async';
  const images = [...new Set(projectImages(project).map(photo => safeUrl(photo.src, true)).filter(Boolean))];
  let position = 0;
  function showNext() {
    const src = images[position++];
    if (!src) {
      credits.hidden = true;
      image.remove();
      if (projectHasVideo(project)) {
        plate.classList.add('showcase-plate--video');
        const label = node('span', 'showcase-video-note', 'Видео проекта');
        plate.append(label);
      }
      return;
    }
    credits.hidden = !isIllustration(src);
    image.src = src;
  }
  image.addEventListener('error', showNext);
  plate.append(image);
  showNext();

  const caption = node('span', 'showcase-caption');
  if (categories.has(project.category)) caption.append(node('span', 'showcase-category', categories.get(project.category)));
  caption.append(node('span', 'showcase-title', typeof project.title === 'string' && project.title.trim() || 'Проект'));
  link.append(plate, caption, credits);
  return link;
}

export function mountShowcase(root, data = {}) {
  if (!root) return;
  const catalog = (Array.isArray(data.projects) ? data.projects : []).filter(project => project && typeof project === 'object');
  const projects = selectFeaturedProjects(catalog);
  root.hidden = !projects.length;
  root.replaceChildren();
  if (!projects.length) return;
  const wrap = node('div', 'wrap showcase-wrap');
  const titleText = data.copy?.featuredTitle ?? 'Избранные проекты';
  const title = node('h2', 'showcase-heading', titleText);
  title.hidden = !titleText.trim();
  title.id = (root.id || 'showcase') + '-title';
  if (title.hidden) {
    root.removeAttribute('aria-labelledby');
    root.setAttribute('aria-label', 'Избранные проекты');
  } else {
    root.removeAttribute('aria-label');
    root.setAttribute('aria-labelledby', title.id);
  }
  const spread = node('div', 'showcase-spread');
  spread.dataset.count = String(projects.length);
  spread.append(...projects.map(project => projectLink(project, catalog.indexOf(project), catalog)));
  wrap.append(title, spread);
  root.append(wrap);
}
