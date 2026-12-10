function cleanText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function node(tag, className, value) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (value) element.textContent = value;
  return element;
}

function webUrl(value) {
  const source = cleanText(value);
  if (!source) return '';
  try {
    const url = new URL(source, document.baseURI);
    if (['https:', 'http:'].includes(url.protocol) && !url.username && !url.password) return url.href;
  } catch {
    return '';
  }
  return '';
}

function prepare(container, hasContent, className) {
  if (!container) return;
  container.replaceChildren();
  container.classList.add('akd-section', className);
  container.hidden = !hasContent;
  if (!hasContent) return;
  const inner = node('div', 'akd-inner');
  container.append(inner);
  return inner;
}

function sectionHeading(inner, id, settings, fallback) {
  const heading = node('h2', 'akd-heading', cleanText(settings?.title) || fallback);
  heading.id = id;
  inner.parentElement.setAttribute('aria-labelledby', id);
  inner.append(heading);
  const description = cleanText(settings?.description);
  if (description) inner.append(node('p', 'akd-lead', description));
}

function monogram(name) {
  const letters = name.split(/\s+/u).filter(Boolean).map(part => Array.from(part)[0]);
  return letters.length > 1 ? letters[0] + letters.at(-1) : letters[0];
}

export function mountCoach(container, data) {
  const coach = data?.coach || {};
  const name = cleanText(coach.name);
  const inner = prepare(container, Boolean(name), 'akd-coach');
  if (!inner) return;
  const poster = node('div', 'akd-poster');
  const initials = node('span', 'akd-initials', monogram(name));
  initials.setAttribute('aria-hidden', 'true');
  poster.append(initials);

  const image = webUrl(coach.image);
  if (image) {
    const portrait = node('img', 'akd-portrait');
    portrait.alt = cleanText(coach.imageAlt) || name;
    portrait.loading = 'lazy';
    portrait.decoding = 'async';
    portrait.addEventListener('error', () => portrait.remove(), {once: true});
    portrait.src = image;
    poster.append(portrait);
  }

  const content = node('div', 'akd-coach-copy');
  const heading = node('h2', 'akd-heading', name);
  heading.id = 'akd-coach-title';
  container.setAttribute('aria-labelledby', heading.id);
  content.append(node('p', 'akd-kicker', 'Тренер секции'), heading);
  const role = cleanText(coach.role);
  const bio = cleanText(coach.bio);
  if (role) content.append(node('p', 'akd-role', role));
  if (bio) content.append(node('p', 'akd-bio', bio));
  const url = webUrl(data?.contact?.telegramUrl);
  if (url) {
    const link = node('a', 'akd-contact', 'Написать тренеру');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    content.append(link);
  }
  inner.append(poster, content);
}

export function mountReviews(container, data) {
  const entries = Array.isArray(data?.reviews)
    ? data.reviews.filter(item => cleanText(item?.text))
    : [];
  const inner = prepare(container, entries.length > 0, 'akd-reviews');
  if (!inner) return;
  sectionHeading(inner, 'akd-reviews-title', data.reviewsSection, 'Отзывы о занятиях');
  const grid = node('div', 'akd-quotes');
  for (const entry of entries) {
    const card = node('figure', 'akd-quote');
    card.append(node('blockquote', '', cleanText(entry.text)));
    if (cleanText(entry.author)) card.append(node('figcaption', '', cleanText(entry.author)));
    grid.append(card);
  }
  inner.append(grid);
}

export function mountFaq(container, data) {
  const entries = Array.isArray(data?.faq)
    ? data.faq.filter(item => cleanText(item?.question) && cleanText(item?.answer))
    : [];
  const inner = prepare(container, entries.length > 0, 'akd-faq');
  if (!inner) return;
  const introduction = node('div', 'akd-faq-intro');
  const title = node('h2', 'akd-heading', cleanText(data.faqSection?.title) || 'Частые вопросы');
  title.id = 'akd-faq-title';
  container.setAttribute('aria-labelledby', title.id);
  introduction.append(title);
  const description = cleanText(data.faqSection?.description);
  if (description) introduction.append(node('p', 'akd-lead', description));

  const list = node('div', 'akd-questions');
  for (const [index, item] of entries.entries()) {
    const entry = node('details', 'akd-question');
    entry.open = index === 0;
    const summary = node('summary', '', cleanText(item.question));
    const icon = node('span', 'akd-toggle');
    icon.setAttribute('aria-hidden', 'true');
    summary.append(icon);
    entry.append(summary, node('p', 'akd-answer', cleanText(item.answer)));
    list.append(entry);
  }
  inner.append(introduction, list);
}
