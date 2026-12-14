import { defaultEditorial, editorialLabels } from './editorial.mjs';
import { isValidInn, innErrorMessage } from './inn.mjs';
import { estimate } from './pricing.mjs';
import { renderProducts, validateProducts } from './products-admin.mjs';
import { renderOrders, loadOrders, resetOrders } from './orders-admin.mjs';
import { createModeration } from './ratings-admin.mjs';
import { remaining, quote } from './orders.mjs';
import * as displayEditor from './layout-admin.mjs';

const $ = (id) => document.getElementById(id);
const staticHost = /(^|\.)github\.io$/i.test(location.hostname) && !document.querySelector('meta[name="content-origin"]')?.content.trim();
const demo = staticHost || new URLSearchParams(location.search).get('demo') === '1';
const viewURL = demo ? './?demo=1' : './';
const catalogURL = demo ? './catalog.html?demo=1' : './catalog.html';
const demoAPI = demo ? import('./demo-admin.mjs') : null;
const configuredOrigin = demo ? '' : document.querySelector('meta[name="content-origin"]')?.content.trim();
let remoteOrigin = '';
let ownerToken = '';
const dirtyGuard = (event) => { event.preventDefault(); event.returnValue = ''; };

const text = (key, label, max, extra = {}) => ({ key, label, type: 'text', max, ...extra });
const prose = (key, label, max, required = false) => text(key, label, max, { type: 'textarea', wide: true, required });
const amount = (key, label, min, max) => ({ key, label, type: 'number', min, max, required: true });
const imageField = (key, label) => ({ key, label, type: 'media', wide: true });
const telegram = (key, label) => text(key, label, 1500, { type: 'url', check: 'telegram', placeholder: 'https://t.me/…' });

const sections = {
  overview: { title: 'Обзор', heading: 'Моя мастерская', intro: 'Управляйте магазином и сайтом мастерской.' },
  orders: { title:'Заказы', intro:'Заказы хранятся в этом браузере. Статусы сохраняются сразу.' },
  ratings: { title:'Отзывы о товарах', intro:'Проверяйте анонимные оценки и отзывы из карточек товаров перед публикацией.' },
  products: { title:'Товары', intro:'Добавляйте товары, меняйте цены и следите за остатками.' },
  layout: { title:'Порядок блоков', intro:'Выберите, какие разделы увидит посетитель и в какой последовательности.' },
  stage: { title:'3D-витрина', intro:'Выберите модели для первого экрана и настройте порядок показа.' },
  shop: {title:'Магазин', heading:'Настройки магазина', intro:'Настройте каталог, получение заказов, скидку и ссылки на маркетплейсы.', fields:[
    {key:'shop.enabled',label:'Показывать каталог на сайте',type:'checkbox',wide:true},
    text('shop.title','Заголовок каталога',120,{required:true,wide:true}),
    prose('shop.intro','Описание каталога',300),
    text('shop.pickup','Самовывоз',160,{required:true}),
    text('shop.delivery','Доставка',160,{required:true}),
    amount('shop.deliveryPrice','Стоимость доставки, ₽',0,100000),
    amount('shop.freeFrom','Бесплатная доставка от, ₽',0,10000000),
    text('shop.promoCode','Промокод',32,{placeholder:'Например, START10'}),
    amount('shop.promoPercent','Скидка по промокоду, %',0,90),
    text('shop.wb','Магазин на Wildberries',1500,{type:'url',placeholder:'https://www.wildberries.ru/…',check:'wildberries.ru'}),
    text('shop.ozon','Магазин на Ozon',1500,{type:'url',placeholder:'https://www.ozon.ru/…',check:'ozon.ru'})
  ]},
  hero: { title: 'Главная', heading: 'Главная страница', intro: 'Название и текст, которые посетитель видит первыми. Интерактивные модели доступны в разделе «3D-витрина».', fields: [
    text('brand', 'Название мастерской', 100, { required: true }), text('hero.title', 'Заголовок', 140, { required: true }),
    text('hero.accent', 'Выделенная часть заголовка', 140), prose('hero.description', 'Описание', 1800)
  ] },
  editorial: { title: 'Заголовки и кнопки', intro: 'Настройте названия разделов, пояснения и подписи основных кнопок на витрине.', fields: Object.entries(editorialLabels).map(([key,label]) =>
    key.endsWith('Intro') ? prose('editorial.' + key,label,350) : text('editorial.' + key,label,350,{required:true})) },
  services: { title: 'Услуги', intro: 'Расскажите, за какими задачами можно обратиться в мастерскую.', collection: 'services', item: 'Услуга', add: 'Добавить услугу', limit: 40,
    fields: [text('title', 'Название', 150, { required: true }), prose('description', 'Описание', 2000)] },
  works: { title: 'Портфолио', intro: 'Соберите проекты с фотографиями, описаниями и ссылками на подробности.', collection: 'works', item: 'Работа', add: 'Добавить работу', limit: 100,
    fields: [text('title', 'Название работы', 200, { required: true }), text('category', 'Категория', 120), prose('description', 'О проекте', 2500), imageField('image', 'Фотография'), text('url', 'Ссылка на проект', 1500, { type: 'url', wide: true, check: 'https', placeholder: 'https://…' })] },
  media: { title: 'Фото и видео', intro: 'Покажите процесс печати и готовые изделия. Пустая карточка оставляет место для будущего файла.', collection: 'media', item: 'Материал', add: 'Добавить фото или видео', limit: 120,
    fields: [text('title', 'Название', 200, { required: true }), { key: 'kind', label: 'Формат', type: 'select', options: [['photo','Фото'],['video','Видео']] }, imageField('src', 'Файл'), prose('description', 'Подпись', 2000)] },
  reviews: { title: 'Отзывы о мастерской', intro: 'Добавляйте отзывы клиентов, которые разрешили их опубликовать на главной странице.', collection: 'reviews', item: 'Отзыв', add: 'Добавить отзыв', limit: 150,
    fields: [text('name', 'Имя для публикации', 150, { required: true }), prose('text', 'Текст отзыва', 3500, true)] },
  faq: { title: 'Вопросы и ответы', intro: 'Ответьте на вопросы о файлах, сроках изготовления и получении заказа.', collection: 'faq', item: 'Вопрос', add: 'Добавить вопрос', limit: 65,
    fields: [text('question', 'Вопрос', 350, { required: true, wide: true }), prose('answer', 'Ответ', 2500, true)] },
  pricing: { title: 'Калькулятор', heading: 'Тарифы калькулятора', intro: 'Настройте стоимость печати и проверьте на образце, как изменения влияют на сумму заказа.', fields: [
    amount('pricing.minimum', 'Минимальный заказ, ₽', 0, 1000000), amount('pricing.setup', 'Подготовка заказа, ₽', 0, 1000000),
    amount('pricing.hourly', 'Час печати, ₽', 0, 100000), amount('pricing.flow', 'Производительность, см³/ч', .1, 1000),
    amount('pricing.wall', 'Толщина стенки, мм', .05, 10)
  ] },
  contact: { title: 'Контакты', intro: 'Укажите, как связаться с мастерской и где получить заказ.', fields: [
    telegram('contact.telegram', 'Telegram для заказов'), telegram('contact.channel', 'Канал мастерской'),
    text('contact.phone', 'Телефон', 40, { type: 'tel', check: 'phone' }), text('contact.hours', 'Время работы', 180),
    text('contact.address', 'Адрес мастерской', 350, { wide: true }),
    text('contact.reviewsUrl', 'Страница с отзывами', 1500, { type: 'url', wide: true, placeholder: 'https://…' })
  ] },
  legal: { title: 'Реквизиты', heading: 'Реквизиты и документы', intro: 'Заполните сведения действующего исполнителя и тексты для своего порядка работы с заказами.', fields: [
    text('legal.name', 'Полное имя или наименование', 350), text('legal.status', 'Правовой статус', 180, { placeholder: 'Например, ИП' }),
    text('legal.inn', 'ИНН', 12, { check: 'inn', inputMode: 'numeric' }), text('legal.ogrn', 'ОГРН или ОГРНИП', 15, { check: 'ogrn', inputMode: 'numeric' }),
    text('legal.authority', 'Регистрирующий орган', 400), text('legal.email', 'Электронная почта для обращений', 254, { type: 'email' }),
    text('legal.address', 'Место нахождения и адрес', 500, {wide:true}), text('legal.hours', 'Режим работы исполнителя', 180),
    prose('legal.policy', 'Полный текст политики обработки персональных данных', 50000), prose('legal.terms', 'Полный текст условий расчёта', 50000)
  ] }
};
const materials = { collection: 'pricing.materials', item: 'Материал', add: 'Добавить материал', min: 1, limit: 30, fields: [
  text('name', 'Название материала', 70, {required:true}), amount('density', 'Плотность, г/см³', .1, 10), amount('perGram', 'Стоимость грамма, ₽', 0, 1000)
] };

const icons = {
  ratings:'m12 2 3.2 6.4 7 1-5.1 5 1.2 7.1L12 18l-6.3 3.5 1.2-7.1-5.1-5 7-1Z',
  orders:'M5 5h14v16l-3-2-4 2-4-2-3 2z M8 5V3h8v2 M9 10h6 M9 14h4',
  products:'M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5 M12 12v10 M7.5 4.5l9 5',
  layout:'M3 3h18v5H3z M3 12h6v9H3z M13 12h8v9h-8z',
  stage:'M12 2l7 4v8l-7 4-7-4V6z M5 6l7 4 7-4 M12 10v8 M3 14c-6 7 11 10 18 5 1-1 1-4 0-5',
  shop:'M4 13v8h16v-8 M2 9l2-6h16l2 6q0 5-5 2-2 2-5 0-3 2-5 0-5 2-5-2Z M10 21v-6h4v6',
  out:'M12 3 2 20h20z M12 9v5 M12 17v.1',
  stock:'M3 4h18v4H3z M5 8v12h14V8 M10 12h4',
  add:'M12 4v16 M4 12h16',
  check:'m4 12 5 5 11-11',
  search:'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0 M16 16l6 6',
  overview: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  editorial: 'M3 6h18 M12 6v14 M8 20h8 M3 6v3 M21 6v3',
  hero: 'm3 10 9-7 9 7 M5 10v10h14V10 M10 20v-6h4v6',
  services: 'M4 6h16 M4 12h16 M4 18h16 M8 4v4 M16 10v4 M10 16v4',
  works: 'm3 7 9-4 9 4-9 4z M3 12l9 4 9-4 M3 17l9 4 9-4',
  media: 'M3 5h18v14H3z M3 16l5-5 5 5 3-3 5 5 M15 9h.01',
  reviews: 'M4 4h16v13H9l-5 4z M8 9h8 M8 12h6',
  faq: 'M9 8a3 3 0 0 1 6 0c0 3-3 2-3 6 M12 17v.1 M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0',
  pricing: 'M5 2h14v20H5z M8 6h8 M8 11h1 M12 11h1 M16 11h.01 M8 15h1 M12 15h1 M16 15h.01 M8 18h1 M12 18h1 M16 18h.01',
  contact: 'M3 5h18v14H3z M3 6l9 7 9-7',
  legal: 'M6 3h8l4 4v14H6z M14 3v5h4 M9 12h6 M9 16h6'
};
const touchedOpen = new WeakSet();
const state = { key: 'overview', content: null, baseline: '', revision: null, dirty: false, locked: false, conflict: false };
const groups = [
  ['Магазин', ['orders','products','ratings','shop']],
  ['Сайт', ['hero','stage','layout','editorial','services','works','media','reviews','faq']],
  ['Настройки', ['pricing','contact','legal']]
];
let orders = [], panelAPI, ordersError=false;
let pendingRatings=null;
function ratingBadge(target, count) {
  target.textContent=count===null?'–':String(count);
  target.setAttribute('aria-label',count===null?'Число отзывов недоступно':'На проверке '+count);
  target.classList.toggle('has-pending',count>0);
}
const moderation=createModeration(count=>{
  pendingRatings=count;
  for(const badge of document.querySelectorAll('.pending-ratings'))ratingBadge(badge,count);
  if($('ratings-ready'))$('ratings-ready').hidden=!(count>0);
});
const stock = p => p.active && remaining(p) > 0 && remaining(p) <= 3;
const out = p => p.active && remaining(p) === 0;
const money = amount => Number(amount).toLocaleString('ru-RU') + ' ₽';
const newOrders = () => orders.filter(o => o.status === 'new');
const updateOrders = list => {
  const next=Array.isArray(list)?list:[];
  const changed=ordersError || orders.length!==next.length || next.some((o,i)=>
    o.id!==orders[i].id || o.status!==orders[i].status || o.updatedAt!==orders[i].updatedAt);
  orders = next;
  ordersError = false;
  if (!state.content) return;
  const badge=$('sections').querySelector('[data-section="orders"] .nav-count');
  if (badge) badge.textContent=newOrders().length;
  if (changed && state.key==='overview') renderPanel();
};
let portfolioQuery = '';
let toastTimer;

function el(tag, cls, value) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (value !== undefined) node.textContent = value;
  return node;
}
function button(label, cls, action) {
  const node = el('button', cls, label);
  node.type = 'button';
  node.addEventListener('click', action);
  return node;
}
function icon(key) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  for (const [k,v] of Object.entries({viewBox:'0 0 24 24',width:20,height:20,fill:'none',stroke:'currentColor','stroke-width':1.65,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',class:'nav-icon'})) svg.setAttribute(k, v);
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', icons[key]); svg.append(path);
  return svg;
}
function get(path) { return path.split('.').reduce((value,k) => value[k], state.content); }
function set(path,value) {
  const keys = path.split('.');
  const last = keys.pop();
  const parent = keys.reduce((obj,k) => obj[k], state.content);
  parent[last] = value;
}
function note(message, error = false) {
  const toast = $('toast');
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.toggle('error', error);
  toast.classList.add('show');
  toastTimer = setTimeout(() => toast.classList.remove('show'), error ? 8500 : 3500);
}
async function ask(title, copy, confirm) {
  const dialog = $('decision');
  $('decision-title').textContent = title;
  $('decision-copy').textContent = copy;
  $('decision-confirm').textContent = confirm;
  dialog.returnValue = 'cancel';
  dialog.showModal();
  return new Promise(resolve => dialog.addEventListener('close', () => resolve(dialog.returnValue === 'confirm'), {once:true}));
}
async function request(path, options = {}) {
  const handler = demo ? (await demoAPI).api : window.fetch.bind(window);
  const headers = new Headers(options.headers);
  if (remoteOrigin) {
    headers.set('X-Studio-Client','owner');
    if (ownerToken && path !== '/api/login') headers.set('Authorization','Bearer ' + ownerToken);
  }
  let response;
  try {
    response = await handler(remoteOrigin + path, {cache:'no-store', ...options, headers,
      credentials:remoteOrigin ? 'omit' : 'same-origin', redirect:'error'});
  } catch {
    throw new Error('Нет связи с сервером мастерской. Проверьте подключение и повторите попытку.');
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (remoteOrigin && response.status === 401) ownerToken = '';
    const message = typeof body.error === 'string' ? body.error : body.message;
    const err = new Error(message || 'Операцию выполнить не удалось. Попробуйте ещё раз.');
    err.status = response.status;
    throw err;
  }
  if (remoteOrigin && path === '/api/login') {
    if (!body.authenticated || typeof body.token !== 'string' || !body.token) throw new Error('Не удалось открыть сессию владельца.');
    ownerToken = body.token;
  } else if (path === '/api/logout') ownerToken = '';
  return body;
}
function jsonOptions(method, body) { return {method, headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)}; }
function saveStatus() {
  $('save').disabled = state.locked || !state.dirty || state.conflict;
  if ($('discard-draft')) $('discard-draft').disabled = state.locked || !state.dirty;
  $('save').textContent = demo ? 'Сохранить в демо' : 'Опубликовать';
  const status = state.conflict ? 'Есть более свежая версия' : state.dirty ? 'Есть изменения' : 'Всё сохранено';
  if ($('save-state').textContent !== status) $('save-state').textContent = status;
  $('save-hint').textContent = state.conflict ? 'Обновите данные перед публикацией.' :
    demo ? (state.dirty?'Сохраните правки и откройте сайт для просмотра.':'Изменения видны только в этом браузере.') : state.dirty ? 'Сохраните, чтобы обновить сайт.' : 'Сайт показывает текущую версию.';
  $('studio').classList.toggle('dirty', state.dirty);
}
function markDirty(value = true) {
  if (state.dirty !== value) {
    state.dirty = value;
    window[value ? 'addEventListener' : 'removeEventListener']('beforeunload', dirtyGuard);
  }
  saveStatus();
}
function refreshDirty() { markDirty(JSON.stringify(state.content) !== state.baseline); }
function lock(value) {
  state.locked = value;
  $('jump').disabled = value;
  $('panel').inert = value;
  $('sections').inert = value;
  $('side-actions').inert = value;
  $('workspace').setAttribute('aria-busy', String(value));
  saveStatus();
}
function choose(key, {focus = true, updateHash = true, ...options} = {}) {
  state.key = Object.hasOwn(sections, key) ? key : 'overview';
  if (updateHash && location.hash !== '#' + state.key) history.replaceState(null, '', '#' + state.key);
  $('studio').classList.remove('nav-open');
  $('toggle-nav').setAttribute('aria-expanded', 'false');
  renderNav();
  renderPanel(options);
  if (focus) { $('workspace').focus({preventScroll:true}); window.scrollTo({top:0, behavior:'instant'}); }
}
function renderNav() {
  const nav = $('sections');
  const y=$('side-controls').scrollTop;
  nav.replaceChildren();
  function add(key) {
    const section=sections[key];
    const item = button('', 'nav-item', () => choose(key));
    item.dataset.section=key;
    item.append(icon(key), el('span', '', key==='shop'?'Доставка и скидки':section.title));
    if (section.collection) item.append(el('span', 'nav-count', countEntries(key)));
    if (key==='products') item.append(el('span','nav-count',state.content.products.length));
    if (key==='ratings') {
      const count=el('span','nav-count pending-ratings');
      ratingBadge(count,pendingRatings);count.title='Ожидают проверки';
      item.append(count);
    }
    if (key==='orders') {
      const count=el('span','nav-count',ordersError?'–':newOrders().length);
      count.title='Новые заказы';item.append(count);
    }
    if (key === state.key) item.setAttribute('aria-current','page');
    nav.append(item);
  }
  add('overview');
  for (const [title, keys] of groups) {
    nav.append(el('p','side-caption',title));
    keys.forEach(add);
  }
  $('side-controls').scrollTop=y;
}

async function upload(file) {
  if (!file?.size || file.size>12*1024*1024) throw new Error('Выберите непустое изображение до 12 МБ.');
  const type=file.type || Object.keys(fileTypes.photo).find(m=>fileTypes.photo[m].includes(file.name.split('.').pop().toLowerCase()));
  if (!Object.hasOwn(fileTypes.photo,type)) throw new Error('Выберите изображение JPG, PNG или WebP.');
  try {
    const {url}=await request('/api/upload',{method:'POST',headers:{'Content-Type':type},body:file});
    if(!url) throw new Error('Не удалось получить ссылку на изображение.');
    return url;
  } catch(error) {
    if(error.status===401) await reauthenticate();
    throw error;
  }
}
async function resolveMedia(src) {
  if(!src) return '';
  if(demo && src.startsWith('./demo-media/')) return (await demoAPI).resolveMedia(src);
  if(src.startsWith('/uploads/')) return remoteOrigin+src;
  return src.replace(/^\/?assets\//,'./assets/');
}
function controls(options={}) {
  const content=state.content;
  return {content:state.content, upload, save, request, note, ask, demo, resolveMedia, updateOrders, reauthenticate, catalogURL,
    action:'', disabled:false, busy:lock, ...options,
    dirty() {
      if (content!==state.content) return;
      refreshDirty();
      const counter=$('sections').querySelector('[data-section="products"] .nav-count');
      if (counter) counter.textContent=state.content.products.length;
    }
  };
}
async function refreshOrders() {
  try { updateOrders(await loadOrders(controls())); }
  catch(error) {
    const reason=error.message || 'Разрешите этому сайту сохранять данные в браузере.';
    const changed=ordersError!==reason;
    ordersError=reason;orders=[];
    const badge=$('sections').querySelector('[data-section="orders"] .nav-count');
    if(badge)badge.textContent='–';
    if(changed&&state.key==='overview'&&state.content)renderPanel();
  }
}
async function resetShop() {
  if (!demo || state.locked) return;
  if (!await ask('Вернуть исходную демоверсию?', 'В этом браузере удалятся правки, загруженные файлы, заказы, отзывы о товарах, избранное и корзина этого магазина. Отменить удаление нельзя.', 'Сбросить демо')) return;
  lock(true);
  try {
    await (await demoAPI).resetDemo();
    const base=new URL('./',import.meta.url).pathname;
    let cleared=true;
    try { moderation.reset(); } catch { cleared=false; }
    try {
      localStorage.removeItem('az-shop-favs:'+base);
      localStorage.removeItem('azbuka:cart:v1:'+base);
      await resetOrders();
    } catch {
      cleared=false;
    }
    await loadContent();
    portfolioQuery='';
    await refreshOrders();
    choose('overview');
    if(cleared) note('Демоверсия восстановлена.');
    else note('Содержимое восстановлено. Часть локальных данных магазина не удалось очистить.',true);
  } catch(error) { note(error.message || 'Не удалось сбросить демоверсию.',true); }
  finally {lock(false);}
}

function findSections() {
  const result=$('jump-results');
  const norm=s=>s.toLocaleLowerCase('ru').replaceAll('ё','е').replaceAll('3д','3d');
  const terms=norm($('jump-query').value).trim().split(/\s+/).filter(Boolean);
  const match=s=>terms.every(t=>norm(s).includes(t));
  const items=[];
  const jump=(title,desc,key,options={})=>{
    const item=button('','quick-link',()=>{
      $('finder').close();
      choose(key,options);
    });
    const info=el('span','quick-copy');
    info.append(el('strong','',title),el('small','',desc));
    item.append(icon(key),info);
    items.push(item);
  };
  const priority=([,section])=>Number(match(section.title));
  for(const [key,section] of Object.entries(sections).sort((a,b)=>priority(b)-priority(a))) {
    const title=section.heading||section.title;
    const desc=groups.find(([,keys])=>keys.includes(key))?.[0]||'Панель';
    const labels=key==='stage'?'3д витрина автосмена интерактивные детали':key==='ratings'?'модерация отзывы рейтинг оценки товары':section.fields?.map(f=>f.label).join(' ')||'';
    if(match([title,section.title,section.intro,labels].join(' '))) jump(key==='overview'?'Обзор':title,desc,key);
  }
  if(terms.length) for(const product of state.content.products) {
    if(match([product.sku,product.title,product.category].join(' '))) jump(product.title||'Без названия',product.sku+' · '+product.category,'products',{productId:product.id});
    if(items.length>=30) break;
  }
  result.replaceChildren(...items);
  if(!items.length) result.append(el('p','field-hint','Нет совпадений. Попробуйте часть названия или артикул.'));
  result.scrollTop=0;
}
function openFinder() {
  if($('studio').hidden||state.locked||document.querySelector('dialog[open]')) return;
  $('jump-query').value='';
  findSections();
  $('finder').showModal();
  $('jump-query').focus();
}
$('jump').addEventListener('click',openFinder);
$('close-finder').addEventListener('click',()=>$('finder').close());
$('jump-query').addEventListener('input',findSections);
$('finder').addEventListener('keydown',e=>{
  const buttons=[...$('jump-results').querySelectorAll('button')];
  if(!buttons.length)return;
  if(e.target===$('jump-query') && e.key==='Enter') {e.preventDefault();buttons[0].click();return;}
  if(!['ArrowUp','ArrowDown'].includes(e.key))return;
  e.preventDefault();
  const i=buttons.indexOf(e.target);
  if(e.key==='ArrowDown')buttons[(i+1)%buttons.length].focus();
  else if(i===0)$('jump-query').focus();
  else buttons.at(i===-1?-1:i-1).focus();
});
window.addEventListener('shop:orders',()=>{if(state.content)refreshOrders();});
window.addEventListener('focus',()=>{if(state.content&&state.key==='overview'&&!state.locked) refreshOrders();});
window.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.code==='KeyK'&&!$('studio').hidden){
    e.preventDefault();openFinder();
  }
});
function countEntries(key) {
  const list=get(key);
  return key==='media'?list.filter(item=>item.src).length:list.length;
}
function artwork() {
  const holder = el('div','print-art');
  holder.setAttribute('aria-hidden','true');
  const rings = Array.from({length:10},(_,i)=>
    '<use href="#print-slice" transform="translate(0 '+(72-i*8)+')" opacity="'+(.25+i*.065)+'"/>').join('');
  holder.innerHTML = '<svg viewBox="0 0 310 184" fill="none" xmlns="http://www.w3.org/2000/svg"><defs>'+
    '<path id="print-slice" fill-rule="evenodd" d="M56 48 137 9q18-8 36 0l81 39q14 7 0 14l-81 39q-18 8-36 0L56 62q-14-7 0-14ZM115 55a40 20 0 1 0 80 0 40 20 0 1 0-80 0Z"/>'+
    '</defs><g stroke="#ff8d59" fill="#40291f" stroke-linejoin="round" stroke-width="1.25">'+rings+'</g>'+
    '<g class="float-cap"><use href="#print-slice" fill="#fe6a2b" stroke="#ffba86" stroke-width="1.5"/>'+
    '<g stroke="#282424" stroke-width="1.6"><ellipse cx="153" cy="21" rx="8" ry="3.7"/><ellipse cx="153" cy="89" rx="8" ry="3.7"/><ellipse cx="83" cy="55" rx="8" ry="3.7"/><ellipse cx="227" cy="55" rx="8" ry="3.7"/></g></g>'+
    '<path d="M10 55H300M155 0V184" stroke="#fff" opacity=".35" stroke-dasharray="3 5"/></svg>';
  return holder;
}
function pricingSample(panel) {
  const sample=el('section','snapshot'), text=el('div','sample-title');
  text.append(el('h2','card-title','Проверка тарифа'),el('p','','Куб 50 × 50 × 50 мм · заполнение 20 %'));
  const label=el('label','field','Материал образца');
  const select=el('select'); label.append(select);
  const quote=el('output','sample-price'); quote.setAttribute('aria-live','polite');
  sample.append(text,label,quote);panel.append(sample);
  function update(){
    if (!sample.isConnected && !panel.contains(sample)) return;
    const pricing=state.content.pricing;
    const before=select.selectedIndex;
    const names=pricing.materials.map(m=>m.name);
    if(names.some((v,i)=>select.options[i]?.value!==v)||select.options.length!==names.length){
      select.replaceChildren(...names.map(name=>new Option(name,name)));
      select.selectedIndex=Math.max(0,Math.min(names.length-1,before));
    }
    try {
      const {total}=estimate({volumeCm3:125,areaCm2:150},{quantity:1,material:select.value,infill:20},pricing);
      quote.textContent=total.toLocaleString('ru-RU')+' ₽';
    }catch{quote.textContent='Проверьте поля';}
  }
  select.addEventListener('change',update);
  sample.update=update;
  update();
}
function stockSummary(){
  const products=state.content.products;
  return {products, low:products.filter(stock), exhausted:products.filter(out), shown:products.filter(p=>p.active)};
}
function overview(panel) {
  const {products,low,exhausted,shown}=stockSummary();
  const cards=el('div','digest-grid');
  function metric(symbol,label,amount,hint,key,action=''){
    const card=button('', 'digest-card',()=>choose(key,{action}));
    card.append(icon(symbol),el('strong','',amount),el('span','',label),el('small','',hint));
    if((action==='out'||action==='stock')&&amount>0) card.classList.add('urgent-count');
    cards.append(card);
  }
  metric('products','Товары',products.length,shown.length+' активных','products');
  metric('stock','Заканчиваются',low.length,'Осталось 1–3 шт.','products','stock');
  metric('out','Нет в наличии',exhausted.length,'Остаток 0 шт.','products','out');
  metric('orders','Новые заказы',ordersError?'–':newOrders().length,ordersError?'Недоступно':'Всего '+orders.length,'orders','new');
  panel.append(cards);

  const grid=el('div','overview-grid');
  function block(title,cls=''){
    const node=el('section','editor-card '+cls);
    node.append(el('h2','card-title',title));grid.append(node);
    return node;
  }
  function link(parent,symbol,title,detail,go){
    const item=button('','quick-link',go);
    const copy=el('span','quick-copy');
    copy.append(el('strong','',title),el('small','',detail));
    item.append(icon(symbol),copy);
    parent.append(item);
    return item;
  }
  const quick=block('Быстрые действия');
  const list=el('div','quick-list');
  const moderate=link(list,'ratings','Проверить отзывы','Оценки товаров перед публикацией',()=>choose('ratings',{action:'pending'}));
  moderate.id='ratings-ready';moderate.hidden=!(pendingRatings>0);
  const badge=el('span','nav-count pending-ratings');
  ratingBadge(badge,pendingRatings);moderate.append(badge);
  link(list,'add','Добавить товар','Фотографии, цена и остаток',()=>choose('products',{action:'add'}));
  link(list,'shop','Настроить доставку и скидку','Самовывоз, стоимость и промокод',()=>choose('shop'));
  link(list,'layout','Собрать главную страницу','Видимость и порядок блоков',()=>choose('layout'));
  link(list,'pricing','Изменить тарифы печати','Материалы и расчёт цены',()=>choose('pricing'));
  quick.append(list);
  const recent=block('Последние заказы','featured');
  const statusNames={new:'Новый',processing:'В работе',ready:'Готов',done:'Завершён',cancelled:'Отменён'};
  const date=new Intl.DateTimeFormat('ru-RU',{timeZone:'Asia/Irkutsk',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
  for(const order of orders.slice(0,5)){
    const row=link(recent,'orders','#'+order.id, date.format(new Date(order.createdAt))+' · '+statusNames[order.status],()=>choose('orders',{orderId:order.id}));
    row.classList.add('recent-order');
    row.append(el('b','order-amount',money(order.total)));
  }
  if(!orders.length){
    const empty=el('div','shop-empty');
    empty.append(icon('orders'),el('strong','',ordersError?'Заказы недоступны':'Заказов пока нет'),el('p','',ordersError||'Добавьте товары в корзину на сайте и оформите пробный заказ. Он появится здесь в этом браузере.'));
    const a=el('a','button subtle','Открыть магазин ↗');a.href=catalogURL;a.target='_blank';a.rel='noopener';
    if(state.content.shop.enabled&&!ordersError)empty.append(a);
    recent.append(empty);
  }
  recent.append(button('Все заказы →','all-works',()=>choose('orders')));

  const stockPanel=block('Запас товаров');
  const attention=[...exhausted,...low].slice(0,4);
  if(!attention.length) stockPanel.append(el('p','field-hint',shown.length?'У всех активных товаров больше трёх единиц в наличии.':'Добавьте товары и включите их показ в каталоге.'));
  for(const product of attention) {
    const row=button('','work-jump',()=>choose('products',{productId:product.id}));
    const img=el('img');img.alt='';img.loading='lazy';
    resolveMedia(product.image).then(url=>{if(url)img.src=url;else img.hidden=true;}).catch(()=>img.hidden=true);
    img.onerror=()=>img.hidden=true;
    const desc=el('span','quick-copy');desc.append(el('strong','',product.title),el('small','',product.sku));
    row.append(img,desc,el('b','available-units',remaining(product)+' шт.'));
    stockPanel.append(row);
  }
  stockPanel.append(button('Все товары →','all-works',()=>choose('products')));
  const {shop,legal,contact}=state.content;
  const checks=[
    ['Каталог включён',shop.enabled,'shop'],
    ['Есть товары в наличии',shown.some(p=>remaining(p)>0),'products'],
    ['У активных товаров есть фото',shown.length>0&&shown.every(p=>p.image),'products'],
    ['Указаны способы получения',!!(shop.pickup&&shop.delivery),'shop'],
    ['Указан контакт для заказов',!!(contact.telegram||contact.phone),'contact'],
    ['Заполнены имя и ИНН',!!(legal.name&&legal.inn&&isValidInn(legal.inn)),'legal'],
  ];
  const prep=block('Проверка витрины');
  const done=checks.filter(([,ok])=>ok).length;
  const meter=el('div','prep-level');
  const progress=el('progress'); progress.max=checks.length;progress.value=done;progress.setAttribute('aria-label','Выполнено проверок');
  meter.append(progress,el('strong','',done+' из '+checks.length));prep.append(meter);
  for(const [title,ok,key] of checks) {
    const item=button('','prep-step'+(ok?' complete':''),()=>choose(key));
    item.append(icon(ok?'check':'out'),el('span','',title));
    item.setAttribute('aria-label',(ok?'Готово. ':'Проверить. ')+title);
    prep.append(item);
  }
  panel.append(grid);
}
function orderPreview(panel) {
  const {products,shop}=state.content;
  const available=products.filter(p=>p.active&&remaining(p)>0);
  const box=el('section','editor-card shop-section order-preview');
  box.append(el('h2','card-title','Проверка расчёта'),
    el('p','field-hint','Пример с доставкой и текущим промокодом. Товары останутся в наличии.'));
  if(!available.length){
    box.append(el('p','field-hint','Для примера нужен активный товар в наличии.'));
    panel.append(box);return;
  }
  const fields=el('div','test-order-fields');
  const itemLabel=el('label','field','Товар');
  const item=el('select'); item.id='sample-product';
  for(const product of available) item.add(new Option(product.title+' · '+money(product.price),product.id));
  itemLabel.append(item);
  const qtyLabel=el('label','field','Кол-во, шт.');
  const qty=el('input'); qty.type='number';qty.inputMode='numeric';qty.id='sample-quantity';qty.min='1';qty.value='1';
  qtyLabel.append(qty);
  fields.append(itemLabel,qtyLabel);
  const result=el('output','test-order-result');
  result.setAttribute('aria-live','polite');
  box.append(fields,result);
  function update() {
    try {
      const promoCode=shop.promoPercent>0?shop.promoCode:'';
      const bill=quote({items:[{id:item.value,qty:qty.valueAsNumber}],products,shop,method:'delivery',promoCode});
      const summary=el('span','', 'Товары '+money(bill.subtotal)+' · Скидка '+money(bill.discount)+' · Доставка '+money(bill.shipping));
      result.replaceChildren(summary,el('strong','',money(bill.total)));
    }catch(error) { result.textContent=error.message; }
  }
  item.addEventListener('change',update);
  qty.addEventListener('input',update);
  panel.append(box);box.update=update;
  update();
}
function shopPanel(panel) {
  const list=sections.shop.fields;
  const group=(title,desc,start,end)=>{
    const card=el('section','editor-card shop-section');
    card.append(el('h2','card-title',title),el('p','field-hint',desc),fields(list.slice(start,end)));
    panel.append(card);
  };
  group('Витрина','Выключенный каталог скрывает магазин на сайте. Товары и цены остаются в редакторе.',0,3);
  group('Получение заказа','Нулевая стоимость делает доставку бесплатной для всех. Укажите 0 в поле «Бесплатная доставка от», чтобы отключить порог.',3,7);
  group('Промокод','Используйте буквы, цифры, дефис или нижнее подчёркивание. Чтобы отключить скидку, очистите код и поставьте 0%.',7,9);
  orderPreview(panel);
  group('Маркетплейсы','Оставьте поле пустым, чтобы скрыть ссылку на магазин.',9);
}
function renderPanel(options={}) {
  const panel=$('panel');
  const section=sections[state.key];
  const heading=el('div','panel-heading');
  const overviewPage=state.key==='overview';
  const title=overviewPage ? state.content.brand || section.heading : section.heading || section.title;
  const copy=el('div','head-copy');
  const group=groups.find(([,keys])=>keys.includes(state.key))?.[0];
  const date=new Intl.DateTimeFormat('ru-RU',{timeZone:'Asia/Irkutsk',day:'numeric',month:'long'}).format(new Date());
  copy.append(el('p','panel-eyebrow',overviewPage?'Обзор · '+date:group),el('h1','',title));
  if(overviewPage){
    const status=el('p','shop-state',state.content.shop.enabled?'Каталог включён':'Каталог скрыт');
    status.classList.toggle('offline',!state.content.shop.enabled);
    copy.append(status);
  }else copy.append(el('p','',section.intro));
  heading.append(copy);
  if(overviewPage){heading.classList.add('overview-hero');heading.append(artwork());}
  document.title=section.title+' · '+(state.content.brand||'Азбука 3D');
  for(const name of document.querySelectorAll('.wordmark span'))name.textContent=state.content.brand||'Азбука 3D';
  panel.replaceChildren(heading);
  panel.dataset.section=state.key;
  const catalogSection=['orders','products','shop','ratings'].includes(state.key);
  $('preview').href=catalogSection?catalogURL:viewURL;
  $('preview').textContent=catalogSection?'Открыть каталог':'Открыть сайт';
  if (state.conflict) {
    const banner = el('div','status-note error');
    banner.append(el('p','','Сайт уже изменён в другой сессии. Ваш черновик остаётся на экране.'), button('Загрузить свежую версию','button subtle', reloadVersion));
    panel.append(banner);
  }
  panelAPI=controls(options);
  if (state.key === 'overview') return overview(panel);
  if (state.key === 'shop') return shopPanel(panel);
  if (['orders','products','layout','stage','ratings'].includes(state.key)) {
    const container=el('div','shop-module');
    panel.append(container);
    try {
      const result=state.key==='products'?renderProducts(container,panelAPI):
        state.key==='orders'?renderOrders(container,panelAPI):
        state.key==='ratings'?moderation.render(container,panelAPI):
        state.key==='stage'?displayEditor.renderStageAdmin(container,state.content,refreshDirty):
        displayEditor.renderLayoutAdmin(container,state.content,refreshDirty,{openShop:()=>choose('shop')});
      Promise.resolve(result).catch(error=>{if(container.isConnected)note(error.message,true);});
    } catch(error) { note(error.message,true); }
    return;
  }
  if (state.key === 'pricing') pricingSample(panel);
  if (section.collection) { panel.append(collection(section)); return; }
  const card = el('section','editor-card');
  card.append(fields(section.fields));
  panel.append(card);
  if (state.key === 'pricing') panel.append(collection(materials));
}
function fields(defs, prefix = '', owner = null) {
  const grid = el('div','fields');
  for (const field of defs) {
    const path = prefix + field.key;
    const group = el('div','field' + (field.wide ? ' field-wide' : ''));
    const label = el('label','field-label',field.label);
    const id = 'edit-' + path.replaceAll('.','-');
    label.htmlFor = id;
    group.append(label);
    if (field.type === 'media') {
      mediaEditor(group, field, path, owner, id);
    } else if(field.type==='checkbox') {
      const input=el('input'); input.type='checkbox';input.id=id;input.dataset.path=path;
      input.checked=!!get(path); input.setAttribute('role','switch');
      input.addEventListener('change',()=>{
        set(path,input.checked);refreshDirty();
        $('panel').querySelector('.order-preview')?.update?.();
      });
      group.classList.add('shop-toggle'); group.prepend(input);
    } else {
      const input = el(field.type === 'textarea' ? 'textarea' : field.type === 'select' ? 'select' : 'input');
      input.id = id;
      input.dataset.path = path;
      if (field.type === 'select') {
        for (const [v,l] of field.options) { const opt = el('option','',l); opt.value=v; input.append(opt); }
      } else if (field.type === 'textarea') {
        input.rows = field.max > 10000 ? 9 : 3;
      } else input.type = field.type;
      if (field.type === 'number') {
        input.min=field.min; input.max=field.max;
        input.step=path.startsWith('shop.')?'1':'any'; input.inputMode=path.startsWith('shop.')?'numeric':'decimal';
      }
      else if (field.max) input.maxLength = field.max;
      if (field.inputMode) input.inputMode = field.inputMode;
      if (field.placeholder) input.placeholder = field.placeholder;
      input.required = Boolean(field.required);
      input.value = get(path) ?? '';
      input.addEventListener(field.type === 'select' ? 'change' : 'input', async () => {
        const val = field.type === 'number' ? (input.value === '' ? null : input.valueAsNumber) : input.value;
        if (field.key === 'kind' && owner?.src && !await ask('Изменить формат карточки?', 'Текущий файл будет убран из карточки. После этого можно загрузить новый.', 'Изменить')) {
          input.value = owner.kind;
          return;
        }
        input.setCustomValidity('');
        input.removeAttribute('aria-invalid');
        input.removeAttribute('aria-describedby');
        group.querySelector('.field-error')?.remove();
        set(path,val);
        if(path.startsWith('pricing.'))$('panel').querySelector('.snapshot')?.update();
        if(path.startsWith('shop.'))$('panel').querySelector('.order-preview')?.update?.();
        if (field.key === 'kind' && owner) {
          owner.src = '';
          touchedOpen.add(owner);
          renderNav();
          renderPanel();
          document.getElementById(id)?.focus();
        }
        if (owner && ['title','name','question'].includes(field.key)) {
          const caption = input.closest('.editor-card')?.querySelector('.item-name');
          if (caption) caption.textContent = val || 'Без названия';
        }
        refreshDirty();
      });
      group.append(input);
    }
    grid.append(group);
  }
  return grid;
}
function collection(s) {
  const records = get(s.collection);
  const wrap = el('section','collection');
  const head = el('div','collection-head');
  head.append(el('h2','card-title',s === materials ? 'Материалы' : 'Записи'),el('span','nav-count',records.length));
  const add = button(s.add,'button subtle add-item',() => addItem(s));
  add.disabled = records.length >= s.limit;
  head.append(add); wrap.append(head);
  if (!records.length) {
    const empty = el('div','empty-state');
    empty.append(el('strong','','Пока нет записей'),el('p','','Добавьте первую запись для этого раздела.'));
    wrap.append(empty);
  }
  for (const [index,entry] of records.entries()) {
    const card = el('details','editor-card');
    card.id = 'item-' + s.collection.replace('.','-') + '-' + index;
    card.open = touchedOpen.has(entry);
    const summary = el('summary','card-head');
    const title = entry.title || entry.name || entry.question || 'Без названия';
    summary.append(el('span','card-index',String(index+1).padStart(2,'0')),el('strong','card-title item-name',title));
    card.append(summary);
    // Closed cards should not load every video or create a preview for every uploaded file.
    const showFields = () => {
      if (!card.querySelector('.fields')) summary.after(fields(s.fields, s.collection + '.' + index + '.',entry));
    };
    if (card.open) showFields();
    card.addEventListener('toggle', () => {
      if (card.open) { touchedOpen.add(entry); showFields(); }
      else touchedOpen.delete(entry);
    });
    const actions = el('div','card-actions');
    const up = button('Выше','mini-button',() => moveItem(s,index,-1));
    const down = button('Ниже','mini-button',() => moveItem(s,index,1));
    up.disabled = index === 0;
    down.disabled = index === records.length-1;
    up.setAttribute('aria-label','Переместить выше: ' + title);
    down.setAttribute('aria-label','Переместить ниже: ' + title);
    const del = button('Удалить','mini-button danger',async () => {
      if (await ask('Удалить запись?', (entry.title || entry.name || entry.question || 'Без названия') + '. Изменение вступит в силу после сохранения.', 'Удалить')) {
        records.splice(index,1);
        updateList(s, Math.min(index, records.length-1));
      }
    });
    del.disabled = records.length <= (s.min || 0);
    actions.append(up,down,del); card.append(actions); wrap.append(card);
  }
  if (s.collection === 'works' && records.length) mountPortfolioSearch(wrap,head,records);
  return wrap;
}
function mountPortfolioSearch(wrap, head, records) {
  const bar = el('div','portfolio-search');
  const label = el('label','field-label','Поиск по портфолио');
  label.htmlFor = 'work-search';
  const controls = el('div','search-controls');
  const input = el('input');
  input.type = 'search'; input.id = label.htmlFor;
  input.placeholder = 'Название, категория или описание';
  input.value = portfolioQuery;
  const clear = button('Сбросить','mini-button',() => {
    input.value = ''; apply(); input.focus();
  });
  const summary = el('p','field-hint search-feedback');
  summary.setAttribute('role','status');
  const cards = [...wrap.querySelectorAll('details')];
  const normalize = value => String(value || '').toLocaleLowerCase('ru').replaceAll('ё','е').trim();
  function apply() {
    portfolioQuery = input.value;
    const words = normalize(portfolioQuery).split(/\s+/).filter(Boolean);
    let matches = 0;
    cards.forEach((card,index) => {
      const {title,category,description} = records[index];
      const haystack = normalize([title,category,description].join(' '));
      card.hidden = !words.every(word => haystack.includes(word));
      if (!card.hidden) matches++;
      const buttons = card.querySelectorAll('.card-actions button');
      buttons[0].disabled = Boolean(words.length) || !index;
      buttons[1].disabled = Boolean(words.length) || index === records.length-1;
    });
    clear.hidden = !portfolioQuery;
    summary.hidden = !words.length;
    summary.textContent = matches ? 'Показано ' + matches + ' из ' + records.length + '. Для изменения порядка сбросьте поиск.' : 'Совпадений нет. Измените запрос или сбросьте поиск.';
  }
  input.addEventListener('input',apply);
  controls.append(input,clear); bar.append(label,controls,summary); head.after(bar);
  apply();
}
function addItem(s) {
  const list = get(s.collection);
  if (list.length >= s.limit) { note('Достигнут предел записей раздела.', true); return; }
  if (s.collection === 'works') portfolioQuery = '';
  const entry = Object.fromEntries(s.fields.map(f => [f.key, f.type === 'number' ? (f.key === 'density' ? 1.24 : f.min) : f.type === 'select' ? f.options[0][0] : '']));
  list.push(entry);
  touchedOpen.add(entry);
  updateList(s,list.length-1,true);
}
function moveItem(s,from,delta) {
  const list = get(s.collection);
  const destination = from + delta;
  if (destination < 0 || destination >= list.length) return;
  const [entry] = list.splice(from,1);
  list.splice(destination,0,entry);
  touchedOpen.add(entry);
  updateList(s,destination);
  note('Порядок записей изменён.');
}
function updateList(s,index,newEntry=false) {
  refreshDirty(); renderNav(); renderPanel();
  const card = $('item-' + s.collection.replace('.','-') + '-' + index);
  const target = (newEntry ? card?.querySelector('[data-path]') : !card?.hidden && card?.querySelector('summary'))
    || $('work-search') || $('panel').querySelector('.add-item');
  target?.focus({preventScroll:true}); target?.scrollIntoView({block:'nearest'});
}

const fileTypes = {
  photo: {'image/jpeg':['jpg','jpeg'], 'image/png':['png'], 'image/webp':['webp']},
  video: {'video/mp4':['mp4'], 'video/webm':['webm']}
};
async function mediaEditor(group, field, path, owner, id) {
  const kind = owner?.kind === 'video' ? 'video' : 'photo';
  const video = kind === 'video';
  const src = get(path);
  const wrap = el('div','media-field');
  const preview = el('div','media-preview');
  const limit = video ? 64 : 12;
  const input = el('input');
  input.type = 'file';
  input.id = id;
  input.accept = Object.keys(fileTypes[kind]).join(',');
  const hint = el('p','field-hint',(video ? 'MP4 или WebM' : 'JPEG, PNG или WebP') + ' · до ' + limit + ' МиБ');
  hint.id = id + '-hint';
  input.setAttribute('aria-describedby',hint.id);
  wrap.append(preview,input,hint);
  if (src) {
    wrap.append(button('Убрать файл','mini-button',async () => {
      if (!await ask('Убрать файл из карточки?', 'Место для файла останется доступно в редакторе.', 'Убрать')) return;
      set(path,'');
      if (owner) touchedOpen.add(owner);
      refreshDirty(); renderNav(); renderPanel();
      $(id)?.focus({preventScroll:true});
    }));
  }
  group.append(wrap);
  input.addEventListener('change',async () => {
    const file = input.files[0];
    if (!file) return;
    const ext = file.name.split('.').pop().toLowerCase();
    const formats = fileTypes[kind];
    const mime = file.type || Object.keys(formats).find(t => formats[t].includes(ext));
    if (!Object.hasOwn(formats, mime) || !file.size || file.size > limit * 1024 * 1024) {
      input.value='';
      note('Проверьте файл. ' + hint.textContent, true);
      return;
    }
    lock(true);
    hint.textContent = 'Загружаем файл…';
    try {
      const {url} = await request('/api/upload',{method:'POST',headers:{'Content-Type':mime},body:file});
      if (typeof url !== 'string' || !url) throw new Error('Сервер не вернул адрес файла.');
      set(path,url);
      if (owner) touchedOpen.add(owner);
      refreshDirty(); renderNav();
      note(demo ? 'Файл готов. Сохраните изменения в демо.' : 'Файл загружен. Опубликуйте изменения.');
    } catch (error) {
      note(error.message, true);
      if (error.status === 401) await reauthenticate();
    } finally {
      lock(false); renderPanel();
      $(id)?.focus({preventScroll:true});
    }
  });
  if (src) {
    try {
      const asset = /^(?:\.\/|\/)?assets\/([\w.-]+)$/.exec(src);
      let url = src;
      if (asset) url = new URL('./assets/' + asset[1],import.meta.url).href;
      else if (demo) url = await (await demoAPI).resolveMedia(src);
      else if (remoteOrigin && src.startsWith('/uploads/')) url = remoteOrigin + src;
      if (!url) throw new Error('Файл недоступен');
      const item = el(video ? 'video' : 'img');
      if (video) { item.controls=true; item.preload='metadata'; item.playsInline=true; item.setAttribute('aria-label', owner?.title || 'Предпросмотр видео'); }
      else { item.alt=owner?.title || field.label; item.loading='lazy'; }
      item.addEventListener('error', () => preview.replaceChildren(el('p','field-hint','Предпросмотр файла недоступен.')));
      item.src=url;
      preview.append(item);
    } catch { preview.append(el('p','field-hint','Предпросмотр файла недоступен.')); }
  }
}
function fieldError(def, value) {
  if (def.type === 'media') return '';
  if(def.type==='checkbox')return typeof value==='boolean'?'':'Укажите, нужно ли показывать каталог.';
  if (def.type === 'number') {
    if(def.key.startsWith('shop.')&&!Number.isInteger(value))return 'Введите целое число.';
    return typeof value === 'number' && Number.isFinite(value) && value >= def.min && value <= def.max ? '' : 'Введите число от ' + def.min + ' до ' + def.max + '.';
  }
  const val = String(value ?? '').trim();
  if(def.key==='shop.promoCode'&&!/^[A-Za-zА-Яа-яЁё0-9_-]{0,32}$/.test(value))return 'Используйте буквы, цифры, дефис или нижнее подчёркивание.';
  if (!val) return def.required ? 'Заполните это поле.' : '';
  if (val.length > def.max) return 'Сократите текст до ' + def.max + ' символов.';
  if (def.type === 'select' && !def.options.some(([option]) => option === val)) return 'Выберите вариант из списка.';
  if (def.type === 'url') {
    let url;
    try { url = new URL(val); } catch { return 'Введите полный адрес, начиная с https://.'; }
    if (url.protocol !== 'https:' || url.username || url.password) return 'Введите ссылку с https://.';
    if(['wildberries.ru','ozon.ru'].includes(def.check) &&
      (!/^https:\/\//i.test(val) || /[\s\\]/u.test(val) || url.port || !/[^/]/.test(url.pathname)
       || !url.hostname.split('.').every(part=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(part))
       || !(url.hostname===def.check || url.hostname.endsWith('.'+def.check)))) {
      return 'Укажите ссылку на магазин на '+def.check+'.';
    }
    if (def.check === 'telegram' && (url.hostname !== 't.me' || url.port || url.search || url.hash || !/^\/[A-Za-z0-9_]+\/?$/.test(url.pathname))) return 'Введите ссылку вида https://t.me/имя_профиля.';
  }
  if (def.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) return 'Проверьте адрес электронной почты.';
  if (def.check === 'phone' && !/^[+\d\s().-]+$/.test(val)) return 'Используйте цифры и знаки телефонного номера.';
  if (def.check === 'inn' && !isValidInn(val)) return innErrorMessage;
  if (def.check === 'ogrn' && !/^(?:\d{13}|\d{15})$/.test(val)) return 'ОГРН содержит 13, а ОГРНИП — 15 цифр.';
  return '';
}
function findError() {
  for (const [section, config] of [...Object.entries(sections), ['pricing',materials]]) {
    if (!config.fields) continue;
    const records = config.collection ? get(config.collection) : [null];
    const names = new Set();
    for (const [index,entry] of records.entries()) {
      for (const def of config.fields) {
        const path = config.collection ? config.collection + '.' + index + '.' + def.key : def.key;
        const value = get(path);
        let error = fieldError(def,value);
        if (config === materials && def.key === 'name') {
          const name = String(value).trim().toLowerCase();
          if (names.has(name)) error = 'Каждому материалу нужно уникальное название.';
          names.add(name);
        }
        if (error) return {section,entry,path,error, label:def.label};
      }
    }
  }
  return null;
}
async function save() {
  if (state.locked || state.conflict) return false;
  if (!state.dirty) return true;
  const stageError=displayEditor.validateStage?.(state.content);
  if(stageError) {
    choose('stage');
    if(stageError.id)$('stage-title-'+stageError.id)?.focus();
    note(stageError.error,true);
    return false;
  }
  const productError=validateProducts(state.content);
  if(productError) {
    choose('products',{invalid:productError,productId:productError.id});
    note(productError.error,true);
    return false;
  }
  const invalid = findError();
  if (invalid) {
    if (invalid.section === 'works') portfolioQuery = '';
    if (invalid.entry) touchedOpen.add(invalid.entry);
    choose(invalid.section);
    const input = $('edit-' + invalid.path.replaceAll('.','-'));
    if (input) {
      const errorText = el('p','field-hint field-error',invalid.error);
      errorText.id = input.id + '-error';
      input.after(errorText);
      input.setAttribute('aria-invalid','true');
      input.setAttribute('aria-describedby',errorText.id);
      input.setCustomValidity(invalid.error); input.focus(); input.reportValidity();
    }
    note(invalid.label + '. ' + invalid.error, true);
    return false;
  }
  lock(true);
  $('save-state').textContent = 'Сохраняем изменения…';
  try {
    const result = await request('/api/content',jsonOptions('PUT',{content:state.content,revision:state.revision}));
    state.revision = result.revision;
    if (result.content) state.content = result.content;
    state.baseline = JSON.stringify(state.content);
    markDirty(false);
    renderNav(); renderPanel();
    note(demo ? 'Демоверсия сохранена в этом браузере.' : 'Изменения опубликованы.');
    return true;
  } catch (error) {
    if (error.status === 409) { state.conflict = true; renderPanel(); }
    else if (error.status === 401) await reauthenticate();
    note(error.message, true);
    return false;
  } finally { lock(false); }
}
async function loadContent() {
  const {content,revision} = await request('/api/content');
  if (!content || !Array.isArray(content.works) || !content.legal || !Array.isArray(content.pricing?.materials)) throw new Error('Не удалось получить содержимое сайта.');
  state.content={...content, editorial:{...defaultEditorial, ...content.editorial}}; state.revision=revision; state.conflict=false;
  state.baseline=JSON.stringify(state.content); markDirty(false);
}
async function reloadVersion() {
  if (state.locked || !await ask('Загрузить версию сайта?', 'Текущие несохранённые правки будут заменены последней сохранённой версией.', 'Загрузить')) return;
  lock(true);
  try {
    await loadContent(); choose(state.key);
    note('Загружена последняя версия сайта.');
  } catch (error) { note(error.message, true); }
  finally { lock(false); }
}
function showStudio() {
  $('start').hidden = true; $('studio').hidden = false;
  $('preview').href = viewURL;
  $('access-mode').textContent = demo ? 'Демо · локально' : 'Доступ владельца';
  for (const mark of document.querySelectorAll('.wordmark')) mark.href = viewURL;
  const side = $('side-actions');
  side.replaceChildren();
  const discard = button('Отменить правки', '', async () => {
    if (!await ask('Отменить несохранённые правки?', 'Редактор вернётся к последнему сохранённому состоянию этой сессии.', 'Отменить правки')) return;
    state.content = JSON.parse(state.baseline);
    markDirty(false);
    choose(state.key);
    note('Несохранённые правки отменены.');
  });
  discard.id = 'discard-draft';
  side.append(discard);
  if (demo) {
    const reset=button('Сбросить демо','reset-demo',resetShop);
    reset.id='reset-demo';side.append(reset);
  }
  if (!demo) side.append(button('Выйти из панели', '', async () => {
    if (state.dirty && !await ask('Выйти без сохранения?', 'Черновик этой сессии будет закрыт.', 'Выйти')) return;
    lock(true);
    try {
      await request('/api/logout',{method:'POST'});
      markDirty(false); state.content=null; state.baseline='';
      loginScreen(false);
    } catch (error) { note(error.message,true); }
    finally { lock(false); }
  }));
  moderation.start();
  choose(location.hash.slice(1) || 'overview', {focus:false});
  refreshOrders();
  saveStatus();
}
function loginScreen(resume) {
  moderation.stop();
  if(state.key==='ratings') $('panel').replaceChildren();
  $('studio').hidden = true;
  $('start').hidden = false;
  const entry = $('entry-info');
  entry.replaceChildren(el('h1','','Вход в мастерскую'),el('p','',resume ? 'Сессия истекла. Войдите снова, чтобы продолжить с вашим черновиком.' : 'Введите пароль владельца, чтобы редактировать сайт.'));
  const form = el('form','login-form');
  const label = el('label','field-label','Пароль');
  const pwd = el('input');
  pwd.id='admin-password'; label.htmlFor=pwd.id; pwd.type='password'; pwd.name='password'; pwd.autocomplete='current-password'; pwd.required=true;
  const submit = el('button','button lime','Войти');
  submit.type='submit';
  const status = el('p','field-hint');
  status.setAttribute('role','status');
  form.append(label,pwd,submit,status);
  form.addEventListener('submit',async e => {
    e.preventDefault();
    if (submit.disabled) return;
    submit.disabled=true;
    status.textContent='Проверяем пароль…';
    try {
      await request('/api/login',jsonOptions('POST',{password:pwd.value}));
      pwd.value='';
      if (!resume) await loadContent();
      showStudio();
      if (resume) note('Сессия восстановлена. Черновик можно сохранить.');
    } catch (error) {
      status.textContent=error.message; status.classList.add('error');
      pwd.focus(); pwd.select();
    } finally { submit.disabled=false; }
  });
  entry.append(form);
}
async function reauthenticate() {
  if (!demo) loginScreen(true);
}
function entryError(error) {
  $('studio').hidden = true; $('start').hidden = false;
  const entry = $('entry-info');
  entry.replaceChildren(el('h1','','Панель мастерской'),el('p','',error.message || 'Не удалось подключиться к панели.'));
  entry.append(button('Повторить подключение', 'button lime', boot));
  if (!demo) {
    const paragraph = el('p');
    const link = el('a','','Открыть демонстрацию редактора');
    link.href='./admin.html?demo=1';
    paragraph.append(link); entry.append(paragraph);
  }
}
async function boot() {
  try {
    if (configuredOrigin) {
      let endpoint;
      try { endpoint = new URL(configuredOrigin); } catch { /* Invalid configuration is shown below. */ }
      if (!endpoint || endpoint.protocol !== 'https:' || endpoint.username || endpoint.password || endpoint.pathname !== '/' || endpoint.search || endpoint.hash) {
        throw new Error('Не удалось открыть подключение к серверу мастерской.');
      }
      remoteOrigin = endpoint.origin === location.origin ? '' : endpoint.origin;
    }
    const session = await request('/api/session');
    if (typeof session.authenticated !== 'boolean') throw new Error('Сервер управления недоступен.');
    if (!session.authenticated) { loginScreen(false); return; }
    await loadContent(); showStudio();
  } catch (error) { entryError(error); }
}
$('toggle-nav').addEventListener('click',() => {
  const open = $('studio').classList.toggle('nav-open');
  $('toggle-nav').setAttribute('aria-expanded',String(open));
});
$('save').addEventListener('click',save);
document.querySelector('.skip').addEventListener('click', event => {
  event.preventDefault();
  $('studio').classList.remove('nav-open');
  $('toggle-nav').setAttribute('aria-expanded','false');
  $('workspace').focus({preventScroll:true});
  window.scrollTo({top:0, behavior:'instant'});
});
window.addEventListener('hashchange',() => {
  const key = location.hash.slice(1) || 'overview';
  if (state.content && !state.locked && Object.hasOwn(sections,key)) choose(key,{updateHash:false});
});
window.addEventListener('keydown', e => {
  if(e.key==='Escape' && !$('decision').open && $('studio').classList.contains('nav-open')){
    $('studio').classList.remove('nav-open');
    $('toggle-nav').setAttribute('aria-expanded','false');
    $('toggle-nav').focus();
  }
  if ((e.ctrlKey || e.metaKey) && (e.code==='KeyS'||e.key.toLowerCase() === 's') && !$('studio').hidden) {
    e.preventDefault();
    if (!document.querySelector('dialog[open]')) save();
  }
});
boot();
