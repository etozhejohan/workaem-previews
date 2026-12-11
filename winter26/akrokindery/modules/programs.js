import { openBrief } from './brief.js?v=coachfilms';

function element(tag, className, value) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (value) node.textContent = value;
  return node;
}

function mediaFrame(program, className, alt) {
  const frame = element('div', className);
  if (!program.image) return frame;
  let url;
  try {
    url = new URL(program.image, document.baseURI);
  } catch {
    return frame;
  }
  if (!['http:', 'https:'].includes(url.protocol)) return frame;

  const image = element('img');
  image.alt = alt;
  image.loading = 'lazy';
  image.decoding = 'async';
  image.addEventListener('error', () => image.remove(), { once: true });
  image.src = url.href;
  frame.append(image);
  return frame;
}

function showDetails(dialog, program, data, trigger) {
  const close = element('button', 'akp-dismiss');
  close.type = 'button';
  close.autofocus = true;
  close.setAttribute('aria-label', 'Закрыть');
  close.addEventListener('click', () => dialog.close());

  const text = element('div', 'akp-details');
  if (program.age) text.append(element('p', 'akp-age', program.age));
  const heading = element('h3', 'akp-dialog-title', program.title);
  heading.id = 'akp-dialog-title';
  text.append(heading);
  if (program.description) text.append(element('p', 'akp-description', program.description));
  const actions = element('div', 'akp-actions');
  const book = element('button', 'akp-action', 'На первое занятие');
  book.type = 'button';
  book.setAttribute('aria-haspopup', 'dialog');
  book.addEventListener('click', () => {
    dialog.close();
    openBrief(trigger, data, program.title);
  });
  const schedule = element('a', 'akp-schedule', 'Расписание');
  schedule.href = program.id ? '#schedule?program=' + encodeURIComponent(program.id) : '#schedule';
  schedule.addEventListener('click', () => {
    dialog.close();
    if (location.hash === schedule.hash) document.getElementById('schedule')?.scrollIntoView();
  });
  actions.append(book, schedule);
  text.append(actions);
  const contents = element('div', 'akp-dialog-inner');
  contents.append(mediaFrame(program, 'akp-dialog-picture', program.imageAlt || ''), text, close);
  dialog.replaceChildren(contents);
  dialog.showModal();
}

export function mountPrograms(container, data) {
  if (!container) return;
  const programs = Array.isArray(data?.programs) ? data.programs.filter(program => program && program.title) : [];
  container.replaceChildren();
  container.hidden = !programs.length;
  if (!programs.length) return;
  container.classList.add('akp-section');
  const inner = element('div', 'akp-inner');
  const header = element('div', 'akp-header');
  const title = element('h2', 'akp-heading', data.programsSection?.title || 'Направления');
  title.id = 'akp-heading';
  container.setAttribute('aria-labelledby', title.id);
  header.append(title);
  if (data.programsSection?.description) {
    header.append(element('p', 'akp-intro', data.programsSection.description));
  }

  const grid = element('div', 'akp-grid');
  const dialog = element('dialog', 'akp-dialog');
  dialog.setAttribute('aria-labelledby', 'akp-dialog-title');
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
  for (const program of programs) {
    const article = element('article', 'akp-card');
    const button = element('button', 'akp-open');
    button.type = 'button';
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-label', 'Подробнее о направлении «' + program.title + '»');
    button.addEventListener('click', () => showDetails(dialog, program, data, button));
    const picture = mediaFrame(program, 'akp-picture', '');
    const caption = element('div', 'akp-caption');
    const captionText = element('div', 'akp-caption-text');
    if (program.age) captionText.append(element('p', 'akp-age', program.age));
    captionText.append(element('h3', 'akp-card-title', program.title));
    const plus = element('span', 'akp-plus');
    plus.setAttribute('aria-hidden', 'true');
    caption.append(captionText, plus);
    article.append(picture, caption, button);
    grid.append(article);
  }
  inner.append(header, grid, dialog);
  container.append(inner);
}
