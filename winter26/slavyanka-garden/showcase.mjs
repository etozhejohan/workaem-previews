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

function imageSources(project) {
  const frames = Array.isArray(project.frames) ? project.frames.filter(frame => frame?.src) : [];
  const views = frames.filter(frame => frame.kind !== 'plan');
  const plans = frames.filter(frame => frame.kind === 'plan');
  return [project.cover, ...views.map(frame => frame.src), ...plans.map(frame => frame.src)]
    .filter(src => typeof src === 'string' && src.trim());
}

export function selectFeaturedProjects(raw) {
  const projects = (Array.isArray(raw) ? raw : []).filter(project => project && typeof project === 'object');
  if (projects.some(project => typeof project.featured === 'boolean')) {
    return projects.filter(project => project.featured === true).slice(0, 3);
  }
  const available = [...projects].sort((a, b) => Number(Boolean(imageSources(b).length)) - Number(Boolean(imageSources(a).length)));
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

function projectLink(project, index) {
  const link = node('a', 'showcase-project');
  link.href = '#projects';
  link.addEventListener('click', event => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button > 0) return;
    if (document.getElementById('project-detail')) event.preventDefault();
    document.dispatchEvent(new CustomEvent('studio:project', {
      detail: { source: safeUrl(project.source), index }
    }));
  });

  const plate = node('span', 'showcase-plate');
  const credits = node('span', 'showcase-credits', 'Иллюстрация');
  const image = node('img');
  image.alt = '';
  image.loading = 'lazy';
  image.decoding = 'async';
  const images = [...new Set(imageSources(project).map(src => safeUrl(src, true)).filter(Boolean))];
  let position = 0;
  function showNext() {
    const src = images[position++];
    if (!src) {
      credits.hidden = true;
      image.remove();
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
  spread.append(...projects.map(project => projectLink(project, catalog.indexOf(project))));
  wrap.append(title, spread);
  root.append(wrap);
}
