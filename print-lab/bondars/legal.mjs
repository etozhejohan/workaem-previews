const sections = {
  privacy: { label: 'Персональные данные', heading: 'Политика обработки персональных данных' },
  terms: { label: 'Условия расчёта', heading: 'Условия расчёта стоимости' },
  requisites: { label: 'Реквизиты', heading: 'Сведения об исполнителе' }
};

const fields = [
  ['name', 'Владелец сайта и исполнитель'],
  ['status', 'Правовой статус'],
  ['inn', 'ИНН'],
  ['ogrn', 'ОГРН / ОГРНИП'],
  ['authority', 'Регистрирующий орган'],
  ['address', 'Место нахождения и адрес исполнителя'],
  ['email', 'Электронная почта для обращений'],
  ['hours', 'Режим работы']
];

function node(doc, name, className = '', value = '') {
  const result = doc.createElement(name);
  if (className) result.className = className;
  if (value) result.textContent = value;
  return result;
}

function plain(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function addParagraphs(doc, parent, heading, content) {
  if (!content) return;
  const group = node(doc, 'section', 'vk-legal__section');
  if (heading) group.append(node(doc, 'h3', '', heading));
  for (const paragraph of content.split(/\n\s*\n/)) {
    if (paragraph.trim()) group.append(node(doc, 'p', '', paragraph.trim()));
  }
  parent.append(group);
}

function emailHref(value) {
  return /^[^\s@?&#%:]+@[^\s@?&#%:]+\.[^\s@?&#%:]+$/u.test(value) ? 'mailto:' + value : '';
}

function addLink(doc, parent, label, href) {
  const link = node(doc, 'a', 'vk-legal__link', label);
  link.href = href;
  if (href.startsWith('https://')) {
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.referrerPolicy = 'no-referrer';
  }
  parent.append(link);
}

function addContact(doc, parent, legal) {
  const email = plain(legal.email);
  if (emailHref(email)) addLink(doc, parent, email, emailHref(email));
}

function addFieldList(doc, parent, heading, entries) {
  const list = node(doc, 'dl', 'vk-legal__fields');
  for (const [label, raw, href] of entries) {
    const value = plain(raw);
    if (!value) continue;
    const row = node(doc, 'div', 'vk-legal__field');
    const definition = node(doc, 'dd');
    if (href) addLink(doc, definition, value, href);
    else definition.textContent = value;
    row.append(node(doc, 'dt', '', label), definition);
    list.append(row);
  }
  if (list.childElementCount) parent.append(node(doc, 'h3', '', heading), list);
}

function renderDocument(doc, parent, current, data) {
  const legal = data?.legal || {};
  const name = plain(legal.name);
  if (current === 'privacy') {
    const policy = plain(legal.policy);
    if (policy) {
      addParagraphs(doc, parent, '', policy);
      addContact(doc, parent, legal);
      return;
    }
    addParagraphs(doc, parent, 'О демонстрационной версии', 'Здесь описана работа калькулятора и сайта. Политику для приёма заказов владелец опубликует после подтверждения реквизитов и условий обработки данных.');
    addParagraphs(doc, parent, 'Файл модели и расчёт', 'Браузер читает геометрию загруженной 3D-модели на вашем устройстве, показывает деталь и рассчитывает стоимость. Исходный файл остаётся у вас. Кнопка копирования помещает параметры и результат в буфер обмена. При скачивании браузер создаёт на вашем устройстве текстовый файл TXT с именем модели, её размерами, выбранными параметрами и результатом расчёта.');
    addParagraphs(doc, parent, 'Настройки и посещение', 'Браузер сохраняет выбранное оформление на вашем устройстве. Сбросить выбор можно, очистив данные сайта в настройках браузера. Для показа страниц, изображений и видео браузер обращается к хостингу. Хостинг получает IP-адрес и технические сведения запроса.');
    if (doc.location?.hostname.endsWith('.github.io')) {
      addParagraphs(doc, parent, 'Хостинг витрины', 'Страницы размещены на GitHub Pages. Для обеспечения безопасности GitHub регистрирует IP-адрес посетителя. Деморедактор хранит загруженные в него материалы и правки в браузере этого устройства.');
      addLink(doc, parent, 'Сведения GitHub Pages о сборе данных', 'https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages#data-collection');
    }
    const galleryHandoff = new URLSearchParams(doc.location?.search).get('demo') === '1' ? '' : ' Если вы нажмёте «Обсудить похожий заказ» в портфолио, Telegram получит название выбранной работы в ссылке и подставит его в черновик сообщения.';
    addParagraphs(doc, parent, 'Обращения в мастерскую', 'Кнопка связи в калькуляторе открывает профиль мастера в Telegram. Чтобы передать данные расчёта, вставьте скопированный текст или приложите TXT.' + galleryHandoff + ' При переходе из формы подбора выбранные параметры передаются в Telegram через ссылку для заполнения черновика. Вы сами решаете, когда отправить сообщение. К работе мессенджера применяется его политика конфиденциальности.');
    addLink(doc, parent, 'Политика конфиденциальности Telegram', 'https://telegram.org/privacy');
    addParagraphs(doc, parent, 'Ваши права', 'Вы можете запросить сведения об обработке своих данных и потребовать их уточнения, блокирования или удаления в предусмотренных законом случаях. Обращение можно направить владельцу сайта. Действия оператора можно обжаловать в Роскомнадзоре или суде.');
    addContact(doc, parent, legal);
  } else if (current === 'terms') {
    const terms = plain(legal.terms);
    if (terms) {
      addParagraphs(doc, parent, '', terms);
      return;
    }
    addParagraphs(doc, parent, 'Что показывает калькулятор', 'Оценка в рублях рассчитана по демонстрационным тарифам и относится ко всему выбранному тиражу. Количество пластика и время печати ориентировочные. На итоговую стоимость влияют расположение детали при печати, поддержки и последующая обработка.');
    addParagraphs(doc, parent, 'Как уточнить стоимость', 'Мастер проверяет модель, уточняет назначение изделия и согласует материал, количество, стоимость, срок изготовления и способ получения до начала работы.');
    addParagraphs(doc, parent, 'Оформление заказа', 'Демонстрационная версия позволяет ознакомиться с расчётом. Выбор файла и получение оценки не оформляют заказ или платёж. Перед отправкой модели для изготовления убедитесь, что у вас есть право передать файл и заказать печать изделия.');
  } else {
    const contact = data?.contact || {};
    const phone = plain(contact.phone).replace(/[\s().-]/g, '');
    addFieldList(doc, parent, 'Контакты мастерской', [
      ['Название мастерской', data?.brand],
      ['Telegram', contact.telegram, contact.telegram],
      ['Адрес для посещения', contact.address],
      ['Телефон мастерской', contact.phone, /^\+?\d{7,15}$/.test(phone) ? 'tel:' + phone : ''],
      ['Приём посетителей', contact.hours]
    ]);
    addFieldList(doc, parent, 'Реквизиты исполнителя', fields.map(([key, label]) => [
      label, legal[key], key === 'email' ? emailHref(plain(legal.email)) : ''
    ]));
    if (!name || !plain(legal.status) || !plain(legal.inn) || !plain(legal.address) || !emailHref(plain(legal.email))) {
      addParagraphs(doc, parent, 'Реквизиты уточняются', 'Владелец мастерской подтвердит сведения об исполнителе перед запуском. Пока здесь можно посмотреть примеры работ и рассчитать ориентировочную стоимость печати.');
    }
  }
}

/** Open a legal document from the site's footer or another public control. */
export function mountLegal(el, data, section = 'privacy') {
  const doc = el?.ownerDocument || document;
  if (!doc.querySelector('link[data-vk-legal-css]')) {
    const css = doc.createElement('link');
    css.rel = 'stylesheet';
    css.href = new URL('./legal.css', import.meta.url).href;
    css.dataset.vkLegalCss = '';
    doc.head.append(css);
  }
  const existing = doc.querySelector('dialog.vk-legal[open]');
  if (existing) existing.close();
  const trigger = doc.activeElement;
  const dialog = node(doc, 'dialog', 'vk-legal');
  const shell = node(doc, 'div', 'vk-legal__shell');
  const head = node(doc, 'header', 'vk-legal__head');
  const close = node(doc, 'button', 'vk-legal__close', '×');
  close.type = 'button';
  close.setAttribute('aria-label', 'Закрыть документы');
  close.addEventListener('click', () => dialog.close());
  head.append(node(doc, 'span', 'vk-legal__brand', plain(data?.brand) || 'BONDARS 3D STUDIO'), close);
  const nav = node(doc, 'nav', 'vk-legal__nav');
  nav.setAttribute('aria-label', 'Правовые разделы');
  const body = node(doc, 'article', 'vk-legal__body');
  const heading = node(doc, 'h2', 'vk-legal__title');
  heading.id = 'vk-legal-title';
  heading.tabIndex = -1;
  const content = node(doc, 'div', 'vk-legal__content');
  body.append(heading, content);
  dialog.setAttribute('aria-labelledby', heading.id);
  function show(key) {
    const chosen = Object.hasOwn(sections, key) ? key : 'privacy';
    heading.textContent = sections[chosen].heading;
    content.replaceChildren();
    renderDocument(doc, content, chosen, data);
    for (const button of nav.children) {
      if (button.dataset.section === chosen) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    }
    body.scrollTop = 0;
  }
  for (const [key, info] of Object.entries(sections)) {
    const button = node(doc, 'button', 'vk-legal__tab', info.label);
    button.type = 'button';
    button.dataset.section = key;
    button.addEventListener('click', () => {
      show(key);
      heading.focus({ preventScroll: true });
    });
    nav.append(button);
  }
  show(section === 'details' ? 'requisites' : section);
  shell.append(head, nav, body);
  dialog.append(shell);
  // Keep the dialog outside any triggering link or button.
  (el?.matches?.('div, section, main, aside, footer, body') ? el : doc.body).append(dialog);
  dialog.addEventListener('close', () => {
    dialog.remove();
    if (!doc.querySelector('dialog.vk-legal[open]') && trigger?.isConnected) trigger.focus({ preventScroll: true });
  }, { once: true });
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
  dialog.showModal();
  heading.focus({ preventScroll: true });
  return dialog;
}
