const $ = selector => document.querySelector(selector);
const root = new URL('../', location.href);
const previewKey = 'atelier-preview:' + root.pathname;
const icons = {
  home: 'M3 10 12 3l9 7v11h-7v-7h-4v7H3z',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  hidden: 'm3 3 18 18M9 5.5a11 11 0 0 1 3-.5c6 0 10 7 10 7a21 21 0 0 1-3.5 4.4m-3 2A11 11 0 0 1 12 19C6 19 2 12 2 12a20 20 0 0 1 4-5m3 4a3 3 0 0 0 4 4',
  page: 'M3 4h18v16H3zM3 9h18M8 9v11',
  store: 'M4 10v11h16V10M5 3h14l3 6c0 3-4 4-5 1-1 3-4 3-5 0-1 3-4 3-5 0-1 3-5 2-5-1zM9 21v-6h6v6',
  gift: 'M3 8h18v4H3zm2 4v9h14v-9M12 8v13M12 8C1 8 6-2 12 8 18-2 23 8 12 8Z',
  classes: 'M4 21c3-2-2-6 6-7 2 6-2 7-6 7Zm5-7 9-11c2-2 5 1 3 3L10 16M4 4v6M1 7h6',
  gallery:'M3 4h18v16H3zM3 17l5-5 3 3 4-5 6 7M10 9A1.5 1.5 0 1 1 7 9a1.5 1.5 0 0 1 3 0Z',
  review:'M4 4h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1h-9l-7 4v-4H3V5a1 1 0 0 1 1-1ZM7 9h10M7 13h6',
  faq:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM9 9a3 3 0 1 1 4 3c-1 .4-1 1-1 2M12 17v.1',
  pin:'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Zm-5 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  legal:'M5 2h10l4 4v16H5zM14 2v5h5M9 11h6M9 15h6M9 19h2',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
  exit:'M10 3H4v18h6M9 12h12m-5-5 5 5-5 5',
  play:'M6 4v16l13-8z',
  x:'M5 5l14 14M19 5 5 19',
  check:'m4 12 5 5L20 6',
  plus:'M4 12h16M12 4v16',
  menu:'M3 6h18M3 12h18M3 18h18',
  edit:'m4 15 12-12 5 5L9 20l-6 1zM14 5l5 5',
  trash:'M3 6h18M9 6V3h6v3m-10 0 1 15h12l1-15m-9 4v7m4-7v7',
  up:'m6 15 6-6 6 6',
  down:'m6 9 6 6 6-6',
  search:'M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-2 6 6 6',
  reset:'M4 11a8 8 0 1 1 1 6M4 4v7h7',
  upload:'M4 15v5h16v-5M12 15V3m-5 5 5-5 5 5',
  document:'M5 2h10l4 4v16H5zM8 14l3 3 5-6',
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 11v6M12 7v.1'
};
const ico = name => `<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d="${icons[name]}"/></svg>`;
document.querySelectorAll('[data-icon]').forEach(el => el.insertAdjacentHTML('afterbegin',ico(el.dataset.icon)));
const esc = s => String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const mediaPath = path => path?.startsWith('blob:') ? path : path?.match(/^\/(assets|media)\//) ? new URL(path.slice(1),root).href : '';
const photo = (path,alt='',loading='lazy') => mediaPath(path) ? `<img src="${esc(mediaPath(path))}" alt="${esc(alt)}" loading="${loading}">` : ico('gallery');
const rub = value => new Intl.NumberFormat('ru-RU').format(value) + ' ₽';
const sections = {
  home: ['Обзор','home'],
  site: ['Главная страница','page'],
  products: ['Каталог','gift','Добавить товар','Новый товар','Карточка товара',500],
  classes: ['Мастер-классы','classes','Добавить занятие','Новый мастер-класс','Мастер-класс',100],
  gallery: ['Фото и видео','gallery','Добавить материал','Новый материал','Фото или видео',250],
  reviews: ['Отзывы','review','Добавить отзыв','Новый отзыв','Отзыв гостя',500],
  faq: ['Вопросы и ответы','faq','Добавить вопрос','Новый вопрос','Вопрос и ответ',100],
  contacts: ['Контакты','pin'],
  legal: ['Реквизиты и документы','legal']
};
const labels = {
  name:'Название мастерской',tagline:'Подпись к названию',title:'Заголовок',accent:'Вторая строка заголовка',intro:'Короткое описание',hero:'Главное фото',
  aboutTitle:'Заголовок раздела',about:'История мастерской',aboutImage:'Фото мастерской',phone:'Телефон',telegram:'Личный Telegram',channel:'Канал в Telegram',address:'Адрес мастерской',hours:'Часы работы',catalogTitle:'Каталог',classTitle:'Мастер-классы',galleryTitle:'Фото и видео',reviewTitle:'Отзывы',contactTitle:'Контакты',
  status:'Правовой статус',seller:'Полное имя или наименование продавца',inn:'ИНН',ogrn:'ОГРН или ОГРНИП',email:'Электронная почта',payment:'Оплата',delivery:'Доставка и самовывоз',returns:'Возврат и претензии',privacy:'Политика обработки персональных данных',terms:'Условия заказа',
  category:'Категория',price:'Цена, ₽',priceFrom:'Цена «от»',image:'Фотография',description:'Описание',details:'Характеристики и состав',certificate:'Ссылка на документ о соответствии',duration:'Длительность',age:'Возраст',min:'Минимум участников',max:'Максимум участников',type:'Формат',url:'Материал',poster:'Обложка видео',text:'Текст отзыва',date:'Дата',question:'Вопрос',answer:'Ответ',visible:'Показывать на сайте'
};
const fieldGroups = {
  site:[['Первый экран','name tagline title accent intro hero'],['О мастерской','aboutTitle about aboutImage'],['Заголовки разделов','catalogTitle classTitle galleryTitle reviewTitle contactTitle']],
  contacts:[['Связь с гостями','phone telegram channel'],['Как вас найти','address hours']],
  legal:[['Сведения о продавце','seller status inn ogrn address email'],['Покупателям','payment delivery returns'],['Документы','privacy terms']]
};
const lists = {
  products:'title category price priceFrom image description details certificate visible',
  classes:'title price age duration min max image description visible',
  gallery:'type title url poster visible',
  reviews:'name date text visible', faq:'question answer visible'
};
const notes = {
  site:'Настройте обложку сайта, историю мастерской и названия разделов.',
  contacts:'Укажите действующие контакты. Имена в Telegram вводите без символа @.',
  legal:'Это демонстрация редактора. Не вводите настоящие реквизиты и персональные данные.',
  products:'Здесь можно менять цены, фотографии и порядок товаров в каталоге.',
  classes:'Цена за одного гостя и размер группы используются в калькуляторе.',
  gallery:'Добавляйте фотографии и видео. Для будущего ролика можно оставить только обложку.',
  reviews:'Публикуйте отзывы с разрешения автора. Личные данные можно заменить псевдонимом.',
  faq:'Соберите здесь ответы на частые вопросы посетителей.'
};
const hints = {
  hero:'Выберите горизонтальное фото. Главный объект лучше расположить справа.',
  price:'Если указать 0, цену нужно будет уточнить у мастера.',
  details:'Укажите материал, изготовителя, назначение, размеры или массу, состав и срок годности, если применимо.',
  certificate:'Укажите полный адрес страницы в реестре, начиная с https://.',
  privacy:'Перед публикацией укажите фактические цели, основания и порядок обработки данных.',
  poster:'Покажем обложку до запуска ролика. Если ролика ещё нет, укажите хотя бы обложку.'
};
const limits = {name:60,tagline:160,title:160,accent:160,intro:600,aboutTitle:160,phone:40,telegram:32,channel:32,address:500,hours:200,catalogTitle:160,classTitle:160,galleryTitle:160,reviewTitle:160,contactTitle:160,status:120,seller:300,inn:12,ogrn:15,email:254,privacy:50000,terms:50000,category:80,certificate:2048,duration:80,age:80,date:80,question:300};
const placeholders = {telegram:'Личный аккаунт',channel:'Канал мастерской',status:'Например, ИП',age:'6+',duration:'40–60 минут',date:'12 декабря 2026',certificate:'https://…',category:'Например, Керамика'};
const initial = {
  products:{title:'',category:'',price:0,priceFrom:false,image:'',description:'',details:'',certificate:'',visible:true},
  classes:{title:'',price:900,age:'6+',duration:'1 час',min:1,max:5,image:'',description:'',visible:true},
  gallery:{type:'image',title:'',url:'',poster:'',visible:true},
  reviews:{name:'',date:'',text:'',visible:true},faq:{question:'',answer:'',visible:true}
};
let data, original, section='home', edited, index, search='', upload=false;
let dirty=false;
const drawer=$('#drawer');
const confirmDialog=$('#confirmation');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let reduceMotion=reduced.matches;
const running=new Set();
let countFrame=0;
function motion(node,frames,duration,delay=0){
  if(!node?.animate||reduceMotion)return;
  const animation=node.animate(frames,{duration,delay,fill:'backwards',easing:'cubic-bezier(.2,.76,.25,1)'});
  running.add(animation);
  animation.onfinish=animation.oncancel=()=>running.delete(animation);
}
function reveal(selector,wait=0,step=34,limit=8){
  if(reduceMotion)return;
  [...document.querySelectorAll(selector)].slice(0,limit).forEach((el,i)=>{
    motion(el,[{opacity:.25,transform:'translateY(12px)'},{opacity:1,transform:'translateY(0)'}],370,wait+step*i);
  });
}
function finishCounters(){
  cancelAnimationFrame(countFrame);
  document.querySelectorAll('.stats strong[data-total]').forEach(el=>{
    el.textContent=el.dataset.total;delete el.dataset.total;
  });
}
function countUp(){
  if(reduceMotion)return;
  const digits=[...document.querySelectorAll('.stats strong')];
  if(!digits.length)return;
  const start=performance.now();
  for(const el of digits){
    el.dataset.total=el.textContent;
    el.parentElement.setAttribute('aria-label',el.nextElementSibling.textContent+' · '+el.dataset.total);
    el.textContent='0';
  }
  const tick=now=>{
    if(reduceMotion||now-start>880)return finishCounters();
    digits.forEach((el,i)=>{
      const progress=Math.max(0,Math.min(1,(now-start-130-i*45)/595));
      const value=String(Math.round(Number(el.dataset.total)*(1-(1-progress)**3)));
      if(el.textContent!==value)el.textContent=value;
    });
    countFrame=requestAnimationFrame(tick);
  };
  countFrame=requestAnimationFrame(tick);
}
reduced.addEventListener('change',event=>{
  reduceMotion=event.matches;
  if(!reduceMotion)return;
  for(const animation of running)animation.cancel();
  running.clear();finishCounters();
});
function welcome(){
  reveal('.brand, #rail footer, #top',0,40);
  if(matchMedia('(min-width: 981px)').matches)reveal('#sections button',40,32,10);
}
function savedRow(i){
  motion(document.querySelector('[data-index="'+i+'"]'),[
    {backgroundColor:'#d1e8dc',boxShadow:'inset 4px 0 #347664'},
    {backgroundColor:'transparent',boxShadow:'inset 0 0 transparent'}
  ],1100);
  motion($('#sections [aria-current] small'),[
    {transform:'scale(1)'},{transform:'scale(1.34)',color:'#aa4b31'},{transform:'scale(1)'}
  ],480);
}
function notify(message,error=false){
  document.querySelectorAll('.toast').forEach(el=>el.remove());
  const n=document.createElement('div');
  n.setAttribute('role',error?'alert':'status');
  n.className=error?'error':'';
  n.innerHTML=ico(error?'info':'check')+`<span>${esc(message)}</span>`;
  (confirmDialog.open ? confirmDialog : drawer.open ? drawer : $('#notices')).append(n);
  n.classList.add('toast');
  if(!error)motion(n.querySelector('path'),[{strokeDasharray:'30',strokeDashoffset:30},{strokeDasharray:'30',strokeDashoffset:0}],440,85);
  setTimeout(()=>n.remove(),error?7000:3600);
}
function ask(title,copy,action,destructive=false){
  $('#confirm-symbol').innerHTML=ico(destructive?'trash':'info');
  $('#confirm-title').textContent=title;
  $('#confirm-copy').textContent=copy;
  $('#accept').textContent=action;
  $('#accept').classList.toggle('danger',destructive);
  confirmDialog.showModal();
  return new Promise(resolve=>{
    confirmDialog.oncancel=e=>{e.preventDefault();confirmDialog.close('no');};
    $('#reject').onclick=()=>confirmDialog.close('no');
    $('#accept').onclick=()=>confirmDialog.close('yes');
    confirmDialog.onclose=()=>resolve(confirmDialog.returnValue==='yes');
  });
}
async function loadContent(){
  const response=await fetch(new URL('content.json',root),{cache:'no-store',credentials:'omit'});
  if(!response.ok)throw Error('Не удалось получить данные.');
  const result=await response.json();
  if(!result?.data?.site?.name)throw Error('Проверьте содержимое витрины.');
  return result.data;
}
function names(){
  document.querySelectorAll('[data-name]').forEach(node=>{node.textContent=data.site.name;node.classList.toggle('long-brand',data.site.name.length>13);});
  document.title=`${data.site.name} · Кабинет мастерской`;
}
function state(){
  dirty=JSON.stringify(data)!==original;
  $('#sync').textContent=dirty?'Правки видны только вам':'Пробные изменения не публикуются';
  $('#sync').classList.toggle('dirty',dirty);
  $('#publish').disabled=!dirty||upload;
  $('#preview').disabled=upload;
}
function navigation(){
  $('#sections').innerHTML=Object.entries(sections).map(([id,[label,icon]])=>`${['site','contacts'].includes(id)?`<p>${id==='site'?'Содержание':'Настройки'}</p>`:''}<button type="button" data-section="${id}" ${section===id?'aria-current="page"':''}>${ico(icon)}<span>${label}</span>${lists[id]?`<small>${data[id].length}</small>`:''}</button>`).join('');
}
function menu(open){
  $('#workspace').classList.toggle('menu-open',open);
  $('#open-rail').setAttribute('aria-expanded',String(open));
  $('#veil').hidden=!open;
  $('.body').inert=open;
  document.body.classList.toggle('no-scroll',open);
  if(open){$('#close-rail').focus();reveal('#sections button',45,22,10);}
}
function navigate(id){
  if(upload) return notify('Дождитесь окончания операции.',true);
  menu(false); section=id; search='';
  render(); window.scrollTo({top:0,behavior:'instant'}); $('#page').focus({preventScroll:true});
}
function render(animate=true){
  finishCounters();
  navigation(); names(); state();
  const page=$('#page');
  if(section==='home') home(page);
  else {
    const [label,,add]=sections[section];
    page.innerHTML=`<div class="page-head"><div><p class="eyebrow">${section==='legal'||section==='contacts'?'Настройки':'Содержание'}</p><h1>${label}</h1></div>${add?`<button type="button" class="primary" id="add">${ico('plus')}${add}</button>`:''}</div><p class="description">${notes[section]}</p>`;
    if(lists[section]){
      page.insertAdjacentHTML('beforeend',`<div class="tools"><label class="find">${ico('search')}<input type="search" autocomplete="off" id="search" aria-label="Поиск по разделу" placeholder="Поиск по разделу" value="${esc(search)}"></label><span id="counts"></span></div><div id="rows"></div>`);
      $('#search').oninput=e=>{search=e.target.value;renderRows();};
      $('#add').onclick=()=>edit(-1);
      renderRows();
    }else{
      const current=data[section==='legal'?'legal':'site'];
      page.insertAdjacentHTML('beforeend',`<form id="settings">${fieldGroups[section].map(([heading,keys])=>`<fieldset><legend>${heading}</legend><div class="grid">${keys.split(' ').map(key=>field(key,current)).join('')}</div></fieldset>`).join('')}</form>`);
      $('#settings').onsubmit=e=>e.preventDefault();
      bindFields($('#settings'),current,true);
    }
  }
  if(animate){
    reveal('.page-head, #page>.description, .cover, .tools, .actions, .setup',0,42);
    reveal('#rows .row, #rows .empty, #settings fieldset',75,30,7);
    reveal('.stats button',130,45);
    countUp();
  }
}
function home(page){
  const s=data.site;
  const stats=['products','classes','gallery','reviews'];
  page.innerHTML=`<div class="page-head"><div><p class="eyebrow">Знакомство с редактором</p><h1>Обзор мастерской</h1></div></div>
    <p class="description">Добавьте товар, ролик или отзыв и нажмите «Предпросмотр». Правки видны только в этом браузере и исчезнут при обновлении страницы.</p>
    <section class="cover">${photo(s.hero,'','eager')}<div><p>${esc(s.tagline)}</p><h2>${esc(s.title)} <em>${esc(s.accent)}</em></h2><button class="light" type="button" data-go="site">${ico('edit')}Изменить главную</button></div></section>
    <div class="stats">${stats.map(key=>`<button type="button" data-go="${key}">${ico(sections[key][1])}<strong>${data[key].length}</strong><span>${key==='products'?'Товары':sections[key][0]}</span></button>`).join('')}</div>
    <section class="actions"><h2>Быстрые действия</h2><div>${['products','gallery','reviews'].map(key=>`<button class="secondary" type="button" data-new="${key}">${ico('plus')}${key==='gallery'?'Добавить фото или видео':sections[key][2]}</button>`).join('')}</div></section>
    ${!data.legal.seller||!data.legal.inn||!data.legal.email?`<button type="button" class="setup" data-go="legal">${ico('document')}<div><b>Реквизиты мастерской</b><span>Посмотрите, где можно указать данные продавца и условия заказа.</span></div>${ico('edit')}</button>`:''}`;
}
function renderRows(){
  const q=search.toLocaleLowerCase('ru').trim();
  const el=$('#rows');
  const items=data[section];
  const count=items.filter(item=>item.visible).length;
  $('#counts').textContent=`На сайте · ${count} из ${items.length}`;
  const rowButton=(action,title,icon,disabled=false)=>`<button type="button" class="icon" title="${title}" aria-label="${title}" data-action="${action}" ${disabled?'disabled':''}>${ico(icon)}</button>`;
  el.innerHTML=items.map((item,i)=>{
    const title=item.title||item.name||item.question;
    const desc={
      products:`${item.category} · ${item.price?(item.priceFrom?'от ':'')+rub(item.price):'Цена по запросу'}`,
      classes:`${rub(item.price)} · ${item.age} · ${item.min}–${item.max} чел.`,
      gallery:item.type==='image'?'Фото':item.url?'Видео':'Видео · пока только обложка',reviews:item.text,faq:item.answer
    }[section];
    if(q&&!`${title} ${desc}`.toLocaleLowerCase('ru').includes(q)) return '';
    const src=item.image|| (item.type==='video'?item.poster:item.url);
    return `<article class="row ${item.visible?'':'muted'}" data-index="${i}">
      <button type="button" data-action="edit" class="item"><span class="thumb">${src?photo(src):ico(item.type==='video'?'play':sections[section][1])}</span><span class="info"><b>${esc(title)}</b><span>${esc(desc)}</span></span></button>
      <div class="controls">
        <button type="button" class="visibility" data-action="visibility" title="${item.visible?'Скрыть с сайта':'Показать на сайте'}" aria-pressed="${item.visible}">${ico(item.visible?'eye':'hidden')}<span>${item.visible?'На сайте':'Скрыто'}</span></button>
        ${rowButton('up','Переместить выше','up',i===0||!!q)}${rowButton('down','Переместить ниже','down',i===items.length-1||!!q)}
        ${rowButton('edit','Редактировать','edit')}${rowButton('delete','Удалить','trash')}
      </div></article>`;
  }).join('') || `<div class="empty">${ico(sections[section][1])}<h2>${q?'Ничего не найдено':'Здесь пока пусто'}</h2><p>${q?'Попробуйте другой запрос.':'Добавьте первую запись с помощью кнопки вверху.'}</p></div>`;
}

function field(key,obj){
  const v=obj[key];
  let label=labels[key];
  if(section==='reviews'&&key==='name') label='Имя автора';
  if(section==='classes'&&key==='price') label='Цена за участника, ₽';
  if(section==='legal'&&key==='address') label='Адрес продавца';
  if(key==='title'&&lists[section]) label='Название';
  if(['hero','aboutImage','image','url','poster'].includes(key)) return `<div class="full media" data-media="${key}" ${key==='poster'&&obj.type!=='video'?'hidden':''}></div>`;
  if(typeof v==='boolean') return `<label class="switch ${key==='visible'?'full':''}"><input type="checkbox" name="${key}" ${v?'checked':''}><i></i>${label}</label>`;
  if(key==='type') return `<label class="full">Формат<select name="type"><option value="image" ${v==='image'?'selected':''}>Фото</option><option value="video" ${v==='video'?'selected':''}>Видео</option></select></label>`;
  const long=['intro','about','description','details','text','answer','question','payment','delivery','returns','privacy','terms'].includes(key);
  const wide=long||['address','seller','certificate','aboutTitle','hours','phone'].includes(key)||(key==='title'&&section!=='products'&&section!=='site');
  const required=section!=='legal'&&!['details','date','certificate','phone','hours','address'].includes(key);
  const attrs=`name="${key}" ${required?'required':''} placeholder="${esc(placeholders[key])}" maxlength="${section==='reviews'&&key==='name'?100:limits[key]||5000}"`;
  const type={price:'number',min:'number',max:'number',phone:'tel',email:'email',certificate:'url'}[key]||'text';
  const extra=type==='number'?`min="${key==='price'?0:1}" step="1" max="${key==='price'?10000000:500}"`:key==='category'?'list="categories"':key==='inn'||key==='ogrn'?'inputmode="numeric"':'';
  const input=long?`<textarea rows="${['privacy','terms'].includes(key)?9:key==='question'?2:4}" ${attrs}>${esc(v)}</textarea>`:`<input type="${type}" ${attrs} ${extra} value="${esc(v)}">`;
  const helper=hints[key]&&(key!=='price'||section==='products') ? `<small>${hints[key]}</small>`:'';
  return `<label class="${wide?'full':''}">${label}${!required&&section!=='legal'?'<small> · по желанию</small>':''}${input}${helper}</label>`;
}
const fileTypes = {video:['video/mp4','video/webm'],image:['image/jpeg','image/webp','image/png']};
function makeMedia(box,obj,direct){
  const key=box.dataset.media;
  const isVideo=key==='url'&&obj.type==='video';
  const allowed=fileTypes[isVideo?'video':'image'];
  const v=obj[key];
  const title=key==='url'?(isVideo?'Видео':'Фотография'):labels[key];
  const output=v?(isVideo?`<video src="${esc(mediaPath(v))}" controls playsinline preload="metadata"></video>`:photo(v,title,'eager')):ico(isVideo?'play':'gallery');
  const canRemove=key==='poster'||isVideo;
  box.innerHTML=`<span class="caption">${title}</span><div class="drop"><div class="media-view ${isVideo?'movie':''}">${output}</div>
    <div><label class="secondary picker">${ico('upload')}${v?'Заменить':isVideo?'Загрузить видео':'Загрузить фото'}<input type="file" name="${key}" aria-label="${title}" accept="${allowed.join(',')}"></label>
    ${v&&canRemove?'<button type="button" class="quiet clear">Убрать</button>':''}
    <small>${isVideo?'MP4, WebM':'JPG, PNG, WebP'} · до 50 МБ</small><progress max="1" value="0" hidden></progress></div></div>
    ${hints[key]?`<small>${hints[key]}</small>`:''}`;
  const set=value=>{obj[key]=value;makeMedia(box,obj,direct);if(direct)state();};
  const clear=box.querySelector('.clear');
  if(clear) clear.onclick=()=>{if(!upload)set('');};
  async function uploadFile(file){
    if(!file||upload)return;
    const input=box.querySelector('input');
    input.value='';
    if(!allowed.includes(file.type)) return notify('Проверьте формат загружаемого файла.',true);
    if(!file.size||file.size>52428800) return notify('Нужен непустой файл размером до 50 МБ.',true);
    const progress=box.querySelector('progress');
    const form=box.closest('form');
    upload=true;state();progress.hidden=false;
    form.querySelectorAll('input[type="file"], select, button').forEach(el=>el.disabled=true);
    try{set(URL.createObjectURL(file));}
    catch(e){notify(e.message,true);}
    finally{
      progress.hidden=true;upload=false;state();
      form.querySelectorAll('input[type="file"], select, button').forEach(el=>el.disabled=false);
    }
  }
  box.querySelector('input').onchange=e=>uploadFile(e.target.files[0]);
  box.ondragover=e=>{e.preventDefault();box.classList.add('over');};
  box.ondragleave=()=>box.classList.remove('over');
  box.ondrop=e=>{e.preventDefault();box.classList.remove('over');uploadFile(e.dataTransfer.files[0]);};
}
function bindFields(form,obj,direct){
  const variants={image:{url:'',poster:''},video:{url:'',poster:''}};
  const updateMedia=()=>form.querySelectorAll('[data-media]').forEach(box=>{
    if(box.dataset.media==='poster') box.hidden=obj.type!=='video';
    makeMedia(box,obj,direct);
  });
  updateMedia();
  form.oninput=event=>{
    const f=event.target;
    if(!f.name||f.type==='file')return;
    if(f.name==='type'){
      variants[obj.type]={url:obj.url,poster:obj.poster};
      Object.assign(obj,variants[f.value],{type:f.value});
      updateMedia();
    }else{
      obj[f.name]=f.type==='checkbox'?f.checked:f.type==='number'?f.valueAsNumber:f.value;
    }
    if(direct)state();
  };
}
let beforeEdit;
function edit(i){
  if(i<0&&data[section].length>=sections[section][5])return notify('Достигнут лимит записей этого раздела.',true);
  index=i;
  edited=i<0?{id:crypto.randomUUID(),...initial[section]}:structuredClone(data[section][i]);
  beforeEdit=JSON.stringify(edited);
  $('#edit-label').textContent=sections[section][0];
  $('#edit-title').textContent=sections[section][i<0?3:4];
  $('#delete-edit').hidden=i<0;
  $('#fields').innerHTML=`<div class="grid">${lists[section].split(' ').map(key=>field(key,edited)).join('')}</div>
    ${section==='products'?`<datalist id="categories">${[...new Set(data.products.map(p=>p.category))].map(c=>`<option value="${esc(c)}"></option>`).join('')}</datalist>`:''}
    ${section==='reviews'?'<p class="help">Убедитесь, что у вас есть согласие автора на публикацию имени и текста отзыва.</p>':''}`;
  bindFields($('#editor'),edited,false);
  drawer.showModal();document.body.classList.add('no-scroll');
  $('#fields').scrollTop=0;
  reveal('#edit-title, #fields .grid > :not([hidden])',80,28,8);
}
function closeEditor(){
  drawer.querySelectorAll('.toast').forEach(el=>el.remove());
  drawer.close(); $('#fields').replaceChildren(); document.body.classList.remove('no-scroll');
}
async function cancelEdit(){
  if(upload)return notify('Подождите, пока файл загрузится.',true);
  if(beforeEdit===JSON.stringify(edited)||await ask('Закрыть без сохранения?','Изменения в этой карточке будут потеряны.','Закрыть',true))closeEditor();
}
function tidy(obj){
  for(const [key,value] of Object.entries(obj)) if(typeof value==='string')obj[key]=value.trim();
}
function apply(e){
  e.preventDefault();
  if(upload)return;
  tidy(edited);
  for(const key of lists[section].split(' ')){
    const input=$('#editor').elements.namedItem(key);
    if(input?.required && !String(edited[key]).trim()){
      input.focus();return notify('Заполните поле «'+labels[key]+'».',true);
    }
  }
  if(Object.hasOwn(edited,'image')&&!edited.image) return notify('Загрузите фотографию.',true);
  if(section==='classes'&&edited.min>edited.max)return notify('Максимальный размер группы не может быть меньше минимального.',true);
  if(section==='gallery'&&!edited.url&&!edited.poster)return notify(edited.type==='video'?'Добавьте видео или его обложку.':'Выберите фотографию.',true);
  if(edited.certificate&&!/^https:\/\//i.test(edited.certificate))return notify('Ссылка на документ должна начинаться с https://.',true);
  if(index<0){data[section].unshift(edited);search='';$('#search').value='';}
  else data[section][index]=edited;
  closeEditor();renderRows();navigation();state();
  savedRow(Math.max(0,index));
  notify('Карточка изменена в демоверсии.');
}
async function remove(i){
  const item=data[section][i];
  if(!await ask('Удалить запись?',`«${item.title||item.name||item.question}» исчезнет из этого черновика.`,'Удалить',true))return;
  data[section].splice(i,1);
  if(drawer.open)closeEditor();
  navigation();renderRows();state();notify('Запись удалена из черновика.');
}
async function rowAction(button){
  const i=Number(button.closest('[data-index]').dataset.index);
  const list=data[section];const action=button.dataset.action;
  if(action==='edit')return edit(i);
  if(action==='delete')return remove(i);
  let target=i;
  if(action==='visibility')list[i].visible=!list[i].visible;
  else {
    target=i+(action==='up'?-1:1);
    if(!list[target]||search.trim())return;
    [list[i],list[target]]=[list[target],list[i]];
  }
  renderRows();state();
  const moved=$(`[data-index="${target}"]`);
  moved?.querySelector(`[data-action="${action}"]:not(:disabled)`)?.focus({preventScroll:true});
  motion(moved,[{backgroundColor:'#dbe9df'},{backgroundColor:'transparent'}],480);
}
function preview(){
  if(upload)return;
  try{
    const snapshot={...data};
    for(const key of Object.keys(lists))snapshot[key]=data[key].filter(item=>item.visible);
    sessionStorage.setItem(previewKey,JSON.stringify(snapshot));
    const win=window.open(new URL('?preview=1',root),'_blank');
    sessionStorage.removeItem(previewKey);
    if(!win)notify('Разрешите всплывающие окна для предпросмотра.',true);
  }catch{notify('Не удалось открыть предпросмотр. Разрешите браузеру хранить данные сайта.',true);}
}
async function resetDraft(){
  if(upload||!dirty)return;
  if(await ask('Сбросить демоверсию?','Все пробные изменения исчезнут. Вы снова увидите исходное содержимое витрины.','Сбросить',true)){
    data=JSON.parse(original);search='';render();notify('Демоверсия восстановлена.');
  }
}
async function start(){
  try{
    data=await loadContent();
    data.legal ??= {};
    for(const key of Object.keys(lists))data[key] ??= [];
    original=JSON.stringify(data);
    $('#workspace').hidden=false;
    render();welcome();
    $('#loading').hidden=true;
  }catch{
    $('#workspace').hidden=true;
    $('#loading').innerHTML='<p>Не удалось открыть мастерскую.</p><button class="secondary">Попробовать снова</button>';
    $('#loading button').onclick=()=>location.reload();
  }
}
$('#logout').onclick=async()=>{
  if(upload)return;
  if(dirty&&!await ask('Вернуться на витрину?','Пробные изменения исчезнут.','На витрину',true))return;
  try{sessionStorage.removeItem(previewKey);}catch{}
  location.replace(root.href);
};
$('#sections').onclick=e=>{const el=e.target.closest('[data-section]');if(el)navigate(el.dataset.section);};
$('#page').onclick=e=>{
  const btn=e.target.closest('button');
  if(!btn)return;
  if(btn.dataset.go)navigate(btn.dataset.go);
  if(btn.dataset.new){navigate(btn.dataset.new);edit(-1);}
  if(btn.dataset.action)rowAction(btn);
};
$('#open-rail').onclick=()=>menu(true);
$('#close-rail').onclick=$('#veil').onclick=()=>menu(false);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!confirmDialog.open&&!drawer.open)menu(false);});
matchMedia('(min-width: 981px)').addEventListener('change',()=>menu(false));
$('#editor').onsubmit=apply;
$('#back-edit').onclick=$('#cancel-edit').onclick=cancelEdit;
drawer.oncancel=e=>{e.preventDefault();cancelEdit();};
$('#delete-edit').onclick=()=>remove(index);
$('#preview').onclick=preview;
$('#publish').onclick=resetDraft;
start();
