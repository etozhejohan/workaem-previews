import {layerControl} from './layers.mjs?v=e05405f09b';
import {initHoliday} from './holiday.mjs';
import {mountShowcase} from './showcase.mjs?v=e05405f09b';
import {loadPublicContent} from './source.mjs';
import {mountCalculatorWhenNeeded} from './calculator-boot.mjs?v=e05405f09b';
import {mountPhoto} from './photo.mjs?v=e05405f09b';
import {defaultEditorial} from './editorial.mjs';

const $=id=>document.getElementById(id);
const query=s=>document.querySelector(s);
const all=s=>[...document.querySelectorAll(s)];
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
  if(demo){
    const aside=el('aside'),link=el('a','Вернуться в редактор');
    link.href='./admin.html?demo=1';aside.className='demo-strip';
    aside.append(el('span','Предпросмотр правок на этом устройстве'),link);
    document.body.prepend(aside);
  }
  if(local&&!demo){
    $('editor-link').href='./admin.html';
    setText('editor-link','Вход в редактор');
    setText('demo-label','Предварительный расчёт. Итоговую стоимость согласуем до начала печати.');
  }
}

function viewer(){
 const holder=$('gear'),figure=query('.specimen'),reset=query('.reset');
 const buttons=all('[data-view-mode]'), colors=all('[data-color]');
 const hint=query('.rotation-hint'),photo=$('hero-photo');
 const controls=query('.segments');
 let engine,view='solid',color=colors[0].dataset.color;
 const photoButton=query('[data-view-mode=photo]'),layers=query('[data-view-mode=layers]');
 const printing=layerControl(query('.stage'),()=>engine);
 function choose(next){
    const isPhoto=next==='photo';
    view=next;figure.dataset.view=view;
    for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.viewMode===next));
    $('colors').hidden=next!=='solid'||!engine;hint.hidden=isPhoto||!engine;
    query('.gear-holder').hidden=isPhoto;photo.hidden=!isPhoto;
    $('photo-caption').hidden=!isPhoto;
    reset.hidden=true;
    if(!isPhoto)engine?.setWireframe(next==='wire');
    printing(next==='layers'&&!!engine);
 }
 buttons.forEach(b=>b.onclick=()=>choose(b.dataset.viewMode));
 colors.forEach(b=>b.onclick=()=>{
    color=b.dataset.color;engine?.setColor(color);
    for(const c of colors)c.setAttribute('aria-pressed',String(c===b));
 });
 reset.onclick=()=>{engine?.reset();reset.hidden=true};
 holder.addEventListener('pointerdown',()=>{reset.hidden=false;hint.classList.add('touched')});
 holder.addEventListener('keydown',e=>{if(e.key==='Home')reset.click()});
 choose('solid');
 buttons[1].disabled=layers.disabled=photoButton.disabled=true;
 function fallback(){
    engine=null;
    buttons[1].hidden=layers.hidden=true;
    holder.hidden=true;
    $('fallback').hidden=false;
    setText('viewer-status','В этом браузере доступно статичное изображение модели.');
    buttons[0].lastChild.textContent='Образец';
    choose(view==='photo'?view:'solid');
    controls.hidden=photoButton.hidden;
 }
 holder.addEventListener('gear-unavailable',fallback,{once:true});
 import('./gear.mjs?v=e05405f09b').then(mod=>mod.mountGear(holder)).then(api=>{
    engine=api;engine.setColor(color);holder.removeAttribute('tabindex');
    buttons[1].disabled=layers.disabled=false;
    layers.hidden=!engine.setLayer;
    $('fallback').hidden=true;choose(view);
 }).catch(fallback);
 window.addEventListener('pagehide',e=>{if(!e.persisted)engine?.destroy()});
 return (hero,works)=>{
    photoButton.disabled=false;
    photoButton.hidden=!hero.image;
    if(!hero.image){controls.hidden=buttons[1].hidden;return}
    const album=$('hero-album');
    const pictures=[{image:hero.image,title:hero.caption||'Образец из мастерской'}];
    for(const entry of works)if(entry.image&&!pictures.some(p=>p.image===entry.image))pictures.push(entry);
    let pos=0;
    function frame(n){
      pos=(n+pictures.length)%pictures.length;
      const current=pictures[pos];
      if(!current){photoButton.hidden=true;album.hidden=true;if(view==='photo')choose('solid');return}
      photo.src=current.image;
      photo.alt=current.title;
      setText('photo-caption',current.title);
      album.querySelector('small').textContent='Работы студии  ·  '+(pos+1)+' / '+pictures.length;
      album.hidden=pictures.length<2;
      if(view==='photo'&&photo.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
        photo.animate([{opacity:.55,transform:'scale(.98)'},{opacity:1,transform:'none'}],{duration:280,easing:'ease-out'});
    }
    const [back,next]=album.querySelectorAll('button');
    back.onclick=()=>frame(pos-1);next.onclick=()=>frame(pos+1);
    album.onkeydown=e=>{
     if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();frame(pos+(e.key==='ArrowRight'?1:-1))}
    };
    photo.addEventListener('error',()=>{pictures.splice(pos,1);frame(pos)});
    frame(0);
 };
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
 $('gear-price').addEventListener('click',e=>{
   if(e.ctrlKey||e.shiftKey||e.metaKey||e.altKey)return;
   switchMode(false);
   if(model.dataset.ready==='true')window.dispatchEvent(new CustomEvent('azbuka:gear-example'));
 });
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
 const calculator=prepareCalculator();
 const photo=viewer();
 window.addEventListener('vaske:content-fallback',e=>notice(e.detail.message));
 const data=demo?await (await import('./demo-admin.mjs')).loadDemoContent():await loadPublicContent();
 studioInfo(data);
 photo(data.hero,data.works);
 for(const id of ['media','reviews','faq'])$(id).hidden=!data[id]?.length;
 mountShowcase(data);
 for(const link of all('.navigation a,.hero-actions a'))link.hidden=!!query(link.hash)?.hidden;
 calculator(data);
 for(const b of all('[data-legal]'))b.onclick=async()=>{
   try{const legal=await import('./legal.mjs');if(!query('#legal-root dialog[open]'))legal.mountLegal($('legal-root'),data,b.dataset.legal)}
   catch{notice('Документ не загрузился. Обновите страницу или напишите мастеру.')}
 };
 motion();
 if(/^(#calculator|#calculator-body|#photo-body|#contacts|#services|#works|#media|#faq)$/.test(location.hash)){
   const target=location.hash;
   requestAnimationFrame(()=>{if(location.hash===target)query(target)?.scrollIntoView({block:'start',behavior:'instant'})});
 }
}
start().catch(e=>{console.error(e);notice('Не удалось загрузить часть страницы. Обновите её или напишите мастеру в Telegram.')});
