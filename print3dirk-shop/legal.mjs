import { demoRatings } from './ratings.mjs';

const sections = {
  privacy: { label: 'Персональные данные', heading: 'Политика обработки персональных данных' },
  terms: { label: 'Условия магазина', heading: 'Товары и печать на заказ' },
  requisites: { label: 'Реквизиты', heading: 'Сведения об исполнителе' }
};

const fields = [
  ['name', 'Исполнитель'],
  ['status', 'Правовой статус'],
  ['inn', 'ИНН'],
  ['ogrn', 'ОГРН / ОГРНИП'],
  ['authority', 'Регистрирующий орган'],
  ['address', 'Адрес исполнителя'],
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

function publicTelegram(value) {
  const match = /^https:\/\/t\.me\/([A-Za-z0-9_]{4,32})\/?$/i.exec(plain(value));
  return match ? ['@' + match[1], 'https://t.me/' + match[1]] : ['', ''];
}

function marketplaceUrl(raw, domain) {
  try {
    const url = new URL(plain(raw));
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return '';
    return url.hostname === domain || url.hostname.endsWith('.' + domain) ? url.href : '';
  } catch {
    return '';
  }
}

function renderDocument(doc, parent, current, data, topic = '') {
  const legal = data?.legal || {};
  const contact = data?.contact || {};
  const shop = data?.shop || {};
  const shops = [
    ['Wildberries', marketplaceUrl(shop.wb, 'wildberries.ru')],
    ['Ozon', marketplaceUrl(shop.ozon, 'ozon.ru')]
  ].filter(([, href]) => href);
  const shopLinks = () => {
    if (!shop.enabled || !shops.length) return;
    const links = node(doc, 'div', 'vk-legal__shops');
    for (const [label, href] of shops) addLink(doc, links, label, href);
    parent.append(links);
  };
  const name = plain(legal.name);
  const phone = plain(contact.phone).replace(/[\s().-]/g, '');
  const phoneEntry = ['Телефон', contact.phone, /^\+?\d{7,15}$/.test(phone) ? 'tel:' + phone : ''];
  const tgEntry = ['Telegram', ...publicTelegram(contact.telegram)];
  const github = doc.location?.hostname?.endsWith('.github.io');
  const preview = github || new URLSearchParams(doc.location?.search).get('demo') === '1';
  const para = (title, body) => addParagraphs(doc, parent, title, body);
  const list = (title, values) => addFieldList(doc, parent, title, values);
  const link = (title, url) => addLink(doc, parent, title, url);
  const email = plain(legal.email);
  const replyTo = ['Электронная почта', email, emailHref(email)];
  if (current === 'privacy') {
    const showRatings = () => {
      if (!shop.enabled && topic !== 'ratings') return;
      if (demoRatings) {
        para('Отзывы в демоверсии', 'Оценка и текст отзыва о товаре сохраняются в этом браузере. На сервер они не отправляются. Проверку и публикацию можно попробовать в деморедакторе. Результат виден только в том же профиле браузера.');
        para('Удаление пробного отзыва', 'Удалите запись в деморедакторе или очистите данные сайта в браузере. Для проверки используйте вымышленный пример без имён, контактов и других личных сведений.');
        return;
      }
      para('Отзывы о товарах', 'Перед отправкой подтвердите согласие на проверку и открытую публикацию оценки и отзыва. На сервер этого сайта поступят код товара, оценка от 1 до 5, необязательный текст до 1 000 символов и отметка о согласии. Не указывайте имена, контакты, ссылки, номера заказов или другие личные сведения.');
      para('Кто увидит отзыв', 'Администратор проверяет запись. После одобрения оценка, текст и дата отзыва доступны всем посетителям. Отклонённые отзывы не публикуются. Форма не пересылает отзывы в мессенджеры, маркетплейсы или другие внешние сервисы.');
      para('Хранение и удаление', 'На сервере остаются номер отзыва, код товара, оценка, текст, время отправки и статус проверки. Запись хранится до удаления администратором. Очистка браузера её не удалит. Чтобы отозвать согласие или попросить об удалении, укажите товар, оценку и примерную дату отправки в обращении в мастерскую.');
      if (emailHref(email)) link(email, emailHref(email));
      else list('Связь с мастерской', [phoneEntry, tgEntry]);
      para('Защита от спама', 'Для временного ограничения повторных отправок сервер использует код, вычисленный из IP-адреса. Этот код хранится в оперативной памяти около 15 минут. В запись отзыва IP-адрес не включается.');
      para('Обновление вкладок', 'В браузере сохраняется случайное значение, чтобы другие вкладки этого сайта могли обновить список отзывов. Текста отзыва в нём нет.');
    };
    if (topic === 'ratings') showRatings();
    const policy = plain(legal.policy);
    if (policy) {
      para('', policy);
    } else para('Просмотр без регистрации', 'Здесь можно посмотреть работы и оценить стоимость печати. Для расчёта не нужны имя, телефон или адрес.');
    if (topic !== 'ratings') showRatings();
    if (shop.enabled) {
      para('Корзина и избранное', 'Чтобы сохранить ваш выбор между посещениями, браузер записывает в локальное хранилище (localStorage) выбранные товары, их количество, способ получения и применённый промокод.');
      para('Демозаказы', 'После пробного оформления в том же браузере остаются номер, время, статус, состав и сумма демозаказа, скидка и способ получения. Эти записи видны в панели управления в том же профиле браузера. Корзина не запрашивает контакты, адрес доставки и данные карты. Мастерская и маркетплейсы не получают демозаказ.');
      para('Переходы на маркетплейсы', 'Ссылки на Wildberries и Ozon открывают внешние сайты. Площадка получает технические данные запроса и обрабатывает их по своим правилам. Содержимое корзины и избранного в ссылку не включается.');
    }
    para('Фото и 3D-модели', 'Калькулятор анализирует изображение или геометрию модели в браузере на вашем устройстве. При расчёте исходный файл не загружается на сервер и не передаётся мастеру. Фотографию или модель можно приложить отдельно в переписке.');
    para('Копирование и сохранение', 'При копировании браузер помещает текст в буфер обмена. При скачивании отчёта он создаёт файл TXT на устройстве. В отчёте по модели и скопированном расчёте может быть её имя. Проверьте текст перед отправкой.');
    para('Переход в Telegram', 'При открытии черновика Telegram получает текст из ссылки до отправки сообщения. В нём могут быть название работы, размеры, форма, материал, заполнение, количество и ориентировочная стоимость. Имя файла и само изображение или модель в ссылку не включаются. Текст можно проверить и изменить в мессенджере. После отправки мастер увидит сообщение и доступные ему данные вашего профиля.');
    link('Условия обработки данных в Telegram', 'https://telegram.org/privacy');
    para('Как удалить данные', 'Браузер также запоминает выбранное оформление.' + (preview ? ' Деморедактор хранит изменения и добавленные материалы в этом же браузере.' : '') + ' Чтобы удалить локальные записи, очистите данные сайта в настройках браузера. Это затронет и другие страницы на том же домене. Скачанные отчёты и отправленные сообщения удаляются отдельно.');
    if (github) {
      para('Размещение сайта', 'Демонстрационная страница размещена на GitHub Pages. При запросе страниц и материалов GitHub получает технические сведения о запросе и регистрирует IP-адрес посетителя для обеспечения безопасности.');
      link('Какие данные собирает GitHub Pages', 'https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages#data-collection');
    } else {
      para('Технические сведения', 'При загрузке страниц и материалов сервер получает сетевой адрес и технические данные запроса. При работе на этом же компьютере используется локальный адрес.');
    }
    if (!policy) {
      para('Вопросы о данных', 'Вы вправе запросить сведения об обработке ваших данных, а в установленных законом случаях потребовать уточнения, блокирования или удаления данных. Если основание обработки — согласие, его можно отозвать. Действия оператора можно обжаловать в Роскомнадзоре или суде.');
    }
    list('Для обращений в мастерскую', [replyTo, phoneEntry, tgEntry]);
    return;
  }
  if (current === 'terms') {
    const terms = plain(legal.terms);
    if (shop.enabled) {
      parent.append(node(doc, 'p', 'vk-legal__notice', 'Демонстрационная витрина. Здесь нельзя оформить реальную покупку или внести оплату.'));
      para('Оценки и отзывы о товарах', demoRatings
        ? 'В этом режиме можно попробовать отправку и проверку отзыва в своём браузере. Другие посетители его не увидят.'
        : 'Отзыв поступает на сервер сайта. Можно поставить от одной до пяти звёзд и по желанию добавить текст об изделии. Администратор проверяет отзыв перед публикацией. Не добавляйте личные сведения, контакты, ссылки или рекламу.');
      para('Корзина и демозаказ', 'Цены в рублях, остатки, скидки и условия доставки приведены для примера. Промокод действует только в этой корзине. Номер демозаказа нужен для просмотра в панели управления. Товар не резервируется у продавца, договор не заключается и доставка не оформляется.');
      para('Покупка на маркетплейсе', 'В каталоге представлены примеры товаров с Wildberries и Ozon. Ссылка открывает карточку товара или магазин на выбранной площадке. Перед покупкой проверьте продавца, характеристики, итоговую цену, наличие, условия получения и возврата на самой площадке.');
      shopLinks();
    }
    if (terms) para('', terms);
    else {
      para('Печать на заказ', 'Калькулятор отдельно оценивает стоимость печати в рублях за выбранное количество изделий по демонстрационным тарифам. Итог зависит от ориентации модели, поддержек, расхода материала, времени печати и последующей обработки.');
      para('Расчёт по модели', 'Проверьте габариты в миллиметрах, материал, заполнение и количество. Если геометрию нельзя надёжно оценить, уточните стоимость у мастера.');
      para('Диапазон по фотографии', 'По одному снимку нельзя определить масштаб, глубину, толщину стенок и внутренние полости. Для первой оценки калькулятор использует допущения. Укажите реальные размеры и выберите подходящую форму. Без 3D-модели цена может измениться после уточнения конструкции.');
      para('Что согласовать с мастером', 'Перед началом работ согласуйте размеры, допуски, материал, тираж, цену, срок и способ получения. Уточните отдельно стоимость моделирования, обработки и доставки. Передавайте только материалы, которые вы вправе использовать для изготовления изделия.');
      para('Заказ и оплата', 'Расчёт и открытие черновика в Telegram не создают заказ. Для обсуждения условий самостоятельно свяжитесь с мастером. Сайт не принимает оплату.');
    }
    return;
  }
  list('Контакты мастерской', [
    ['Название', data?.brand],
    ['Адрес мастерской', contact.address],
    ['Приём посетителей', contact.hours],
    phoneEntry, tgEntry, ['Канал', ...publicTelegram(contact.channel)]
  ]);
  const seller = name.toLocaleLowerCase('ru').replace(/\s+/gu, ' ') === 'смирнов алексей александрович'
    && plain(legal.inn) === '381110857720';
  const sellerOnly = seller && /wildberries/i.test(plain(legal.status));
  list(sellerOnly ? 'Продавец на Wildberries' : 'Реквизиты исполнителя', fields.map(([key, label]) => [
    sellerOnly && key === 'name' ? 'Продавец' : sellerOnly && key === 'status' ? 'Профиль' : label,
    legal[key], key === 'email' ? emailHref(plain(legal.email)) : ''
  ]));
  if (seller) link('Карточка продавца на Wildberries', 'https://www.wildberries.ru/seller/4221911');
  if (sellerOnly || !name || !plain(legal.status) || !plain(legal.inn) || !plain(legal.address)) {
    para('Перед оформлением заказа', sellerOnly
      ? 'ФИО и ИНН относятся к продавцу на Wildberries. Они не подтверждают, кто управляет этой демонстрационной страницей или обрабатывает данные. Реквизиты продавца на другой площадке проверьте в её карточке товара. Для печати на заказ уточните у мастерской полные реквизиты исполнителя.'
      : 'Полные реквизиты исполнителя пока не опубликованы. До заключения договора и оплаты запросите их у мастерской.');
  }
}

/** Pass 'privacy', 'ratings' to show review information above the rest of the policy. */
export function mountLegal(el, data, section = 'privacy', topic = '') {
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
  head.append(node(doc, 'span', 'vk-legal__brand', plain(data?.brand) || 'Азбука 3D'), close);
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
    if (chosen === 'terms' && !data?.shop?.enabled) heading.textContent = 'Условия расчёта стоимости';
    if (chosen === 'privacy' && !plain(data?.legal?.policy)) heading.textContent = 'Как обрабатываются данные';
    if (chosen === 'requisites' && /wildberries/i.test(plain(data?.legal?.status))) heading.textContent = 'Контакты и реквизиты';
    content.replaceChildren();
    renderDocument(doc, content, chosen, data, topic);
    for (const button of nav.children) {
      if (button.dataset.section === chosen) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    }
    body.scrollTop = 0;
    body.setAttribute('aria-label', heading.textContent);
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
