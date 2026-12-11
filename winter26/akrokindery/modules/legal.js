const legalTitles = {
  privacy: "Политика конфиденциальности",
  requisites: "Реквизиты",
  terms: "Условия занятий"
};

function node(tag, className, value) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (value) element.textContent = value;
  return element;
}

function clean(value) {
  return typeof value === "string" ? value.trim() : "";
}

function section(parent, title, copy) {
  const part = node("section", "ak-legal__part");
  if (title) part.append(node("h3", "", title));
  for (const paragraph of clean(copy).split(/\n\s*\n/).filter(Boolean)) {
    part.append(node("p", "", paragraph));
  }
  parent.append(part);
  return part;
}

function link(parent, text, href) {
  const anchor = node("a", "", text);
  anchor.href = href;
  if (href.startsWith("https:")) {
    anchor.target = "_blank";
    anchor.rel = "noopener noreferrer";
  }
  parent.append(anchor);
}

function addContact(parent, data, text) {
  const email = clean(data.legal?.email || data.contact?.email);
  if (/^[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$/.test(email)) {
    link(parent, email, "mailto:" + email);
    return;
  }
  const telegram = clean(data.contact?.telegramUrl);
  if (/^https:\/\/t\.me\/[a-zA-Z0-9_]+\/?$/.test(telegram)) {
    link(parent, text, telegram);
  }
}

function showPrivacy(parent, data) {
  const details = data.legal || {};
  if (clean(details.privacy)) {
    section(parent, "", details.privacy);
  } else {
    section(parent, "Когда вы смотрите сайт", "Расписание и галерея открыты без регистрации. Калькулятор рассчитывает стоимость в браузере. На сайте нет формы для отправки имени, телефона или сведений о здоровье ребёнка.");
    section(parent, "Настройки и технические данные", "Браузер может запомнить выбранное оформление на этом устройстве. Сбросить выбор можно в настройках данных сайта в браузере. Для доставки страниц и медиа сервер получает IP-адрес, адрес запрошенного ресурса и технические сведения о браузере. Сервис размещения может вести технические журналы.");
    section(parent, "Черновик для Telegram", "Форма «Первое занятие» составляет черновик с направлением, целью и удобным временем. Калькулятор может включить в черновик выбранный пакет и расчёт цены. До нажатия кнопки перехода выбор остаётся в вашем браузере. При переходе текст передаётся Telegram в ссылке. Там вы можете изменить и отправить сообщение по правилам этого сервиса.");
    section(parent, "Видео из канала секции", "При нажатии «Смотреть видео» браузер подключается к Telegram и загружает оригинальную публикацию. Telegram получает технические данные соединения, в том числе IP-адрес, и может использовать свои файлы cookie.");
    section(parent, "Публикации", "По вопросам о фотографии, видео или отзыве на сайте можно обратиться к секции. Укажите страницу и материал, которые требуется проверить.");
  }
  if (clean(details.entityName)) {
    section(parent, "Исполнитель", details.entityName);
  }
  const contacts = section(parent, "Обращения по поводу данных", "Вы можете запросить сведения об обработке ваших персональных данных, их уточнение или удаление и отозвать ранее данное согласие. Укажите, с каким материалом связано обращение.");
  addContact(contacts, data, "Связаться с тренером в Telegram");
}

function showDetails(parent, data) {
  const legal = data.legal || {};
  const contact = data.contact || {};
  const entries = [
    ["Исполнитель", legal.entityName],
    ["Правовой статус", legal.status],
    ["ИНН", legal.inn],
    ["ОГРН или ОГРНИП", legal.ogrn],
    ["Регистрирующий орган", legal.registrationAuthority],
    ["Адрес исполнителя", legal.address],
    ["Адрес для претензий", legal.claimsAddress],
    ["Электронная почта", legal.email || contact.email],
    ["Режим работы", legal.hours],
    ["Место занятий", contact.address],
    ["Телефон для связи", contact.phone]
  ];
  const rows = node("dl", "ak-legal__rows");
  for (const [label, raw] of entries) {
    const value = clean(raw);
    if (!value) continue;
    const row = node("div", "ak-legal__row");
    row.append(node("dt", "", label), node("dd", "", value));
    rows.append(row);
  }
  if (rows.childElementCount) parent.append(rows);
  if (!clean(legal.entityName) || !clean(legal.inn)) {
    section(parent, "Реквизиты исполнителя уточняются", "Перед заключением договора запросите у тренера полное наименование или ФИО исполнителя, его регистрационные сведения и адрес для обращений.");
  }
  addContact(parent, data, "Уточнить реквизиты у тренера");
}

function showTerms(parent, data) {
  const legal = data.legal || {};
  const settings = data.settings || {};
  if (settings.ratesDemo || settings.scheduleDemo) {
    let subject = "Расписание и цены приведены для примера.";
    if (!settings.ratesDemo) subject = "Расписание приведено для примера.";
    if (!settings.scheduleDemo) subject = "Цены приведены для примера.";
    parent.append(node("p", "ak-legal__note", subject + " Подтвердите выбранные условия у тренера."));
  }
  if (clean(legal.terms)) {
    section(parent, "", legal.terms);
  } else {
    section(parent, "Как договориться о занятии", "Выберите направление и свяжитесь с тренером. Посещение согласовывается с секцией лично. Просмотр расписания и расчёт цены не бронируют место. Оплата на сайте не принимается.");
    section(parent, "Что уточнить до оплаты", "Запросите условия договора, длительность и стоимость занятий, способы оплаты, правила переноса, отмены и возврата средств. Обсудите доступные льготы и дополнительные услуги, если они нужны.");
  }
  const feedback = section(parent, "Вопросы и обращения", clean(legal.claimsAddress) ? "Адрес для направления претензий — " + clean(legal.claimsAddress) + "." : "До оплаты уточните у исполнителя адрес для направления претензий.");
  addContact(feedback, data, "Написать тренеру в Telegram");
  const sources = section(parent, "Права потребителя", "");
  link(sources, "Правила оказания физкультурно-оздоровительных услуг · Постановление Правительства РФ № 129 от 30.01.2023", "https://zpp.rospotrebnadzor.ru/npa/regional/435399");
  link(sources, "Закон РФ «О защите прав потребителей»", "https://www.consultant.ru/document/cons_doc_LAW_305/");
}

const renderLegal = { privacy: showPrivacy, requisites: showDetails, terms: showTerms };
const mountedLegal = new WeakMap();

export function mountLegal(container, data) {
  if (!container) return;
  const existing = mountedLegal.get(container);
  if (existing) {
    existing(data);
    return;
  }
  const nav = node("nav", "ak-legal__links");
  nav.setAttribute("aria-label", "Правовая информация");
  const dialog = node("dialog", "ak-legal__dialog");
  const title = node("h2", "ak-legal__title");
  title.id = "ak-legal-document-title";
  title.tabIndex = -1;
  dialog.setAttribute("aria-labelledby", title.id);
  const head = node("div", "ak-legal__header");
  const close = node("button", "ak-legal__close", "×");
  close.type = "button";
  close.setAttribute("aria-label", "Закрыть документ");
  head.append(title, close);
  const body = node("div", "ak-legal__body");
  dialog.append(head, body);
  let currentData = data;
  let activeKey = "";
  let opener;
  function syncFromLocation() {
    const key = window.location.hash.slice(1);
    if (!Object.hasOwn(legalTitles, key)) {
      activeKey = "";
      if (dialog.open) dialog.close();
      return;
    }
    if (activeKey === key && dialog.open) return;
    activeKey = key;
    title.textContent = legalTitles[key];
    body.replaceChildren();
    renderLegal[key](body, currentData);
    if (!dialog.open) dialog.showModal();
    body.scrollTop = 0;
    title.focus({ preventScroll: true });
  }
  function dismiss() {
    if (!dialog.open) return;
    if (window.history.state?.akLegalDoc === activeKey) {
      window.history.back();
    } else {
      const url = new URL(window.location.href);
      url.hash = "";
      window.history.replaceState(window.history.state, "", url);
      syncFromLocation();
    }
  }
  close.addEventListener("click", dismiss);
  dialog.addEventListener("cancel", event => {
    event.preventDefault();
    dismiss();
  });
  dialog.addEventListener("click", event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dismiss();
  });
  dialog.addEventListener("close", () => opener?.focus({ preventScroll: true }));
  for (const [key, label] of Object.entries(legalTitles)) {
    const anchor = node("a", "ak-legal__trigger", label);
    anchor.href = "#" + key;
    anchor.setAttribute("aria-haspopup", "dialog");
    anchor.addEventListener("click", event => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      opener = anchor;
      if (window.location.hash !== anchor.hash) {
        window.history.pushState({ ...window.history.state, akLegalDoc: key }, "", anchor.hash);
      }
      syncFromLocation();
    });
    nav.append(anchor);
  }
  container.replaceChildren(nav, dialog);
  mountedLegal.set(container, nextData => {
    currentData = nextData;
    if (dialog.open && activeKey) {
      const previousScroll = body.scrollTop;
      body.replaceChildren();
      renderLegal[activeKey](body, currentData);
      body.scrollTop = previousScroll;
    }
  });
  window.addEventListener("hashchange", syncFromLocation);
  syncFromLocation();
}
