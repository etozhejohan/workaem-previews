export function telegramPostUrl(value) {
  if (typeof value !== 'string') return '';
  try {
    const url = new URL(value);
    if (url.origin !== 'https://t.me' || url.username || url.password) return '';
    const match = url.pathname.match(/^\/(?:s\/)?([a-z][a-z0-9_]{0,31})\/([1-9]\d*)\/?$/i);
    return match ? 'https://t.me/' + match[1] + '/' + match[2] : '';
  } catch {
    return '';
  }
}

export function initCoverage(container, data) {
  if (!container) return;
  const list = document.createElement('ul');
  list.className = 'ak-coverage__links';
  for (const item of Array.isArray(data?.coverage) ? data.coverage : []) {
    const href = telegramPostUrl(item?.url);
    if (!href || typeof item?.title !== 'string' || !item.title.trim()) continue;
    const link = document.createElement('a');
    link.className = 'ak-coverage__link';
    link.href = href;
    link.textContent = item.title.trim();
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    const entry = document.createElement('li');
    entry.append(link);
    list.append(entry);
  }
  container.classList.add('ak-coverage');
  container.hidden = list.childElementCount === 0;
  container.replaceChildren();
  if (container.hidden) return;
  const label = document.createElement('span');
  label.className = 'ak-coverage__label';
  label.textContent = 'Из Telegram секции';
  container.append(label, list);
}
