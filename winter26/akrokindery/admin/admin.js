import { defaults, itemTemplates } from '../data.js?v=dojo1';
import { apiOrigin, heroVideoUrl, preserveHeroMedia, updateDemoCoverage } from '../store.js?v=dojo1';
import { acceptFor, uploadMedia } from './upload.js';
import { openEditorPreview } from '../modules/preview.js?v=dojo1';
import { telegramPostUrl } from '../modules/coverage.js?v=dojo1';

const sections = [
  ['hero', 'Главный экран', 'Для «В кадре» можно загрузить свой ролик. Если поле видео пустое, посетители увидят подборку из раздела «Видео в Telegram».'],
  ['branding', 'Название и оформление', 'Название секции, подписи на главной странице и кнопки в контактах.'],
  ['programs', 'Направления', 'Карточки занятий показываются на сайте в выбранном порядке.', 'programsSection'],
  ['schedule', 'Расписание', 'Укажите направление, день недели и время начала занятия по Казани.', 'scheduleSection'],
  ['rates', 'Цены', 'Калькулятор использует стоимость и количество занятий в каждом пакете.', 'calculatorSection'],
  ['coach', 'Тренер', 'Представьте тренера и загрузите его фотографию.'],
  ['media', 'Фото и видео', 'Подготовьте подпись и добавьте файл. Карточка с пустой ссылкой служит заглушкой.', 'mediaSection'],
  ['coverage', 'Видео в Telegram', 'Добавьте ссылки на видеопубликации секции. Кнопки «Выше» и «Ниже» задают порядок роликов в подборке «В кадре». Загруженный для главного экрана видеофайл имеет приоритет.'],
  ['reviews', 'Отзывы', 'Публикуйте отзывы с разрешения автора. Для детских материалов получите согласие законного представителя.', 'reviewsSection'],
  ['faq', 'Вопросы и ответы', 'Что ученикам и родителям важно знать до первой тренировки.', 'faqSection'],
  ['contact', 'Контакты', 'Адрес зала, телефон и ссылки, по которым посетители могут связаться с тренером.'],
  ['legal', 'Реквизиты и документы', 'Заполните сведения действующего исполнителя и тексты, согласованные для публикации.'],
  ['settings', 'Настройки', 'Демонстрационные пометки помогают отличить пример от утверждённых тренером условий.'],
];
const labels = {
  eyebrow:'Подпись над заголовком', title:'Заголовок', accent:'Выделенная строка', description:'Описание',
  cta:'Текст кнопки', image:'Фотография', imageAlt:'Описание изображения для доступности', city:'Город',
  phone:'Телефон', telegramUrl:'Telegram тренера', channelUrl:'Telegram-канал', address:'Адрес', email:'Электронная почта',
  name:'Имя тренера', role:'Должность', bio:'О тренере', id:'Идентификатор записи', age:'Возраст или уровень',
  programId:'Направление', weekday:'День недели', time:'Начало занятия', duration:'Продолжительность, мин',
  location:'Место проведения', visits:'Количество занятий', price:'Стоимость пакета, ₽', type:'Формат',
  url:'Ссылка на файл', poster:'Обложка материала', author:'Автор отзыва', text:'Текст отзыва', question:'Вопрос',
  answer:'Ответ', entityName:'ФИО или наименование исполнителя', status:'Правовой статус', inn:'ИНН',
  ogrn:'ОГРН или ОГРНИП', registrationAuthority:'Регистрирующий орган', claimsAddress:'Адрес для претензий',
  hours:'Режим работы', terms:'Условия оказания услуг', privacy:'Политика обработки персональных данных',
  scheduleDemo:'Показывать пометку о демонстрационном расписании', ratesDemo:'Показывать пометку о демонстрационных ценах',
  shortAddress:'Адрес в шапке', disciplines:'Дисциплины', format:'Формат занятий', contactTitle:'Заголовок контактов',
  video:'Видео для первого экрана', videoCredit:'Источник или автор видео',
  mapUrl:'Ссылка на карту', mapLabel:'Текст ссылки на карту', contactCta:'Текст кнопки связи',
};
const addLabels = {programs:'Добавить направление',schedule:'Добавить занятие',rates:'Добавить пакет',
  media:'Добавить фото или видео', coverage:'Добавить публикацию', reviews:'Добавить отзыв',faq:'Добавить вопрос'};
const days = ['Понедельник','Вторник','Среда','Четверг','Пятница','Суббота','Воскресенье'];
const longText = new Set(['description','bio','text','answer','terms','privacy']);
const mediaKeys = new Set(['image','poster','url','video']);
const $ = id => document.getElementById(id);
let draft, baseline = '', etag = '', token = '', current = 'hero', demo = false;
let writing = false, uploads = 0, authAttempt = 0, reopening = false;
const openRecords = new Map(), localFiles = new Map();
const clone = value => structuredClone(value);
const changed = () => draft && JSON.stringify(draft) !== baseline;
const api = route => new URL('/api/' + route, apiOrigin()).href;

function el(tag, className, value) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (value !== undefined) node.textContent = value;
  return node;
}
function button(text, className, action) {
  const b = el('button',className,text);
  b.type = 'button';
  b.addEventListener('click',action);
  return b;
}
function merge(base, saved) {
  if (Array.isArray(base)) return Array.isArray(saved) ? clone(saved) : clone(base);
  if (base && typeof base === 'object') {
    return Object.fromEntries(Object.entries(base).map(([k,v]) => [k, merge(v,saved?.[k])]));
  }
  return typeof saved === typeof base ? saved : base;
}
function normalize(saved) {
  const result = merge(defaults,saved);
  preserveHeroMedia(result.hero,saved?.hero);
  updateDemoCoverage(result);
  for (const [k, template] of Object.entries(itemTemplates)) {
    result[k] = result[k].map(entry => merge(template,entry));
  }
  return result;
}
function feedback(message='', isError=false, action=null) {
  const box = $('feedback');
  box.replaceChildren(document.createTextNode(message));
  if (action) box.append(action);
  box.hidden = !message;
  box.classList.toggle('error',isError);
}
function authStatus(message='', error=false) {
  $('auth-status').textContent = message;
  $('auth-status').classList.toggle('error',error);
}
function status() {
  const dirty = Boolean(changed());
  $('sync').textContent = writing ? 'Сохранение…' : uploads ? 'Загрузка файла…' :
    dirty ? 'Есть изменения' : demo ? 'Деморежим' : 'Опубликовано';
  $('sync').dataset.dirty = String(dirty);
  $('save').disabled = writing || Boolean(uploads) || !dirty;
  $('preview').disabled = writing || Boolean(uploads);
  $('save').textContent = demo ? 'Применить в демо' : 'Опубликовать';
  $('editor-fields').inert = writing || Boolean(uploads);
  $('sections').inert = writing || Boolean(uploads);
  $('mobile-section').disabled = writing || Boolean(uploads);
  $('logout').disabled = $('mobile-logout').disabled = writing || Boolean(uploads);
}
async function request(route, options={}) {
  const cross = apiOrigin() !== location.origin;
  const headers = new Headers(options.headers);
  if (cross && token) headers.set('Authorization','Bearer ' + token);
  if (options.body) headers.set('Content-Type','application/json');
  const controller = new AbortController();
  const timeout = setTimeout(()=>controller.abort(),12000);
  try {
    const target = route.startsWith('/media/') ? new URL(route,apiOrigin()).href : api(route);
    const r = await fetch(target,{...options, headers, signal:controller.signal,
      cache:'no-store', credentials:cross?'omit':'same-origin',referrerPolicy:'no-referrer'});
    if (!r.headers.get('content-type')?.includes('application/json')) throw new Error('Сервер редактора недоступен. Попробуйте подключиться ещё раз.');
    const payload = await r.json();
    if (!r.ok) {
      const error = new Error(typeof payload.error==='string' ? payload.error : 'Сервер отклонил запрос.');
      error.status = r.status;
      throw error;
    }
    return {payload,etag:r.headers.get('ETag') || ''};
  } catch (error) {
    if (error instanceof TypeError || error.name==='AbortError') throw new Error('Нет соединения с сервером редактора. Проверьте сеть и повторите попытку.');
    throw error;
  } finally {clearTimeout(timeout)}
}
function showLogin() {
  $('studio').hidden = true;
  $('login-view').hidden = false;
  $('login-form').hidden = false;
  $('demo').hidden = reopening;
  $('password').value = '';
  $('password').type = 'password';
  document.querySelector('.show-password').setAttribute('aria-pressed','false');
  document.querySelector('.show-password').textContent = 'Показать';
}
function showStudio() {
  $('studio').hidden = false;
  $('login-view').hidden = true;
  $('demo-info').hidden = !demo;
  $('retry').hidden = true;
  renderNav();
  draw();
  window.scrollTo(0,0);
}
async function enterEditor(id) {
  if (!reopening) {
    const {payload,etag:version} = await request('content');
    if (id !== authAttempt) return;
    draft = normalize(payload); baseline = JSON.stringify(draft); etag = version;
  }
  if (id !== authAttempt) return;
  reopening = false; demo = false;
  feedback(); showStudio();
}
async function connect() {
  const id = ++authAttempt;
  $('retry').hidden = true;
  $('login-form').hidden = true;
  authStatus('Проверяем соединение…');
  try {
    const {payload} = await request('session');
    if (id !== authAttempt) return;
    if (payload.authenticated) await enterEditor(id);
    else { showLogin(); authStatus(); }
  } catch (error) {
    if (id !== authAttempt) return;
    showLogin(); authStatus(error.message,true); $('retry').hidden = false;
  }
}
function demoStart() {
  ++authAttempt; demo = true; reopening = false; token = ''; etag = ''; current='hero';
  draft = normalize({}); baseline = JSON.stringify(draft); openRecords.clear();
  feedback(); showStudio();
}
function confirmChange(title, detail, action) {
  const d = $('confirmation');
  $('confirm-title').textContent = title;
  $('confirm-detail').textContent = detail;
  $('confirm-action').textContent = action;
  d.returnValue = '';
  return new Promise(resolve => {
    d.addEventListener('close',()=>resolve(d.returnValue==='confirm'),{once:true});
    d.showModal();
  });
}
async function logout() {
  if (changed() && !await confirmChange('Выйти из редактора?','Несохранённые изменения будут потеряны.','Выйти')) return;
  if (!demo) {
    try { await request('logout',{method:'POST'}); }
    catch (error) { feedback(error.message,true); return; }
  }
  draft = null; baseline=''; token=''; etag=''; demo = false; reopening = false; current='hero';
  openRecords.clear(); localFiles.forEach((file,url)=>URL.revokeObjectURL(url)); localFiles.clear();
  showLogin(); feedback(); connect();
}
function navigate(key) {
  if (writing || uploads) return;
  current = key; feedback(); renderNav(); draw();
  window.scrollTo(0,0);
  if (!matchMedia('(max-width:720px)').matches) $('section-title').focus({preventScroll:true});
}
function renderNav() {
  const nav = $('sections'), mobile = $('mobile-section');
  nav.replaceChildren(); mobile.replaceChildren();
  for (const [key,label] of sections) {
    if (!(key in draft)) continue;
    const b = button(label,'',()=>navigate(key));
    b.prepend(el('span','nav-icon'));
    if (key===current) b.setAttribute('aria-current','page');
    nav.append(b);
    mobile.add(new Option(label,key,key===current,key===current));
  }
}
function labelFor(key) { return labels[key] || key }
function fieldId(path) { return 'field-' + path.join('-') }
function getOptions(key) {
  if (key==='weekday') return days.map((d,i)=>[i+1,d]);
  if (key==='programId') return [['','Выберите направление'], ...draft.programs.map(p=>[p.id,p.title || p.id])];
  if (key==='type') return [['photo','Фото'],['video','Видео']];
}
function safeMedia(value) {
  if (!value) return true;
  if (demo && localFiles.has(value)) return true;
  if (value.startsWith('//') || /[\\\u0000-\u0020]/.test(value)) return false;
  if (/^https:\/\//i.test(value)) {
    try { const u=new URL(value); return Boolean(u.hostname) && !u.username && !u.password; } catch {return false}
  }
  return /^(?:\/?assets\/|\/media\/)[^?#]+/i.test(value) && !value.includes('..');
}
function previewUrl(raw) {
  if (!raw || !safeMedia(raw)) return '';
  if (raw.startsWith('/media/')) return new URL(raw,apiOrigin()).href;
  if (/^(?:https:|blob:)/i.test(raw)) return raw;
  return new URL('../' + raw.replace(/^\//,''),location.href).href;
}
function galleryMedia(value) {
  if (!value || demo && localFiles.has(value)) return true;
  if (!safeMedia(value)) return false;
  const u=new URL(previewUrl(value));
  return u.origin===location.origin || (u.origin===apiOrigin() && u.pathname.startsWith('/media/'));
}
function isStoredPath(url) {
  return typeof url==='string' && /^\/media\/[a-z\d][\w.-]*$/i.test(url);
}
function referencesFile(content,url) {
  if (typeof content==='string') {
    if (content===url) return true;
    if (isStoredPath(url) && content.startsWith(apiOrigin()+'/media/')) {
      try {return new URL(content).pathname===url} catch {return false}
    }
    return false;
  }
  return Boolean(content && typeof content==='object' && Object.values(content).some(v=>referencesFile(v,url)));
}
function fileSize(bytes) {
  const n=Number(bytes);
  if (!Number.isFinite(n)) return '';
  return n>=1024*1024 ? (n/1024/1024).toLocaleString('ru-RU',{maximumFractionDigits:1})+' МиБ' :
    Math.max(1,Math.round(n/1024))+' КиБ';
}
function openLibrary(filter='',selectFile=null) {
  const dialog=el('dialog','file-library'), header=el('div','library-heading'), grid=el('div','library-grid');
  const title=selectFile ? (filter==='video'?'Выберите видео':'Выберите фотографию') : 'Библиотека файлов';
  const note=el('p','library-note',demo ?
    'Здесь хранятся выбранные в этой вкладке демофайлы. Для удаления сначала уберите файл из материала и примените изменения в демо.' :
    'Чтобы удалить исходный файл, сначала уберите его из материалов сайта и опубликуйте изменения. Затем удалите файл здесь.');
  dialog.setAttribute('aria-label',title);
  const close=button('Закрыть','mini',()=>dialog.close());
  header.append(el('h2','',title),close);
  const notice=el('p','library-status'); notice.setAttribute('role','status');
  const more=button('Показать ещё','secondary',()=>load(false));
  more.hidden=true;
  dialog.append(header,note,notice,grid,more); document.body.append(dialog);
  let cursor=null, items=[], busy=false;
  function drawFiles() {
    grid.replaceChildren();
    const visible=items.filter(file=>!filter || file.contentType.startsWith(filter==='video'?'video/':'image/'));
    for (const file of visible) {
      const card=el('article','file-card'), video=file.contentType.startsWith('video/');
      const preview=el(video?'video':'img','file-thumb'), publicUrl=previewUrl(file.url);
      if (video) { preview.controls=true; preview.playsInline=true; preview.preload='none'; preview.setAttribute('aria-label',file.name); }
      else { preview.loading='lazy'; preview.alt=''; }
      preview.src=publicUrl;
      const details=el('div','file-details'), name=el('h3','',file.name);
      const usedPublished=demo ? referencesFile(JSON.parse(baseline),file.url) : file.inUse;
      const usedDraft=referencesFile(draft,file.url);
      const usage=usedPublished?'Используется на сайте':usedDraft?'Добавлен в черновик':'Свободен';
      const meta=el('p','',[video?'Видео':'Фото',fileSize(file.size),usage].filter(Boolean).join(' · '));
      const actions=el('div','file-actions');
      if (selectFile) actions.append(button('Выбрать','mini',()=>{selectFile(file.url); dialog.close()}));
      const remove=button('Удалить','mini remove',async()=>{
        if (busy) return;
        if (!await confirmChange('Удалить исходный файл?',file.name + '. Файл исчезнет из библиотеки и перестанет открываться по прямой ссылке.','Удалить файл')) return;
        busy=true; grid.inert=true; more.disabled=true;
        try {
          if (demo) {URL.revokeObjectURL(file.url); localFiles.delete(file.url);}
          else await request(file.url,{method:'DELETE'});
          items=items.filter(item=>item.url!==file.url); drawFiles(); notice.textContent='Файл удалён.';
        } catch (error) {
          if (error.status===409) {file.inUse=true; drawFiles();}
          notice.textContent=error.message;
        } finally {busy=false; grid.inert=false; more.disabled=false;}
      });
      remove.disabled=Boolean(usedPublished || usedDraft);
      if (remove.disabled) remove.title='Уберите файл из материалов и сохраните изменения, чтобы освободить его.';
      actions.append(remove); details.append(name,meta,actions); card.append(preview,details); grid.append(card);
    }
    if (!visible.length) {
      const message = items.length ? 'Подходящих файлов на этой странице пока нет.' :
        'В библиотеке пока нет файлов. Откройте карточку материала и нажмите «Выбрать файл».';
      grid.append(el('p','empty',message));
    }
    more.hidden=!cursor;
  }
  async function load(first=true) {
    if (busy) return;
    busy=true; more.disabled=true; notice.replaceChildren(document.createTextNode('Загружаем файлы…'));
    try {
      if (demo) {items=[...localFiles.values()].reverse();cursor=null;}
      else {
        const tail=!first && cursor?'?cursor='+encodeURIComponent(cursor):'';
        const {payload}=await request('media'+tail);
        if (!Array.isArray(payload.files)) throw new Error('Сервер не вернул список файлов.');
        const rows=payload.files.filter(f=>f && isStoredPath(f.url) && typeof f.contentType==='string' && typeof f.name==='string');
        const existing=first?[]:items;
        items=[...new Map([...existing,...rows].map(f=>[f.url,f])).values()]; cursor=payload.cursor || null;
      }
      if (dialog.open) {drawFiles(); notice.textContent='';}
    } catch (error) {
      if (dialog.open) {
        notice.replaceChildren(document.createTextNode(error.message+' '),button('Повторить','mini',()=>load(first)));
        if (error.status===401) notice.append(button('Войти снова','mini',()=>{
          dialog.close(); token=''; reopening=true; showLogin(); authStatus('Введите пароль. Черновик сохранён в этой вкладке.');
        }));
      }
    } finally {busy=false; more.disabled=false;}
  }
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  dialog.showModal(); close.focus(); load();
}
function titleOf(group,item) {
  const program = draft.programs.find(p=>p.id === item.programId)?.title || '';
  if (group==='schedule') return [program,days[item.weekday-1],item.time].filter(Boolean).join(' · ');
  if (group==='rates') return [item.title || 'Новый пакет',program].filter(Boolean).join(' · ');
  return item.title || item.author || item.question || ('Новая запись');
}
function uploadWidget(field,input,object,key,update,gallery) {
  const row = el('div','upload'), hint = el('span',''), progress=el('progress');
  const type=key==='video' || (key==='url' && object.type==='video') ? 'video':'photo';
  const choose=el('input'); choose.type='file'; choose.accept=acceptFor(type);
  const pick=button('Выбрать файл','mini',()=>choose.click());
  hint.textContent = type==='video' ? 'MP4 или WebM, до 48 МиБ' : 'Изображение до 12 МиБ';
  progress.max=100; progress.hidden=true; progress.setAttribute('aria-label','Загрузка файла');
  const media=el(type==='video'?'video':'img','media-preview');
  if (type==='video') {media.controls=true; media.preload='none'} else {media.alt='Предпросмотр изображения'; media.loading='lazy'}
  const refresh = () => {
    const raw=input.value.trim();
    const url=key==='video' && !(demo && localFiles.get(raw)?.contentType.startsWith('video/')) ? heroVideoUrl(raw,new URL('../',location.href)) :
      gallery && !galleryMedia(raw) ? '' : previewUrl(raw);
    media.hidden=!url;
    if (url) media.src=url; else media.removeAttribute('src');
  };
  input.addEventListener('change',refresh); refresh();
  choose.addEventListener('change',async()=>{
    const file=choose.files?.[0]; if (!file) return;
    choose.value='';
    if (!acceptFor(type).split(',').map(s=>s.trim()).includes(file.type.toLowerCase())) {
      hint.textContent='Выберите файл одного из поддерживаемых форматов.'; return;
    }
    if (!file.size || file.size>(type==='video'?48:12)*1024*1024) {hint.textContent='Размер файла превышает лимит или файл пуст.'; return}
    uploads++; pick.disabled=input.disabled=true; progress.value=0; progress.hidden=false; status();
    try {
      let url;
      if (demo) {
        url=URL.createObjectURL(file);
        localFiles.set(url,{url,name:file.name,size:file.size,contentType:file.type,uploadedAt:new Date().toISOString()});
      }
      else { ({url}=await uploadMedia(file,{token,endpoint:api('media'),onProgress:p=>{progress.value=p}})); }
      input.value=url; update(); refresh();
      hint.textContent=demo?'Файл прикреплён для демонстрации.':'Файл загружен. Опубликуйте изменения.';
    } catch (error) { hint.textContent=error.message || 'Ошибка загрузки. Попробуйте снова.'; }
    finally { uploads--; pick.disabled=input.disabled=false; progress.hidden=true; status(); }
  });
  const reuse=button('Из библиотеки','mini',()=>openLibrary(type,url=>{input.value=url;update();refresh();}));
  row.append(choose,pick,reuse,hint,progress); field.append(row,media);
}
function controls(object,path,afterUpdate) {
  const grid=el('div','field-grid');
  for (const [key,value] of Object.entries(object)) {
    const coverageUrl=path[0]==='coverage' && key==='url';
    const caption = coverageUrl ? 'Ссылка на публикацию Telegram' : path[0]==='branding' && key==='name' ? 'Название секции' : labelFor(key);
    const field=el('div','field'), lab=el('label','',caption), id=fieldId([...path,key]);
    lab.htmlFor=id;
    const options=getOptions(key);
    const numeric=typeof value==='number' || typeof itemTemplates[path[0]]?.[key]==='number';
    const input=el(options?'select':longText.has(key)?'textarea':'input');
    input.id=id;
    if (typeof value==='boolean') {
      field.classList.add('field--check'); input.type='checkbox'; input.checked=value;
      lab.prepend(input); field.append(lab);
    } else {
      if (options) options.forEach(([v,text])=>input.add(new Option(text,v)));
      else if (input.tagName==='INPUT') input.type=numeric?'number':key==='time'?'time':key==='email'?'email':'text';
      if (numeric && !options) {input.min=String(key==='price'?0:1); input.step=key==='price'?'0.01':'1'}
      if (key==='inn'||key==='ogrn') input.inputMode='numeric';
      if (key==='id') input.readOnly=true;
      input.value=value;
      field.append(lab,input);
      if (longText.has(key) || mediaKeys.has(key)) field.classList.add('full');
    }
    const update=()=>{
      if (key==='video' && object.video!==input.value && object.videoCredit) {
        object.videoCredit='';
        const credit=$(fieldId([...path,'videoCredit']));
        if (credit) credit.value='';
      }
      if (typeof value==='boolean') object[key]=input.checked;
      else if (numeric) object[key]=input.value===''?null:Number(input.value);
      else object[key]=input.value;
      if (afterUpdate) afterUpdate(key);
      feedback(); status();
    };
    input.addEventListener(input.tagName==='SELECT' || input.type==='checkbox'?'change':'input',update);
    if (mediaKeys.has(key) && !coverageUrl) uploadWidget(field,input,object,key,update,path[0]==='media');
    if (key==='id') { // A stable value connects programmes to prices and timetable entries.
      field.hidden=true; input.tabIndex=-1;
    }
    grid.append(field);
  }
  return grid;
}
function remember(group) {
  if (!openRecords.has(group)) openRecords.set(group,new Set());
  return openRecords.get(group);
}
function record(group,item,index) {
  const d=el('details','record'), summary=el('summary'), name=el('span','record-name',titleOf(group,item));
  const opened=remember(group); d.open=opened.has(item.id); d.dataset.item=item.id;
  d.addEventListener('toggle',()=>{if (d.isConnected) d.open?opened.add(item.id):opened.delete(item.id)});
  summary.append(name); d.append(summary);
  const content=el('div','record-content'), actions=el('div','record-tools'), items=draft[group];
  const move=delta=>{
    [items[index],items[index+delta]]=[items[index+delta],items[index]];
    opened.add(item.id); draw(); focusItem(item.id);
  };
  const up=button('Выше','mini',()=>move(-1)), down=button('Ниже','mini',()=>move(1));
  up.disabled=index===0; down.disabled=index===items.length-1;
  const remove=button('Удалить','mini remove',async()=>{
    if (group==='programs' && [...draft.schedule,...draft.rates].some(r=>r.programId===item.id)) {
      feedback('Направление используется в расписании или ценах. Сначала перенесите его записи в другое направление или удалите их.',true);
      $('feedback').scrollIntoView({block:'center'}); return;
    }
    if (!await confirmChange('Удалить запись?',titleOf(group,item),'Удалить')) return;
    items.splice(index,1); opened.delete(item.id); draw();
    const next=items[Math.min(index,items.length-1)]; if (next) focusItem(next.id); else $('add-item')?.focus();
  });
  content.append(controls(item,[group,index],key=>{
    name.textContent=titleOf(group,item);
    if (key==='type') {opened.add(item.id); draw(); document.getElementById(fieldId([group,index,key]))?.focus()}
  }),actions);
  actions.append(up,down,remove); d.append(content); return d;
}
function focusItem(id) {
  const card=[...document.querySelectorAll('.record')].find(x=>x.dataset.item===id);
  card?.querySelector('summary')?.focus();
}
function addItem() {
  const g=current, item=clone(itemTemplates[g]);
  item.id=g+'-'+crypto.randomUUID();
  if ('programId' in item) item.programId=draft.programs[0]?.id || '';
  draft[g].push(item); remember(g).add(item.id); draw(); focusItem(item.id);
}
function draw() {
  const [key,title,help,meta]=sections.find(([key])=>key===current);
  $('section-title').textContent=title; $('section-help').textContent=help;
  const fields=$('editor-fields'); fields.replaceChildren();
  if (meta && draft[meta]) {
    const heading=el('div','editor-panel');
    heading.append(el('h2','subheading','Заголовок раздела'),controls(draft[meta],[meta])); fields.append(heading);
  }
  if (Array.isArray(draft[key])) {
    const list=el('div','array-panel'); list.append(el('h2','',title));
    if (key==='media') list.append(button('Библиотека файлов','secondary',()=>openLibrary()));
    if (!draft[key].length) list.append(el('p','empty','Здесь пока нет записей.'));
    draft[key].forEach((item,index)=>list.append(record(key,item,index)));
    const add=button(addLabels[key] || 'Добавить запись','add',addItem); add.id='add-item'; list.append(add); fields.append(list);
  } else {
    const panel=el('div','editor-panel'); panel.append(controls(draft[key],[key])); fields.append(panel);
  }
  status();
}
function invalid(path,message) {return {path,message}}
function checkEntry(object,path) {
  for (const [key,value] of Object.entries(object)) {
    const p=[...path,key];
    if (['duration','visits','weekday','price'].includes(key) && (!Number.isFinite(value) || value<(key==='price'?0:1) ||
      key!=='price' && !Number.isInteger(value) || key==='weekday' && value>7)) return invalid(p,'Проверьте числовое значение.');
    if (key==='programId' && !draft.programs.some(program=>program.id===value)) return invalid(p,'Выберите существующее направление.');
    if (key==='time' && !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return invalid(p,'Укажите время в формате ЧЧ:ММ.');
    if (key==='mapUrl' && value) {
      try {
        const link=new URL(value);
        if (link.protocol!=='https:' || !link.hostname || link.username || link.password) throw new Error();
      } catch { return invalid(p,'Укажите полную HTTPS-ссылку на карту.'); }
    }
    if (['title','author','text','question','answer','name','cta'].includes(key) && !String(value).trim()) return invalid(p,'Заполните поле «'+labelFor(key)+'».');
    if (key==='type' && !['photo','video'].includes(value)) return invalid(p,'Выберите тип материала.');
    if (path[0]==='coverage' && key==='url' && !telegramPostUrl(value)) return invalid(p,'Укажите ссылку на отдельную публикацию Telegram, например https://t.me/kinderflip_kzn/123.');
    if (path[0]==='hero' && key==='video' && value && !(demo && localFiles.get(value)?.contentType.startsWith('video/')) && !heroVideoUrl(value,new URL('../',location.href))) {
      return invalid(p,'Выберите MP4 или WebM из библиотеки, загрузите видео или укажите файл из папки assets на сайте.');
    }
    if (path[0]==='media' && mediaKeys.has(key) && !galleryMedia(value)) return invalid(p,'Для галереи выберите файл из библиотеки или загрузите его на сайт. Внешние хостинги галерея не поддерживает.');
    if (mediaKeys.has(key) && key!=='video' && !safeMedia(value)) return invalid(p,'Укажите HTTPS-ссылку на файл, выберите файл для загрузки или оставьте поле пустым.');
    if (['telegramUrl','channelUrl'].includes(key) && value && !/^https:\/\/(?:t\.me|telegram\.me)\/[a-z\d_+/-]+\/?$/i.test(value)) return invalid(p,'Укажите ссылку Telegram с адресом https://t.me/.');
    if (key==='email' && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return invalid(p,'Проверьте адрес электронной почты.');
    if (key==='inn' && value && !/^\d{10}(?:\d{2})?$/.test(value)) return invalid(p,'ИНН должен состоять из 10 или 12 цифр.');
    if (key==='ogrn' && value && !/^\d{13}(?:\d{2})?$/.test(value)) return invalid(p,'ОГРН должен содержать 13 цифр, ОГРНИП — 15.');
  }
}
function validation() {
  for (const [key,value] of Object.entries(draft)) {
    if (Array.isArray(value)) {
      const ids=new Set();
      for (const [i,row] of value.entries()) {
        if (!row.id || ids.has(row.id)) return invalid([key,i,Object.keys(row).find(k=>k!=='id')],'Идентификаторы записей должны быть уникальными. Удалите повтор и добавьте запись заново.');
        ids.add(row.id);
        const err=checkEntry(row,[key,i]); if (err) return err;
      }
    } else {
      const err=checkEntry(value,[key]); if (err) return err;
    }
  }
}
function showProblem(problem) {
  const [key,index]=problem.path;
  const target=sections.find(([k,,,meta])=>k===key || meta===key);
  if (typeof index==='number') remember(key).add(draft[key][index].id);
  navigate(target[0]); feedback(problem.message,true);
  const input=$(fieldId(problem.path));
  input?.focus(); input?.scrollIntoView({block:'center'});
}
async function save() {
  if (writing || uploads || !changed()) return;
  const err=validation(); if (err) return showProblem(err);
  const body=JSON.stringify(draft);
  if (new Blob([body]).size>512*1024) {feedback('Объём текста превышает 512 КиБ. Сократите тексты или число записей.',true); return}
  if (demo) {baseline=body; status(); feedback('Изменения применены в деморежиме.'); return}
  writing=true; status(); feedback();
  try {
    const result=await request('content',{method:'PUT',body,headers:etag?{'If-Match':etag}:{}});
    baseline=body; etag=result.etag; feedback('Изменения опубликованы.');
  } catch (error) {
    if (error.status===401) {
      token=''; reopening=true; showLogin(); authStatus('Время входа истекло. Введите пароль ещё раз. Ваш черновик сохранён в этой вкладке.',true);
    } else if (error.status===412) {
      const reload=button('Загрузить новую версию','',async()=>{
        if (!await confirmChange('Загрузить опубликованный контент?','Текущие изменения в редакторе будут заменены последней версией.','Загрузить')) return;
        try { await enterEditor(++authAttempt); } catch (e) {feedback(e.message,true)}
      });
      feedback('У сайта появилась более свежая версия. Скопируйте нужные правки перед её загрузкой.',true,reload);
    } else feedback(error.message,true);
  } finally {writing=false;status()}
}
$('login-form').addEventListener('submit',async e=>{
  e.preventDefault(); const id=++authAttempt; const submit=e.submitter || $('login-form').querySelector('[type=submit]');
  submit.disabled=true; authStatus('Проверяем пароль…');
  try {
    const {payload}=await request('login',{method:'POST',body:JSON.stringify({password:$('password').value})});
    if (id!==authAttempt) return;
    $('password').value=''; token=payload.token || ''; await enterEditor(id);
  } catch (error) {if (id===authAttempt) authStatus(error.message,true)}
  finally {submit.disabled=false}
});
document.querySelector('.show-password').addEventListener('click',e=>{
  const reveal=$('password').type==='password';
  $('password').type=reveal?'text':'password';
  e.currentTarget.textContent=reveal?'Скрыть':'Показать';
  e.currentTarget.setAttribute('aria-pressed',String(reveal));
});
$('retry').addEventListener('click',connect); $('demo').addEventListener('click',demoStart);
$('save').addEventListener('click',save); $('logout').addEventListener('click',logout);
$('preview').addEventListener('click',()=>{
  const problem=validation();
  if (problem) return showProblem(problem);
  try {openEditorPreview(draft,demo);}
  catch(error) {feedback(error.message,true);}
});
$('mobile-logout').addEventListener('click',logout); $('mobile-section').addEventListener('change',e=>navigate(e.target.value));
window.addEventListener('beforeunload',event=>{
  if (changed() || uploads || writing) {event.preventDefault();event.returnValue=''}
});
if (new URLSearchParams(location.search).get('demo') === '1') demoStart();
else connect();
