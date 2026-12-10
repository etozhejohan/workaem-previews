const consumerLaw = 'https://zpp.rospotrebnadzor.ru/npa/federal/other/192115';
const privacyLaw = 'https://mintrud.gov.ru/docs/laws/130';
const hostingPolicy = 'https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages#data-collection';
const mounted = new WeakMap();

function element(tag, value, className) {
  const node = document.createElement(tag);
  if (value) node.textContent = value;
  if (className) node.className = className;
  return node;
}

function written(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function external(label, url) {
  const link = element('a', label);
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  return link;
}

function section(title, content) {
  const group = element('section', '', 'ml-group');
  group.append(element('h3', title));
  if (typeof content === 'string') group.append(element('p', content));
  else group.append(content);
  return group;
}

function rows(legal, fields, empty) {
  const list = element('dl', '', 'ml-rows');
  for (const [key, label] of fields) {
    const value = written(legal[key]);
    if (!value) continue;
    const row = element('div');
    row.append(element('dt', label), element('dd', value));
    list.append(row);
  }
  return list.childElementCount ? list : element('p', empty, 'ml-missing');
}

function requisites(legal, contact) {
  const content = document.createDocumentFragment();
  const providerFields = [
    ['operator', 'Наименование или ФИО'], ['status', 'Правовой статус'],
    ['inn', 'ИНН'], ['registration', 'Государственная регистрация'],
    ['authority', 'Регистрирующий орган'], ['address', 'Адрес'],
    ['email', 'Электронная почта'], ['hours', 'Режим работы']
  ];
  const provider = section('Исполнитель услуг', rows(legal, providerFields,
    'Для демонстрации реквизиты исполнителя ещё не предоставлены. ИНН и регистрационные сведения появятся после подтверждения.'));
  if (providerFields.some(([key]) => written(legal[key])) && !written(legal.inn)) {
    provider.append(element('p', 'ИНН исполнителя пока не указан.', 'ml-missing'));
  }
  content.append(provider);
  const ownerFields = [
    ['siteOwner', 'Владелец'], ['siteAddress', 'Адрес'], ['siteEmail', 'Электронная почта']
  ];
  content.append(section('Владелец сайта', rows(legal, ownerFields,
    'Сведения о владельце этого демо и адрес для обращений пока не опубликованы.')));
  try {
    const chat = new URL(written(contact?.telegram));
    if (chat.protocol === 'https:' && chat.hostname === 't.me' && !chat.username && !chat.password) {
      content.append(section('Связь по проекту', external('Открыть Telegram Марины', chat.href)));
    }
  } catch { /* Контакт может ещё не быть заполнен владельцем. */ }
  content.append(external('Информация об исполнителе по статье 9 Закона о защите прав потребителей', consumerLaw));
  return content;
}

function privacy(legal) {
  const content = document.createDocumentFragment();
  const policy = written(legal.policy);
  if (policy) content.append(section('Политика владельца', element('p', policy, 'ml-policy-text')));
  else content.append(element('p', 'Как устроена работа с данными в демонстрационной версии. Сведения об операторе и его утверждённая политика ожидают публикации.', 'ml-intro'));
  content.append(
    section('Калькулятор и сообщения', 'Площадь, выбранный пакет и описание задачи обрабатываются в браузере. Кнопка копирования помещает текст в буфер обмена устройства. Переход в Telegram открывает профиль Марины. Вы сами выбираете, какой текст вставить и отправить. Переписка обрабатывается по правилам мессенджера.'),
    section('Настройки на устройстве', 'Браузер запоминает выбор зимнего оформления. В демоверсии редактора тексты, фотографии и видео сохраняются в локальной базе браузера (IndexedDB). Чтобы удалить их с устройства, очистите данные этого сайта в настройках браузера.'),
    section('Публикации', 'Рабочая панель с паролем передаёт загружаемые материалы в хранилище сайта. После публикации фотографии, ролики, тексты и отзывы становятся доступны посетителям. Публикуйте сведения о людях и их изображения с учётом их разрешения.'),
    section('Технические данные', 'При загрузке страниц и файлов браузер передаёт сетевой адрес и технические заголовки хостингу. На GitHub Pages IP-адрес фиксируется для обеспечения безопасности. При обращении к серверу контента его хостинг также получает технические данные запроса. В демо нет рекламных трекеров или счётчиков посещаемости.')
  );
  content.append(external('О журналах GitHub Pages', hostingPolicy));
  const email = written(legal.siteEmail);
  content.append(section('Обращения по поводу данных', email
    ? 'По вопросам доступа к данным, их исправления или удаления напишите владельцу сайта по адресу ' + email + '.'
    : 'Владелец добавит сюда контакт для запросов о доступе к данным, их исправлении или удалении.'));
  content.append(external('Федеральный закон № 152-ФЗ «О персональных данных»', privacyLaw));
  return content;
}

export function mountLegal(root, data = {}) {
  if (!root) return;
  mounted.get(root)?.();
  const legal = data.legal || {};
  const controls = element('div', '', 'ml-controls');
  const dialogs = [];
  function add(id, label, title, body) {
    const trigger = element('button', label, 'ml-trigger');
    trigger.type = 'button';
    trigger.setAttribute('aria-haspopup', 'dialog');
    trigger.setAttribute('aria-controls', id);
    controls.append(trigger);
    const dialog = element('dialog', '', 'ml-dialog');
    dialog.id = id;
    dialog.setAttribute('aria-labelledby', id + '-title');
    const heading = element('h2', title);
    heading.id = id + '-title';
    heading.tabIndex = -1;
    heading.autofocus = true;
    const close = element('button', 'Закрыть', 'ml-close');
    close.type = 'button';
    const head = element('div', '', 'ml-heading');
    head.append(heading, close);
    const contents = element('div', '', 'ml-body');
    contents.append(body);
    dialog.append(head, contents);
    const open = () => {
      if (!dialog.open) dialog.showModal();
    };
    trigger.addEventListener('click', open);
    close.addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => trigger.focus({ preventScroll: true }));
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return;
      const box = dialog.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
    });
    dialogs.push(dialog);
  }
  add('requisites', 'Реквизиты', 'Реквизиты', requisites(legal, data.contact));
  add('privacy', 'Политика конфиденциальности', 'Политика конфиденциальности', privacy(legal));
  root.replaceChildren(controls, ...dialogs);
  const openFromHash = () => {
    const match = dialogs.find(dialog => '#' + dialog.id === location.hash);
    if (match && !match.open) match.showModal();
  };
  window.addEventListener('hashchange', openFromHash);
  openFromHash();
  mounted.set(root, () => {
    window.removeEventListener('hashchange', openFromHash);
    for (const dialog of dialogs) if (dialog.open) dialog.close();
  });
}
