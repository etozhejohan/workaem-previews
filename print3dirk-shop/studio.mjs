import {configureReviews} from './rating-view.mjs';
import {mountShop} from './shop.mjs';
import {initHoliday} from './holiday.mjs';

import {loadPublicContent} from './source.mjs';
import {mountCalculatorWhenNeeded} from './calculator-boot.mjs';
import {mountPhoto} from './photo.mjs';
import {defaultEditorial} from './editorial.mjs';

const $=id=>document.getElementById(id);
const query=s=>document.querySelector(s);
const all=s=>[...document.querySelectorAll(s)];
const isCatalog=document.body.classList.contains('catalog-page');
const demo=new URLSearchParams(location.search).get('demo')==='1';
const local=location.hostname==='127.0.0.1'||location.hostname==='localhost';
const setText=(id,text)=>{$(id).textContent=text};
const el=(tag,text='')=>{const node=document.createElement(tag);node.textContent=text;return node};

function navigation(){
  const nav=$('navigation'),btn=$('menu-button');
  const open=value=>{
    nav.classList.toggle('is-open',value);
    btn.setAttribute('aria-expanded',String(value));
    btn.setAttribute('aria-label',value?'Закрыть меню':'Открыть меню');
  };
  btn.addEventListener('click',()=>open(!nav.classList.contains('is-open')));
  document.addEventListener('click',e=>{if(!btn.contains(e.target))open(false)});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&nav.classList.contains('is-open')){open(false);btn.focus()}});
  document.addEventListener('focusin',e=>{if(!nav.contains(e.target)&&!btn.contains(e.target))open(false)});
  matchMedia('(min-width: 62rem)').addEventListener('change',()=>open(false));
}

function studioInfo(data){
  const copy={...defaultEditorial,...data.editorial};
  for(const node of all('[data-copy]'))node.textContent=copy[node.dataset.copy]||'';
  for(const node of all('[data-brand]'))node.textContent=data.brand;
  document.title=data.brand+' — '+data.hero.title+' '+data.hero.accent;
  if(isCatalog)document.title=data.shop.title+' · '+data.brand;
  if(!isCatalog){
  setText('title-main',data.hero.title);
  setText('title-accent',data.hero.accent);
  setText('hero-text',data.hero.description);
  const c=data.contact;
  for(const node of all('[data-chat]')){
    node.hidden=!c.telegram;
    if(c.telegram)node.href=c.telegram;
    else node.removeAttribute('href');
  }
  const details=$('contact-details');
  const entries=[
    ['Telegram',c.telegram?.replace(/^https:\/\/t\.me\//,'@'),c.telegram],
    ['Телефон',c.phone,'tel:'+(c.phone||'').replace(/[^+\d]/g,'')],
    ['Канал студии',c.channel?.replace(/^https:\/\/t\.me\//,'@'),c.channel],
    ['Почта',data.legal?.email,'mailto:'+data.legal?.email],
    [c.address?'Адрес':'Самовывоз',c.address||'Иркутск',c.address?'https://yandex.ru/maps/?text='+encodeURIComponent(c.address):''],
    ['Время работы',c.hours,''],
    ['Отзывы',c.reviewsUrl?'Отзывы о студии':'',c.reviewsUrl]
  ];
  for (const [k,v,href] of entries){
    if(!v)continue;
    const pair=el('div'),item=el(href?'a':'span',v);
    if(href){item.href=href;if(href.startsWith('https:')){item.target='_blank';item.rel='noopener noreferrer'}}
    pair.append(el('small',k),item);details.append(pair);
  }
  for(const s of data.services){
    const row=el('details'),head=el('summary',s.title);
    head.append(el('i'));row.append(head,el('p',s.description));$('services-body').append(row);
  }
  $('services').hidden=!data.services.length;
  }
  if(demo){
    const aside=el('aside'),link=el('a','Вернуться в редактор');
    link.href='./admin.html?demo=1';aside.className='demo-strip';
    aside.append(el('span','Предпросмотр правок на этом устройстве'),link);
    document.body.prepend(aside);
  }
  if(local&&!demo){
    $('editor-link').href='./admin.html';
    setText('editor-link','Вход в редактор');
    setText('demo-label','Демомагазин. Заказы пробные, оплата отключена.');
  }
}

function prepareCalculator(){
 const model=$('calculator-body'),photo=$('photo-body');
 const a=$('mode-model'),b=$('mode-photo');
 let mounted=false,content,chosen=null;
 const switchMode=byPhoto=>{
   chosen=byPhoto;
   a.setAttribute('aria-pressed',String(!byPhoto));b.setAttribute('aria-pressed',String(byPhoto));
   model.hidden=byPhoto;photo.hidden=!byPhoto;
   if(content&&byPhoto&&!mounted){mountPhoto(photo,content);mounted=true}
 };
 a.onclick=()=>switchMode(false);b.onclick=()=>switchMode(true);

 const routed=()=>{
   if(location.hash==='#photo-body')switchMode(true);
   else if(location.hash==='#calculator-body')switchMode(false);
 };
 routed();window.addEventListener('hashchange',routed);
 return data=>{
   content=data;
   mountCalculatorWhenNeeded(model,content);
   if(chosen!==null)switchMode(chosen);
   window.addEventListener('azbuka:work-photo',e=>{
     if(!content.works.some(x=>x.image&&x.image===e.detail?.image&&x.title===e.detail?.title))return;
     switchMode(true);
     photo.dispatchEvent(new CustomEvent('azbuka:estimate-work',{detail:e.detail}));
     if(location.hash!=='#calculator')history.replaceState(null,'','#calculator');
     b.focus({preventScroll:true});
     requestAnimationFrame(()=>query('.calc-tabs').scrollIntoView({block:'start'}));
   });
 };
}

function motion(){
 if(matchMedia('(prefers-reduced-motion: reduce)').matches||!('IntersectionObserver' in window))return;
 const watch=new IntersectionObserver(entries=>{
   for(const e of entries)if(e.isIntersecting){
     e.target.classList.add('in-view');watch.unobserve(e.target);
   }
 },{rootMargin:'0px 0px 80px 0px'});
 for(const item of all('.section-head,.two-col>div:first-child,.sc-card,.foot-top')){
    if(item.getBoundingClientRect().top>innerHeight){item.classList.add('enter');watch.observe(item)}
 }
}
function notice(text){$('startup-error').hidden=false;setText('startup-error',text)}
async function start(){
 navigation();
 initHoliday(query('[data-holiday-toggle]'));
 const calculator=isCatalog?null:prepareCalculator();
 for(const a of all('.shop-nav,[data-home]'))if(demo)a.search='?demo=1';

 window.addEventListener('vaske:content-fallback',e=>notice(e.detail.message));
 const data=demo?await (await import('./demo-admin.mjs')).loadDemoContent():await loadPublicContent();
 studioInfo(data);
 configureReviews(data);
 if(!isCatalog){
   import('./stage.mjs').then(({mountStage})=>mountStage(data.stage)).catch(()=>notice('Не удалось загрузить 3D-витрину.'));
   import('./directions.mjs').then(({mountDirections})=>mountDirections($('directions'),data)).catch(()=>{$('directions').hidden=true});
 }
 mountShop(data);
 const shopVisible=data.shop.enabled&&data.layout.find(x=>x.id==='catalog')?.visible!==false;
 for(const link of all('.shop-nav'))link.hidden=!shopVisible;
 if(!isCatalog){
 for(const id of ['media','reviews','faq'])$(id).hidden=!data[id]?.length;
 const {mountShowcase,openWorkPhoto}=await import('./showcase.mjs');
 mountShowcase(data);
 for(const {id,visible} of data.layout){
   const section=$(id);
   if(!section)continue;
   if(!visible)section.hidden=true;
   $('main').insertBefore(section,$('contacts'));
 }
 const favoriteWork=data.works.find(w=>w.image?.endsWith('/house-439_2.jpg'));
 if(favoriteWork&&!$('works').hidden){
   const b=el('button');b.type='button';b.className='feature-album'
   b.innerHTML='<span class="album-prints" aria-hidden="true"><img src="./assets/house-435_1.jpg" width="32" height="42" alt=""><img src="./assets/house-439_2.jpg" width="32" height="42" alt=""></span><span class="album-info"><b></b><small>От печати до росписи · 5 фото</small></span><svg class="ic"><use href="#i-arr"/></svg>'
   b.querySelector('b').textContent=favoriteWork.title
   b.onclick=()=>openWorkPhoto(favoriteWork.image,b)
   query('.hero-grid').append(b)
 }
 for(const element of all('.sc-estimate'))element.hidden=$('calculator').hidden;
 if($('calculator').hidden)document.body.classList.add('no-calculator');
 for(const link of all('.navigation a,.hero-actions a'))if(link.hash)link.hidden=!!query(link.hash)?.hidden;
 calculator(data);
 }else{
   for(const a of all('[data-home]'))if(a.hash&&data.layout.some(b=>('#'+b.id)===a.hash&&!b.visible))a.hidden=true
   if(!shopVisible){$('catalog').hidden=true;notice('Каталог временно закрыт. Вернитесь на главную страницу.')}
 }
 for(const b of all('[data-legal]'))b.onclick=async()=>{
   try{const legal=await import('./legal.mjs');if(!query('#legal-root dialog[open]'))legal.mountLegal($('legal-root'),data,b.dataset.legal)}
   catch{notice('Документ не загрузился. Обновите страницу или напишите мастеру.')}
 };
 motion();
 if(/^(#catalog|#calculator|#calculator-body|#photo-body|#contacts|#services|#works|#media|#faq)$/.test(location.hash)){
   const target=location.hash;
   requestAnimationFrame(()=>{if(location.hash===target)query(target)?.scrollIntoView({block:'start',behavior:'instant'})});
 }
}
start().catch(e=>{console.error(e);notice('Не удалось загрузить часть страницы. Обновите её или напишите мастеру в Telegram.')});
