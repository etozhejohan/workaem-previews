const routes = [
  {
    label: 'Есть деталь',
    photo: 'Снимите деталь целиком сверху и сбоку. Отдельно покажите место поломки, крепления и то, с чем они соединяются.',
    dimensions: 'Укажите длину, ширину и высоту в миллиметрах. Для крепежа полезны диаметр отверстий и расстояние между их центрами.',
  },
  {
    label: 'Есть идея',
    photo: 'Нарисуйте эскиз от руки или подберите похожее изделие. Покажите, как предмет должен выглядеть и крепиться.',
    dimensions: 'Отметьте на эскизе основные размеры в миллиметрах. Если изделие должно куда-то поместиться, измерьте и свободное место.',
  },
];

let nextGroup = 0;
const mounted = new WeakMap();

function node(tag, className, value) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (value) element.textContent = value;
  return element;
}

function outbound(label, href, className) {
  const link = node('a', className, label);
  link.href = href;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  return link;
}

function nextSteps(label, value) {
  const item = node('div', 'request-guide__step');
  item.append(node('h4', '', label), node('p', '', value));
  return item;
}

export function mountRequestGuide(host, content = {}) {
  mounted.get(host)?.();
  const contact = content.contact || {};
  const group = 'request-route-' + ++nextGroup;
  const sheet = node('details', 'request-guide');
  const title = node('summary', 'request-guide__summary');
  const heading = node('h3', '', 'У меня нет 3D-модели');
  title.append(heading);
  sheet.append(title);
  const body = node('div', 'request-guide__body');
  const picker = node('fieldset', 'request-guide__picker');
  picker.append(node('legend', '', 'С чего начнём?'));
  const switcher = node('div', 'request-guide__switch');
  const steps = node('div', 'request-guide__steps');
  const panels = [];
  for (const [index, route] of routes.entries()) {
    const option = node('label', 'request-guide__option');
    const input = node('input');
    input.type = 'radio';
    input.name = group;
    input.checked = index === 0;
    input.value = String(index);
    const panel = node('div', 'request-guide__panel');
    panel.id = group + '-' + index;
    panel.hidden = !input.checked;
    input.setAttribute('aria-controls', panel.id);
    panel.append(
      nextSteps(index === 0 ? 'Что сфотографировать' : 'Что показать', route.photo),
      nextSteps('Какие размеры снять', route.dimensions),
    );
    input.addEventListener('change', () => {
      if (input.checked) panels.forEach((item, current) => { item.hidden = current !== index; });
    });
    panels.push(panel);
    steps.append(panel);
    option.append(input, node('span', '', route.label));
    switcher.append(option);
  }
  picker.append(switcher);
  body.append(picker, steps);

  const handoff = node('div', 'request-guide__handoff');
  const telegram = typeof contact.telegram === 'string' && /^https:\/\/t\.me\/[a-z\d_]+\/?$/i.test(contact.telegram);
  if (telegram) {
    handoff.append(outbound('Обсудить с мастером в Telegram', contact.telegram, 'request-guide__contact'));
  } else {
    const contactLink = node('a', 'request-guide__contact', 'Контакты мастерской');
    contactLink.href = '#contacts';
    handoff.append(contactLink);
  }
  if (typeof contact.address === 'string' && contact.address.trim()) {
    const place = node('div', 'request-guide__visit');
    const address = contact.address.trim();
    const destination = new URL('https://yandex.ru/maps/');
    destination.searchParams.set('text', address);
    const visit = outbound(address, destination.href, 'request-guide__address');
    visit.setAttribute('aria-label', address + ' — открыть в Яндекс Картах');
    place.append(node('span', '', 'Привезти образец'), visit);
    if (contact.hours) place.append(node('small', '', contact.hours));
    handoff.append(place);
  }
  body.append(handoff);
  sheet.append(body);
  host.replaceChildren(sheet);

  function openOnHash() {
    if (host.id && location.hash === '#' + host.id) sheet.open = true;
  }
  // An anchor may point to the current hash again after the guide was closed.
  function openOnLink(event) {
    const link = event.target.closest?.('a[href]');
    if (!link || link.origin !== location.origin || link.pathname !== location.pathname || link.search !== location.search) return;
    if (host.id && link.hash === '#' + host.id) sheet.open = true;
  }
  window.addEventListener('hashchange', openOnHash);
  document.addEventListener('click', openOnLink);
  openOnHash();
  const dispose = () => {
    window.removeEventListener('hashchange', openOnHash);
    document.removeEventListener('click', openOnLink);
    mounted.delete(host);
  };
  mounted.set(host, dispose);
  return dispose;
}
