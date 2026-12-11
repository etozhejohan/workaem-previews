import { openEditor, login, logout, saveContent, uploadMedia, mediaUrl, isDemo } from './store.mjs?v=atelier5';
import { closeDraftPreview, openDraftPreview, previewPages } from './draft-preview.mjs?v=atelier6';
import { mountAdminOverview } from './admin-overview.mjs?v=atelier6';
import { selectFeaturedProjects } from './showcase.mjs?v=atelier6';
import { isVideoFrame, projectImages } from './project-media.mjs?v=atelier5';
import { ensureProjectSlugs, newProjectSlug } from './project-link.mjs?v=atelier6';
import { frameCaption, projectFormats, uploadProjectFrames } from './admin-project-media.mjs?v=atelier5';
import { telegramProfile } from './contact.mjs';
import { practiceStartDefaults } from './practice-page.mjs?v=atelier6';
import { contactDefaults } from './contact-page.mjs?v=atelier6';

const byId = id => document.getElementById(id);
const nav = byId('admin-nav');
const editor = byId('editor');
const loginPanel = byId('login-panel');
const workspace = byId('workspace');
const save = byId('save');
const previewDraft = byId('preview-draft');
const sections = {
  overview: ['Обзор', ''],
  profile: ['Главная', 'Имя, заголовок и фотография на первом экране.'],
  navigation: ['Меню и кнопки', 'Подписи в основном меню, на первом экране, в контактах и подвале сайта.'],
  practice: ['О практике', 'Представление автора и направления проектирования.'],
  projects: ['Проекты', 'Добавьте описание, кадры и ссылку на публикацию. Для карточки можно загрузить отдельную обложку или оставить первый кадр.'],
  rates: ['Калькулятор', 'Задайте состав пакетов, цену за сотку и минимальную стоимость. Укажите период действия цен.'],
  media: ['Фото и видео', 'Подберите материалы для галереи и подпишите, что происходит в кадре.'],
  reviews: ['Отзывы', 'Публикуйте отзывы, для размещения которых получили разрешение автора.'],
  contact: ['Контакты', 'Укажите, куда посетителю написать по поводу проекта.'],
  legal: ['Реквизиты и политика', 'Заполните сведения действительного владельца сайта и исполнителя услуг.'],
};
const labels = {
  name: 'Имя', role: 'Подпись над заголовком', headline: 'Заголовок', accent: 'Выделенная строка заголовка',
  lead: 'Вступительный текст', heroImage: 'Обложка', heroAlt: 'Описание обложки для экранного диктора',
  heroCaption: 'Подпись на обложке', brandLogo: 'Логотип',
  navHome: 'Пункт меню «Главная»', navPractice: 'Пункт меню «Практика»', navProjects: 'Пункт меню «Проекты»',
  navCalculator: 'Пункт меню «Калькулятор»', navContact: 'Пункт меню «Контакт»',
  heroPrimaryAction: 'Главная кнопка обложки', heroSecondaryAction: 'Вторая кнопка обложки',
  contactAction: 'Кнопка связи', footerEditorLabel: 'Ссылка на редактор в подвале',
  category: 'Категория проекта', kind: 'Тип кадра', cover: 'Обложка проекта', coverAlt: 'Описание обложки проекта',
  calculatorDefaultArea: 'Начальная площадь, сотки',
  calculatorTariffStatus: 'Статус тарифов',
  aboutTitle: 'Заголовок раздела', aboutText: 'Об авторе', architectureTitle: 'Название архитектурного направления',
  aboutStartTitle: 'Заголовок блока подготовки', aboutStartText: 'Введение к подготовке',
  architectureChecklistText: 'Подготовка к проекту дома, по одному пункту в строке',
  interiorChecklistText: 'Подготовка к интерьеру, по одному пункту в строке',
  landscapeChecklistText: 'Подготовка к саду, по одному пункту в строке',
  contactChecklistTitle: 'Заголовок списка вложений',
  contactHouseTips: 'Что приложить для дома, по одному пункту в строке',
  contactInteriorTips: 'Что приложить для интерьера, по одному пункту в строке',
  contactGardenTips: 'Что приложить для сада, по одному пункту в строке',
  architectureText: 'Описание архитектурного направления', architectureUrl: 'Ссылка на архитектурный проект',
  interiorTitle: 'Название направления интерьеров', interiorText: 'Описание направления интерьеров',
  interiorUrl: 'Ссылка на проект интерьера', landscapeTitle: 'Название ландшафтного направления',
  landscapeText: 'Описание ландшафтного направления', landscapeUrl: 'Ссылка на ландшафтный проект',
  projectsTitle: 'Заголовок портфолио', projectsIntro: 'Вступление', featuredTitle: 'Заголовок избранных проектов',
  calculatorTitle: 'Заголовок калькулятора', calculatorIntro: 'Описание калькулятора', calculatorPeriod: 'Период действия цен',
  mediaTitle: 'Заголовок галереи', mediaIntro: 'Описание галереи', reviewsTitle: 'Заголовок отзывов',
  contactTitle: 'Заголовок раздела', contactIntro: 'Приглашение к общению', telegram: 'Ссылка на Telegram',
  operator: 'ФИО или наименование исполнителя', status: 'Статус исполнителя', inn: 'ИНН',
  registration: 'ОГРН или ОГРНИП', authority: 'Регистрирующий орган', address: 'Адрес исполнителя',
  email: 'Электронная почта', hours: 'Часы работы', policy: 'Политика обработки персональных данных',
  siteOwner: 'Владелец сайта', siteAddress: 'Адрес владельца сайта', siteEmail: 'Почта владельца сайта',
  title: 'Название', location: 'Место', description: 'Описание', source: 'Ссылка на исходную публикацию',
  caption: 'Подпись', alt: 'Описание изображения', rate: 'Цена за сотку, ₽', minimum: 'Минимальная стоимость, ₽',
  src: 'Файл', poster: 'Обложка видео', text: 'Текст отзыва', project: 'Название проекта',
};
const navDefaults = {
  navHome:'Главная', navPractice:'Практика', navProjects:'Проекты', navCalculator:'Калькулятор', navContact:'Контакт',
  heroPrimaryAction:'Смотреть работы', heroSecondaryAction:'Рассчитать проект',
  contactAction:'Написать в Telegram', footerEditorLabel:'Демо редактора', showPracticePage:true, showEstimatePage:true,
};
const optionalPages = {practice:'showPracticePage',estimate:'showEstimatePage'};
const selectOptions = {
  category: [['','Без категории'],['architecture','Архитектура'],['interior','Интерьер'],['landscape','Ландшафт'],['other','Другое']],
  kind: [['auto','Определить автоматически'],['view','Вид проекта'],['plan','План или чертёж'],['video','Видео']],
  calculatorTariffStatus: [['archive','Архивные тарифы'],['current','Действующие тарифы']],
};
const practiceKey = key => /^(practice|about|landscape|architecture|interior)/u.test(key);
const copySection = key => {
  if (Object.hasOwn(navDefaults,key)) return 'navigation';
  if (key === 'featuredTitle') return 'projects';
  for (const [prefix, tab] of [['projects','projects'], ['calculator','rates'], ['media','media'], ['reviews','reviews'], ['contact','contact']]) {
    if (key.startsWith(prefix)) return tab;
  }
  return 'profile';
};
const numeric = new Set(['rate', 'minimum']);
const objectIds = new WeakMap();
const detailStates = new WeakMap();
const uploadResults = new WeakMap();
let sequence = 0;
let draft, revision, dirty = false, busy = '', conflict = false;
let current = Object.hasOwn(sections, location.hash.slice(1)) ? location.hash.slice(1) : 'overview';
let statusTimer;
let schemaPromise;

function node(tag, className = '', value = '') {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (value) element.textContent = value;
  return element;
}
function button(text, cls, action) {
  const control = node('button', cls, text);
  control.type = 'button';
  control.addEventListener('click', action);
  return control;
}
function idFor(object, key) {
  if (!objectIds.has(object)) objectIds.set(object, ++sequence);
  return 'field-' + objectIds.get(object) + '-' + key;
}
function status(text, tone = 'success', temporary = tone === 'success') {
  const output = byId('status');
  clearTimeout(statusTimer);
  output.dataset.tone = tone;
  output.textContent = text;
  if (temporary) statusTimer = setTimeout(() => { output.textContent = ''; }, 6500);
}
function controls() {
  const pending = Boolean(busy);
  save.disabled = pending || !dirty || conflict;
  previewDraft.disabled = pending || !draft;
  editor.inert = pending;
  nav.inert = pending;
  byId('logout').disabled = pending;
  byId('login-form').querySelector('button').disabled = pending && !loginPanel.hidden;
  editor.setAttribute('aria-busy', String(pending));
  const state = busy || (conflict ? 'conflict' : dirty ? 'dirty' : 'saved');
  const unsaved = byId('unsaved');
  const savedIndicator = byId('saved-indicator');
  savedIndicator.closest('.save-state').dataset.state = state;
  unsaved.hidden = state !== 'dirty' && state !== 'conflict';
  savedIndicator.hidden = !unsaved.hidden;
  const output = unsaved.hidden ? savedIndicator : unsaved;
  const text = {saving:'Сохраняем…', uploading:'Загружаем…', previewing:'Открываем черновик…', loading:'Загрузка…',
    saved:'Сохранено', dirty:'Есть изменения', conflict:'Конфликт версий'}[state];
  if (output.textContent !== text) output.textContent = text;
}
function setBusy(next = '') {
  busy = next;
  controls();
}
function markChanged() {
  dirty = true;
  controls();
}
function activate(tab, focus = false) {
  current = tab;
  history.replaceState(null, '', '#' + tab);
  for (const item of nav.children) {
    if (item.dataset.section === tab) {
      item.setAttribute('aria-current', 'page');
      if (nav.scrollWidth > nav.clientWidth) {
        const viewport = nav.getBoundingClientRect();
        const selected = item.getBoundingClientRect();
        if (selected.left < viewport.left) nav.scrollLeft += selected.left - viewport.left - 12;
        else if (selected.right > viewport.right) nav.scrollLeft += selected.right - viewport.right + 12;
      }
    } else item.removeAttribute('aria-current');
  }
  byId('page-title').textContent = sections[tab][0];
  render();
  if (focus) byId('page-title').focus();
}
function enterWorkspace() {
  loginPanel.hidden = true;
  workspace.hidden = false;
  byId('demo-note').hidden = !isDemo;
  byId('mode-label').textContent = isDemo ? 'Демонстрационная панель' : 'Панель владельца';
  byId('view-site').href = isDemo ? './studio.html?demo=1' : './studio.html';
  byId('logout').hidden = isDemo;
  save.textContent = isDemo ? 'Сохранить в демо' : 'Опубликовать';
  activate(current);
  controls();
}
function showLogin(message = '') {
  workspace.hidden = true;
  loginPanel.hidden = false;
  byId('login-error').textContent = message;
  controls();
}
function readShape() {
  schemaPromise ??= fetch(new URL('content.json', import.meta.url), {cache:'no-cache'}).then(async response => {
    if (!response.ok) throw new Error('Не удалось загрузить список полей редактора. Обновите страницу.');
    return response.json();
  }).catch(error => { schemaPromise = undefined; throw error; });
  return schemaPromise;
}
async function loadResult(result) {
  const shape = await readShape();
  const content = structuredClone(result.content);
  const defaults = {
    profile:{brandLogo:'assets/favicon.svg',...practiceStartDefaults},
    copy:{...navDefaults,...contactDefaults,calculatorTariffStatus:'archive',calculatorDefaultArea:'10',featuredTitle:'Избранные проекты'},
    contact:{}, legal:{},
  };
  for (const [group, values] of Object.entries(defaults)) {
    const obj = content[group] ??= {};
    for (const [key, value] of Object.entries(values)) obj[key] ??= value;
    for (const [key, value] of Object.entries(shape[group] || {})) {
      if (typeof value === 'string') obj[key] ??= '';
      else if (typeof value === 'boolean') obj[key] ??= false;
      else if (typeof value === 'number') obj[key] ??= 0;
    }
  }
  for (const group of ['projects','rates','media','reviews']) content[group] ??= [];
  for (const project of content.projects) {
    project.category ??= '';
    project.frames ??= [];
    for (const frame of project.frames) {
      if (isVideoFrame(frame)) frame.kind = 'video';
      else frame.kind ??= 'auto';
    }
  }
  ensureProjectSlugs(content.projects);
  for (const rate of content.rates) rate.minimum ??= 0;
  draft = content;
  revision = result.revision;
  dirty = false;
  conflict = false;
}
function isLong(key) {
  return /(?:Intro|Text|Description|Tips)$/u.test(key) || ['lead','text','policy','description'].includes(key);
}
function validate(key, value) {
  if (key === 'calculatorDefaultArea') {
    const text = String(value ?? '').replace(',', '.');
    const area = Number(text);
    if (!/^\d+(?:\.\d{1,2})?$/u.test(text) || area < 0.01 || area > 100000) return 'Введите площадь от 0,01 до 100 000 соток с точностью до сотой.';
  }
  if (numeric.has(key)) {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return 'Введите неотрицательное число.';
    return key === 'rate' && value === 0 ? 'Цена за сотку должна быть больше нуля.' : '';
  }
  if (typeof value !== 'string' || value.trim() === '') return '';
  const s = value.trim();
  if (key === 'inn') {
    if (!/^(?:\d{10}|\d{12})$/u.test(s)) return 'В ИНН должно быть 10 или 12 цифр.';
    const weights = [2,4,10,3,5,9,4,6,8];
    const matches = weights => weights.reduce((sum, weight, i) => sum + Number(s[i]) * weight, 0) % 11 % 10 === Number(s[weights.length]);
    if (/^0+$/u.test(s) || !(s.length === 10 ? matches(weights) : matches([7,...weights]) && matches([3,7,...weights]))) {
      return 'Контрольные цифры ИНН не совпадают. Сверьте номер с реквизитами.';
    }
  }
  if (key === 'registration' && !/^(?:\d{13}|\d{15})$/u.test(s)) return 'Укажите 13 цифр ОГРН или 15 цифр ОГРНИП.';
  if (/email$/iu.test(key) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(s)) return 'Проверьте электронный адрес.';
  if (key === 'telegram') return telegramProfile(s) ? '' : 'Укажите ссылку на профиль вида https://t.me/имя.';
  if (/(?:Url|^source$)/u.test(key)) {
    try {
      const url = new URL(s);
      if (!/^https:\/\//iu.test(s) || url.protocol !== 'https:' || url.username || url.password) throw new Error();
    }
    catch { return 'Укажите полную ссылку, начинающуюся с https://.'; }
  }
  return '';
}
function field(object, key, name = labels[key] || key, onChange = null) {
  const long = isLong(key);
  const label = node('label', 'field' + (long ? ' field--wide' : ''));
  const choices = selectOptions[key];
  const control = node(choices ? 'select' : long ? 'textarea' : 'input');
  control.id = idFor(object, key);
  label.htmlFor = control.id;
  if (choices) {
    for (const [value,name] of choices) {
      const option = node('option','',name);
      option.value = value;
      control.append(option);
    }
  } else if (long) control.rows = key === 'policy' ? 8 : 3;
  else if (key === 'calculatorDefaultArea') { control.type = 'number'; control.inputMode = 'decimal'; control.min = '0.01'; control.max = '100000'; control.step = '0.01'; }
  else if (numeric.has(key)) { control.type = 'number'; control.min = '0'; control.step = 'any'; }
  else if (key === 'inn' || key === 'registration') control.inputMode = 'numeric';
  else if (/email$/iu.test(key)) control.type = 'email';
  else if (/(?:Url|^source$|^telegram$)/u.test(key)) { control.type = 'url'; control.placeholder = 'https://'; }
  control.value = key === 'calculatorDefaultArea' ? String(object[key] ?? '').replace(',', '.') : object[key] ?? '';
  control.addEventListener(choices ? 'change' : 'input', () => {
    const previous = object[key];
    object[key] = numeric.has(key) && control.value !== '' ? control.valueAsNumber : control.value;
    if (onChange?.(previous) === false) {
      object[key] = previous;
      control.value = previous;
      return;
    }
    control.setCustomValidity(validate(key, object[key]));
    markChanged();
  });
  label.append(node('span', 'field-label', name), control);
  return label;
}
function fieldGrid() { return node('div', 'field-grid'); }
function detailsGroup(item, name, fields, openByDefault = true) {
  const details = node('details', 'field--wide editor-details');
  details.open = detailStates.get(item) ?? openByDefault;
  let previousState = details.open;
  const grid = fieldGrid();
  grid.append(...fields);
  details.append(node('summary','',name),grid);
  details.addEventListener('toggle', () => {
    if (!details.isConnected || previousState === details.open) return;
    previousState = details.open;
    detailStates.set(item,details.open);
  });
  return details;
}

function priceType(item) {
  const label = node('label','field');
  const control = node('select');
  control.id = idFor(item,'startingAt');
  label.htmlFor = control.id;
  for (const [value,name] of [['fixed','Расчётное значение'],['from','Стоимость от']]) {
    const option = node('option','',name);
    option.value = value;
    control.append(option);
  }
  control.value = item.startingAt ? 'from' : 'fixed';
  control.addEventListener('change',() => { item.startingAt = control.value === 'from'; markChanged(); });
  label.append(node('span','field-label','Отображение цены'),control);
  return label;
}

function uploadField(object, key, kind, name = labels[key], options = {}) {
  const {fallback = '', videoFallback = false, poster = object.poster, position = 1} = options;
  const mixed = kind === 'frame';
  const box = node('div', 'media-field field--wide');
  const preview = node('div', 'media-preview');
  const label = node('label', 'field');
  const input = node('input');
  input.id = idFor(object, key);
  label.htmlFor = input.id;
  input.type = 'file';
  input.accept = mixed ? projectFormats : kind === 'video' ? 'video/mp4,video/webm' : 'image/jpeg,image/png,image/webp';
  const refresh = async () => {
    preview.replaceChildren();
    const raw = object[key] || fallback;
    if (!raw) return;
    try {
      const url = await mediaUrl(raw);
      if (!url || raw !== (object[key] || fallback)) return;
      const candidate = new URL(url, location.href);
      if (!['https:','blob:'].includes(candidate.protocol) && candidate.origin !== location.origin) return;
      const video = mixed ? isVideoFrame(object) : kind === 'video' || (!object[key] && videoFallback);
      const picture = node(video ? 'video' : 'img');
      if (video) {
        picture.controls = true;
        picture.preload = 'metadata';
        picture.playsInline = true;
        if (poster) picture.poster = await mediaUrl(poster) || '';
      }
      else { picture.alt = 'Предпросмотр изображения'; picture.loading = 'lazy'; }
      picture.addEventListener('error', () => { preview.textContent = 'Предпросмотр файла недоступен.'; }, {once:true});
      picture.src = candidate.href;
      preview.replaceChildren(picture);
    } catch { preview.textContent = 'Предпросмотр файла недоступен.'; }
  };
  void refresh();
  label.append(node('span', 'field-label', name), input);
  const fallbackMessage = fallback && !object[key] ? (videoFallback ? 'У проекта есть видео. Можно добавить фотообложку. ' : 'Для обложки выбран первый фотокадр. ') : '';
  const allowed = mixed ? 'Можно заменить кадр фотографией или видео.' : kind === 'video' ? 'Видео MP4 или WebM, до 64 МиБ.' : 'Изображение JPG, PNG или WebP, до 12 МиБ.';
  const hint = node('small', 'field-hint', fallbackMessage + allowed);
  const fileControls = mixed ? node('div','frame-file-picker') : box;
  box.append(preview);
  fileControls.append(label,hint);
  if (object[key]) fileControls.append(button('Убрать файл', 'btn-small remove-button', () => {
    object[key] = ''; markChanged(); render();
    document.getElementById(idFor(object, key))?.focus();
  }));
  if (mixed) {
    box.classList.add('frame-contents');
    const details = detailsGroup(object,'Файл и описание',[fileControls,options.typeField,options.descriptionField],!object[key]);
    details.classList.add('frame-details');
    box.append(options.captionField,details);
  }
  input.addEventListener('change', async () => {
    const file = input.files[0];
    if (!file || busy) return;
    if (!mixed && !file.type.startsWith(kind === 'video' ? 'video/' : 'image/')) {
      input.value = '';
      status(kind === 'video' ? 'Выберите видеофайл.' : 'Выберите файл изображения.', 'error');
      return;
    }
    setBusy('uploading');
    status('Загружаем файл…', 'wait');
    let updated = false;
    try {
      const src = await uploadMedia(file);
      object[key] = src;
      if (mixed) {
        if (file.type.startsWith('video/')) object.kind = 'video';
        else if (object.kind === 'video') object.kind = 'auto';
        if (!object.caption) object.caption = frameCaption(file,position);
      }
      markChanged();
      render();
      updated = true;
      status('Файл добавлен. Сохраните изменения, чтобы показать его на сайте.');
    } catch (error) {
      input.value = '';
      errorStatus(error);
    } finally {
      setBusy();
      if (updated && mixed) byId(idFor(object,'caption'))?.focus({preventScroll:true});
    }
  });
  return box;
}
function renderObject(area, object, keep = () => true) {
  const grid = fieldGrid();
  for (const [key, val] of Object.entries(object || {})) {
    if (!keep(key) || typeof val === 'object' && val !== null) continue;
    if (key === 'heroImage' || key === 'brandLogo') grid.append(uploadField(object, key, 'photo'));
    else grid.append(field(object, key));
  }
  if (grid.children.length) area.append(grid);
}
function pageVisibility(copy) {
  const group = node('fieldset','page-visibility');
  group.append(node('legend','','Страницы сайта'));
  for (const [page,key] of Object.entries(optionalPages)) {
    const label = node('label','page-visibility-row');
    const input = node('input');
    input.id = idFor(copy,key);
    input.type = 'checkbox';
    input.checked = copy[key] !== false;
    input.addEventListener('change',() => {
      copy[key] = input.checked;
      markChanged();
    });
    label.htmlFor = input.id;
    label.append(input,node('span','','Показывать страницу «' + previewPages[page] + '»'));
    group.append(label);
  }
  group.append(node('p','field-hint','Если снять обе отметки, останутся «Главная», «Портфолио» и «Контакт». При отключённом калькуляторе кнопки расчёта ведут к контактам.'));
  return group;
}

const lists = {
  projects: { heading: 'Проекты портфолио', single: 'Проект', add: 'Добавить проект', empty: 'Пока нет проектов.', create: () => ({slug:newProjectSlug(),title:'',category:'',location:'',description:'',source:'',cover:'',coverAlt:'',frames:[]}) },
  frames: { heading: 'Кадры проекта', single: 'Кадр', add: 'Добавить кадр', empty: 'Добавьте визуализацию или план проекта.', create: () => ({src:'',kind:'auto',caption:'',alt:''}) },
  rates: { heading: 'Пакеты проектирования', single: 'Пакет', add: 'Добавить пакет', empty: 'Пока нет тарифов для расчёта.', create: () => ({name:'',rate:0,minimum:0,description:'',source:'',startingAt:false}) },
  media: { heading: 'Материалы галереи', single: 'Материал', add: 'Добавить материал', empty: 'Загрузите первую фотографию или видео.', create: () => ({kind:'photo',src:'',title:'',description:'',poster:''}) },
  reviews: { heading: 'Опубликованные отзывы', single: 'Отзыв', add: 'Добавить отзыв', empty: 'Отзывы появятся на сайте после добавления.', create: () => ({name:'',text:'',project:''}) },
};
function listName(key, item, i) {
  const text = item.title || item.name || item.caption;
  return typeof text === 'string' && text.trim() ? text.trim() : lists[key].single + ' ' + (i + 1);
}
function firstControl(key, item) {
  return idFor(item, ({projects:'title',frames:item.src ? 'caption' : 'src',rates:'name',media:'kind',reviews:'name'})[key]);
}
function setFeaturedState(input, hint, selected, count) {
  input.checked = selected;
  input.disabled = !selected && count >= 3;
  hint.hidden = !input.disabled;
  if (input.disabled) input.setAttribute('aria-describedby',hint.id);
  else input.removeAttribute('aria-describedby');
}
function refreshFeaturedFields() {
  const selected = selectFeaturedProjects(draft.projects);
  for (const project of draft.projects) {
    const input = byId(idFor(project,'featured'));
    if (input) setFeaturedState(input,byId(input.id + '-hint'),selected.includes(project),selected.length);
  }
}
function featuredField(project, featured) {
  const field = node('div','field');
  const label = node('label','featured-field');
  const input = node('input');
  input.type = 'checkbox';
  input.id = idFor(project,'featured');
  label.htmlFor = input.id;
  label.append(input, node('span','field-label','На главной'));
  const hint = node('small','field-hint','Выбрано три проекта. Чтобы добавить этот, снимите отметку у одного из выбранных.');
  hint.id = input.id + '-hint';
  setFeaturedState(input,hint,featured.includes(project),featured.length);
  field.append(label,hint);
  input.addEventListener('change', () => {
    const currentSelection = selectFeaturedProjects(draft.projects);
    for (const other of draft.projects) other.featured = currentSelection.includes(other);
    project.featured = input.checked;
    markChanged();
    refreshFeaturedFields();
  });
  return field;
}
function projectFiles(project) {
  const section = node('section','project-media-upload field--wide');
  const label = node('label','project-upload-label','Добавить фото и видео');
  const input = node('input','project-media-input');
  input.type = 'file';
  input.accept = projectFormats;
  input.multiple = true;
  input.id = idFor(project,'files');
  label.htmlFor = input.id;
  const hint = node('p','project-upload-hint','Выберите несколько файлов. Фотографии JPG, PNG, WebP до 12 МиБ и видео MP4, WebM до 64 МиБ каждое.');
  hint.id = input.id + '-hint';
  input.setAttribute('aria-describedby',hint.id);
  const report = node('p','project-upload-result');
  report.setAttribute('role','status');
  const errors = node('ul','project-upload-errors');
  const result = uploadResults.get(project);
  if (result) {
    section.dataset.uploadState = result.errors.length ? 'error' : 'success';
    report.textContent = result.summary;
    for (const {name,message} of result.errors) {
      const line = node('li','project-file-status',name + ' — ' + message);
      line.dataset.status = 'error';
      errors.append(line);
    }
  }
  input.addEventListener('change',async () => {
    const files = Array.from(input.files);
    if (busy || !files.length) return;
    const progress = text => { report.textContent = text; status(text,'wait'); };
    setBusy('uploading');
    section.dataset.uploadState = 'working';
    errors.replaceChildren();
    try {
      const result = await uploadProjectFrames(project.frames,files,{upload:uploadMedia,progress,onAdded:markChanged});
      const counts = ['Добавлено: ' + result.added];
      if (result.skipped) counts.push('уже в проекте: ' + result.skipped);
      if (result.errors.length) counts.push('не удалось загрузить: ' + result.errors.length);
      result.summary = counts.join(', ') + '.';
      uploadResults.set(project,result);
      render();
      status(result.summary + (result.added ? ' Сохраните изменения.' : ''), result.errors.length ? 'error' : 'success', true);
      if (result.interrupted) errorStatus(result.interrupted);
    } catch (error) {
      errorStatus(error);
    } finally { setBusy(); }
  });
  section.append(label,hint,input,report,errors);
  return section;
}
function buildRow(key, item, titleChanged, featured, index, parent) {
  const grid = fieldGrid();
  switch (key) {
    case 'projects': {
      const photo = projectImages(item)[0];
      const clip = !photo && item.frames?.find(frame => frame.src && isVideoFrame(frame));
      grid.append(field(item, 'title', 'Название проекта', titleChanged), field(item, 'category', labels.category, refreshFeaturedFields),
        projectFiles(item),field(item, 'location'), featuredField(item,featured),
        field(item, 'description'), uploadField(item,'cover','photo',labels.cover,{fallback:photo?.src || clip?.src,videoFallback:Boolean(clip)}),
        detailsGroup(item,'Источник и описание обложки',[field(item,'source'),field(item,'coverAlt')]));
      break;
    }
    case 'frames': {
      const wasVideo = isVideoFrame(item);
      const select = field(item,'kind',labels.kind, () => {
        if (item.src && wasVideo !== (item.kind === 'video')) {
          status('Для смены формата выберите новый файл в этом кадре. Текущий останется до успешной замены.');
          byId(idFor(item,'src')).focus();
          return false;
        }
        render();
        byId(idFor(item,'kind'))?.focus();
      });
      grid.append(uploadField(item,'src','frame',wasVideo ? 'Видео кадра' : 'Изображение кадра',{
        position:index + 1,poster:parent.cover,typeField:select,
        captionField:field(item,'caption',labels.caption,titleChanged),descriptionField:field(item,'alt',wasVideo ? 'Описание видео' : labels.alt),
      }));
      break;
    }
    case 'rates':
      grid.append(field(item, 'name', 'Название пакета', titleChanged), field(item, 'description'), field(item, 'rate'),
        field(item, 'minimum'), priceType(item), field(item, 'source', 'Ссылка на публикацию тарифа'));
      break;
    case 'reviews':
      grid.append(field(item, 'name', 'Имя автора', titleChanged), field(item, 'project'), field(item, 'text'));
      break;
    case 'media': {
      const label = node('label','field');
      const select = node('select');
      select.id = idFor(item,'kind');
      label.htmlFor = select.id;
      for (const [value, text] of [['photo','Фотография'], ['video','Видео']]) {
        const opt = node('option','',text);
        opt.value = value;
        select.append(opt);
      }
      select.value = item.kind;
      select.addEventListener('change', () => {
        if ((item.src || item.poster) && !confirm('Сменить тип материала и очистить прикреплённые файлы этой карточки?')) {
          select.value = item.kind;
          return;
        }
        item.kind = select.value;
        item.src = '';
        item.poster = '';
        markChanged();
        render();
        document.getElementById(select.id)?.focus();
      });
      label.append(node('span','field-label','Тип материала'),select);
      grid.append(label, field(item, 'title', 'Название материала', titleChanged), field(item, 'description'),
        uploadField(item, 'src', item.kind, item.kind === 'video' ? 'Видеофайл' : 'Фотография'));
      if (item.kind === 'video') grid.append(detailsGroup(item,'Обложка видео',[uploadField(item,'poster','photo','Обложка видео')]));
      break;
    }
  }
  return grid;
}
function addItem(key, items, tab = current) {
  if (key === 'frames' && items.length >= 500) { status('В одном проекте можно разместить до 500 кадров.','error'); return; }
  const item = lists[key].create();
  if (key === 'projects' && items.some(project => typeof project.featured === 'boolean')) item.featured = false;
  items.push(item);
  markChanged();
  if (current === tab) render();
  else activate(tab);
  document.getElementById(firstControl(key, item))?.focus();
}
function listView(key, items, parent = null) {
  const config = lists[key];
  const group = node('section', 'collection');
  group.dataset.collection = key;
  const top = node('div', 'card-head');
  const add = button(config.add, 'btn-small add-button', () => addItem(key,items));
  add.id = idFor(items,'add');
  top.append(node('h2','card-title',config.heading), add);
  group.append(top);
  const list = node('div','collection-list');
  const featured = key === 'projects' ? selectFeaturedProjects(items) : [];
  if (!items.length) list.append(node('p','empty-note',config.empty));
  items.forEach((item, index) => {
    const card = node('article','editor-card');
    if (key === 'projects') card.classList.add('project-card');
    const header = node('div','card-head');
    const name = node('h3','card-title',listName(key,item,index));
    const actions = node('div','card-actions');
    const remove = button('Удалить', 'btn-small remove-button', () => {
      if (!confirm('Удалить «' + listName(key,item,index) + '»? Изменение вступит в силу после сохранения.')) return;
      items.splice(index, 1);
      markChanged(); render();
      const other = items[index] || items[index-1];
      document.getElementById(other ? firstControl(key,other) : add.id)?.focus();
    });
    for (const delta of [-1, 1]) {
      if (items.length < 2) break;
      const move = button(delta < 0 ? 'Выше' : 'Ниже','btn-small',() => {
        [items[index],items[index+delta]] = [items[index+delta],items[index]];
        markChanged(); render();
        document.getElementById(firstControl(key,item))?.focus();
      });
      move.disabled = !items[index+delta];
      actions.append(move);
    }
    actions.append(remove);
    if (key === 'frames') {
      const video = isVideoFrame(item);
      card.classList.add('frame-card');
      card.dataset.mediaKind = video ? 'video' : 'photo';
      const heading = node('div','frame-heading');
      heading.append(name,node('span','frame-badge',video ? 'Видео' : 'Фото'));
      header.append(heading,actions);
    } else header.append(name,actions);
    card.append(header, buildRow(key, item, () => { name.textContent = listName(key,item,index); }, featured,index,parent));
    if (key === 'projects') card.append(listView('frames', item.frames ??= [],item));
    list.append(card);
  });
  group.append(list);
  return group;
}
function render() {
  const content = node('section','editor-section');
  if (current === 'overview') {
    mountAdminOverview(content,draft,{
      previewPages, preview: showDraft,
      pageVisible: page => draft.copy[optionalPages[page]] !== false,
      navigate: section => activate(section,true),
      create: section => addItem(section,draft[section],section),
      editProject: index => {
        const project = draft.projects[index];
        if (!project) return;
        activate('projects');
        document.getElementById(firstControl('projects',project))?.focus();
      },
      mediaUrl,
    });
  } else content.append(node('p','editor-intro',sections[current][1]));
  if (current === 'profile' || current === 'practice') renderObject(content, draft.profile, key => practiceKey(key) === (current === 'practice'));
  if (current === 'navigation') content.append(pageVisibility(draft.copy));
  renderObject(content, draft.copy, key => copySection(key) === current && !Object.values(optionalPages).includes(key));
  if (current === 'contact' || current === 'legal') renderObject(content, draft[current]);
  if (Object.hasOwn(lists,current)) content.append(listView(current,draft[current] ??= []));
  if (conflict) conflictTools(content);
  editor.replaceChildren(content);
}
function conflictTools(area) {
  const actions = node('div','editor-actions inline-confirm');
  const download = button('Скачать свой черновик', 'btn-small', () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(draft,null,2)], {type:'application/json'}));
    const link = node('a');
    link.href = url; link.download = 'marina-draft.json'; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  const reload = button('Открыть свежую версию','btn-small',async () => {
    if (!confirm('Заменить текущий черновик опубликованной версией?')) return;
    setBusy('loading');
    try { await loadResult(await openEditor()); enterWorkspace(); status('Открыта последняя сохранённая версия.'); }
    catch (error) { errorStatus(error); }
    finally { setBusy(); }
  });
  actions.append(node('p','field-hint','Кто-то уже обновил сайт. Сохраните копию своих изменений перед открытием свежей версии.'), download, reload);
  area.prepend(actions);
}
function errorStatus(error) {
  if (error?.status === 401 && !isDemo) {
    status('');
    showLogin('Войдите снова. Ваши правки остались в этой вкладке.');
    return;
  }
  if (error?.status === 409) {
    conflict = true;
    render();
    status('Опубликованная версия изменилась. Выберите действие в редакторе.', 'error');
    return;
  }
  status(error?.message || 'Не удалось выполнить действие. Повторите попытку.', 'error');
}
function validateDraft() {
  const check = (section, object, key) => {
    const message = validate(key,object[key]);
    if (!message) return true;
    activate(section);
    const input = document.getElementById(idFor(object,key));
    const details = input?.closest('details');
    if (details) details.open = true;
    input?.setCustomValidity(message); input?.focus(); input?.reportValidity();
    status(message,'error');
    return false;
  };
  for (const [group, obj] of Object.entries(draft)) {
    if (!(Object.hasOwn(sections,group) || group === 'copy') || !obj || typeof obj !== 'object') continue;
    if (Array.isArray(obj)) {
      for (const item of obj) {
        for (const key of Object.keys(item)) if (typeof item[key] !== 'object' && !check(group,item,key)) return false;
      }
    } else {
      for (const key of Object.keys(obj)) {
        const section = group === 'profile' ? practiceKey(key) ? 'practice' : 'profile' : group === 'copy' ? copySection(key) : group;
        if (!check(section,obj,key)) return false;
      }
    }
  }
  return true;
}
for (const [key,[title]] of Object.entries(sections)) {
  const item = button(title,'admin-nav-item',() => activate(key,true));
  item.dataset.section = key;
  item.title = title;
  nav.append(item);
}
async function showDraft(page = 'studio') {
  if (busy || !draft) return;
  setBusy('previewing');
  try {
    await openDraftPreview(draft,page);
    status('Черновик открыт в отдельной вкладке.');
  } catch (error) {
    status(error?.message || 'Не удалось открыть предпросмотр.', 'error');
  } finally { setBusy(); }
}
previewDraft.addEventListener('click', () => showDraft());
save.addEventListener('click', async () => {
  if (busy || !dirty || conflict || !validateDraft()) return;
  setBusy('saving');
  status('Сохраняем изменения…','wait');
  try {
    await loadResult(await saveContent(draft, revision));
    render();
    status(isDemo ? 'Изменения сохранены в этом браузере. Откройте сайт для просмотра.' : 'Изменения опубликованы.');
  } catch (error) { errorStatus(error); }
  finally { setBusy(); }
});
byId('login-form').addEventListener('submit',async event => {
  event.preventDefault();
  if (busy) return;
  const password = byId('password');
  byId('login-error').textContent = '';
  setBusy('loading');
  try {
    await login(password.value);
    password.value = '';
    if (!draft) await loadResult(await openEditor());
    enterWorkspace();
    if (dirty) status('Вход выполнен. Можно снова сохранить изменения.');
  } catch (error) { showLogin(error?.message || 'Не удалось войти.'); }
  finally { setBusy(); }
});
byId('logout').addEventListener('click',async () => {
  if (busy || dirty && !confirm('Выйти из редактора и отказаться от несохранённых изменений?')) return;
  setBusy('loading');
  closeDraftPreview();
  try {
    await logout();
    draft = undefined; dirty = false; conflict = false;
    editor.replaceChildren();
    status('');
    showLogin();
  } catch (error) { errorStatus(error); }
  finally { setBusy(); }
});
window.addEventListener('beforeunload',event => {
  if (!dirty && !busy) return;
  event.preventDefault(); event.returnValue = '';
});
if (isDemo) loginPanel.hidden = true;
setBusy('loading');
try {
  await loadResult(await openEditor());
  enterWorkspace();
} catch (error) {
  showLogin(error?.status === 401 ? '' : error?.message || 'Не удалось открыть редактор.');
} finally { setBusy(); }
