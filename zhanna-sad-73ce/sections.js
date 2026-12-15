const $=id=>document.getElementById(id)
const popup=$('popup')
const inner=$('modal-body')
const docs=['privacy','terms','details']
const motion=matchMedia('(prefers-reduced-motion: reduce)')
const path={
  external:'M5 19 19 5M5 5h14v14',
  plus:'M5 12h14M12 5v14',
  minus:'M5 12h14',
  telegram:'m2 11 19-8-4 18-7-6-3 3-1-5-4-2Zm4 2 10-6-6 8',
  photo:'M3 5h18v14H3z M3 16l6-6 5 5 2-2 5 5M16 9h.1',
  play:'M7 4 20 12 7 20Z',
  prev:'M20 12H4m7-7-7 7 7 7',
  next:'M4 12h16m-7-7 7 7-7 7'
}
export function icon(name){return '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="'+path[name]+'"/></svg>'}
const entities={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}
export function esc(s){return String(s??'').replace(/[&<>"']/g,char=>entities[char])}
export function mediaURL(s){
  if(typeof s!=='string') return ''
  return /^(img|uploads)\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.(?:webp|png|jpe?g|avif|mp4|webm)$/.test(s)||s.startsWith('blob:'+location.origin+'/')?s:''
}
export function tgURL(user,message=''){
  return 'https://t.me/'+encodeURIComponent(user)+(message?'?text='+encodeURIComponent(message):'')
}
const external=' target="_blank" rel="noopener noreferrer"'
function telegram(user,text,label='Обсудить в Telegram'){
  return '<a class="cta" href="'+esc(tgURL(user,text))+'"'+external+'>'+label+icon('telegram')+'</a>'
}
const para=(s,cl='')=>s?'<p class="'+cl+'">'+esc(s)+'</p>':''
const head=s=>'<h2 id="modal-heading">'+esc(s)+'</h2>'
const empty=(id,list)=>{
  $(id).hidden=!list.length
  document.querySelectorAll('nav a[href="#'+id+'"]').forEach(el=>{el.hidden=!list.length})
  return !list.length
}
let docOpen=false
let opener=null
let legalData
let carouselIndex=0
export function openModal(html,kind='') {
  docOpen=kind==='document'
  popup.dataset.kind=kind
  inner.innerHTML=html
  if(!popup.open) {
    opener=document.activeElement
    popup.showModal()
  }
  popup.scrollTop=0
  $('close').focus({preventScroll:true})
}
export function closeModal(){popup.close()}
$('close').onclick=closeModal
popup.addEventListener('click',e=>{
  if(e.target!==popup)return
  const r=popup.getBoundingClientRect()
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeModal()
})
popup.addEventListener('close',()=>{
  if(popup.open)return
  inner.replaceChildren()
  if(docOpen && docs.includes(location.hash.slice(1)))history.replaceState(null,'',location.pathname+location.search)
  docOpen=false
  if(opener?.isConnected) opener.focus({preventScroll:true})
})
function accordion(list,target,format){
  const root=$(target)
  root.innerHTML=list.map((item,index)=>{
    const [main,more]=format(item,index)
    return '<details><summary>'+main+'<span class="expand">'+icon('plus')+'</span></summary><div class="more">'+more+'</div></details>'
  }).join('')
  root.querySelectorAll('details').forEach(row=>{
    row.addEventListener('toggle',()=>{
      if(row.open&&!motion.matches && row.lastElementChild.animate)
        row.lastElementChild.animate([{transform:'translateY(-8px)',opacity:.23},{transform:'none',opacity:1}],{duration:270,easing:'ease-out'})
    })
  })
}
function programRows(data){
  if(empty('programs',data.programs))return
  accordion(data.programs,'offer-list',p=>[
    '<span class="offer-title">'+esc(p.name)+'</span><span class="length">'+esc(p.duration)+'</span><span class="price">'+esc(p.price)+'</span>',
    para(p.description,'intro-detail')+para(p.details)+telegram(data.site.telegram,'Здравствуйте, Жанна! Интересует программа «'+p.name+'». Подскажите, как записаться?','Уточнить условия')
  ])
}
function eventDialog(event,s,date){
  const value=event.price.replace(/[\s\u00a0\u202f]/g,'').match(/^(\d{1,7}(?:[.,]\d{1,2})?)(?:₽|руб\.?)?$/i)
  const price=value?Number(value[1].replace(',','.')):null
  const priceFormat=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2})
  const renderPrice=n=>priceFormat.format(price*n)+' ₽'
  openModal(head(event.name)+para(date+', '+event.when.slice(11)+' по Кемерову','visit-date')+
    para(event.description)+para([s.city,s.address].filter(Boolean).join(', '),'location')+
    '<div class="seat-line"><span>Участники</span><div class="counter"><button id="fewer" class="round" type="button" aria-label="Убрать участника">'+icon('minus')+'</button><output id="quantity">1</output><button id="more" class="round" type="button" aria-label="Добавить участника">'+icon('plus')+'</button></div></div>'+
    '<div class="bill"><span>'+(price===null?'Стоимость':'Итого')+'</span><output id="total" aria-live="polite"></output></div>'+
    telegram(s.telegram,'','Узнать о местах')+
    '<p class="note">Откроется черновик сообщения. Запись и количество свободных мест подтвердит Жанна.</p>'+
    (event.url.startsWith('https://')?'<a class="text-link" href="'+esc(event.url)+'"'+external+'>Объявление клуба'+icon('external')+'</a>':''),'event')
  let number=1
  const update=()=>{
    $('quantity').textContent=number
    $('total').textContent=price===null?event.price||'Уточнить':renderPrice(number)
    $('fewer').disabled=number===1
    $('more').disabled=number===20
    const text='Здравствуйте, Жанна! Интересует встреча «'+event.name+'» '+date+'. Количество участников — '+number+'. Подскажите, пожалуйста, есть ли места?'
    inner.querySelector('.cta').href=tgURL(s.telegram,text)
  }
  update()
  $('more').onclick=()=>{if(number<20){number++;update()}}
  $('fewer').onclick=()=>{if(number>1){number--;update()}}
}
function calendar(root,events,select){
  const months=Array.from(new Set(events.map(e=>e.when.slice(0,7))))
  root.hidden=!months.length
  if(!months.length)return
  let step=0
  const makeDay=(month,n)=>new Date(Date.UTC(...[Number(month.slice(0,4)),Number(month.slice(5,7))-1,n]))
  root.innerHTML='<div class="month-nav"><button class="round" type="button" aria-label="Предыдущий месяц с событиями">'+icon('prev')+'</button><h3 aria-live="polite"></h3><button class="round" type="button" aria-label="Следующий месяц с событиями">'+icon('next')+'</button></div><div class="weekdays" aria-hidden="true">'+['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(d=>'<span>'+d+'</span>').join('')+'</div><div class="month-days"></div>'
  const [back,next]=root.querySelectorAll('button')
  const days=root.querySelector('.month-days')
  const update=offset=>{
    step+=offset
    const m=months[step], first=makeDay(m,1)
    const month=first.toLocaleDateString('ru-RU',{month:'long',timeZone:'UTC'})
    root.querySelector('h3').textContent=month[0].toUpperCase()+month.slice(1)+' '+first.getUTCFullYear()
    back.disabled=step===0
    next.disabled=step===months.length-1
    const last=makeDay(m,32)
    const count=32-last.getUTCDate()
    days.replaceChildren()
    for(let n=1;n<=count;n++){
      const date=m+'-'+String(n).padStart(2,'0')
      const matching=events.filter(e=>e.when.slice(0,10)===date)
      const cell=document.createElement(matching.length?'button':'span')
      if(n===1)cell.style.gridColumnStart=(first.getUTCDay()+6)%7+1
      cell.textContent=n
      if(matching.length) {
        cell.type='button'
        cell.setAttribute('aria-label',makeDay(m,n).toLocaleDateString('ru-RU',{month:'long',day:'numeric',timeZone:'UTC'})+', '+matching.map(e=>e.name).join(', '))
        cell.onclick=()=>select(matching)
      }
      days.append(cell)
    }
    if(offset&&!motion.matches&&days.animate) days.animate([{opacity:0,transform:'translateX('+offset*16+'px)'},{opacity:1,transform:'none'}],{duration:280,easing:'ease-out'})
  }
  back.onclick=()=>update(-1)
  next.onclick=()=>update(1)
  update(0)
}
function dates(data){
  if(empty('events',data.events))return
  const root=$('event-list')
  const rows=data.events.filter(e=>Date.parse(e.when+':00+07:00')>Date.now()).sort((a,b)=>a.when.localeCompare(b.when))
  root.replaceChildren()
  if(!rows.length){
    root.innerHTML='<div class="gap-state"><p>Уточните дату следующей встречи у Жанны.</p>'+telegram(data.site.telegram,'Здравствуйте, Жанна! Когда запланирована ближайшая встреча в клубе?','Узнать расписание')+'</div>'
  }
  const actions=new Map()
  rows.forEach(e=>{
    const stamp=new Date(e.when+':00+07:00')
    const fmt=options=>stamp.toLocaleDateString('ru-RU',{timeZone:'Asia/Novokuznetsk',...options})
    const date=fmt({day:'numeric',month:'long',year:'numeric'}).replace(/\s*г\.$/,''),time=e.when.slice(11)
    const row=document.createElement('article')
    row.className='meeting'
    row.innerHTML='<time datetime="'+esc(e.when)+'+07:00">'+esc(date)+'<small>'+esc(fmt({weekday:'long'}))+', '+esc(time)+'</small></time><div><h3>'+esc(e.name)+'</h3>'+para(e.description)+'</div><span class="cost">'+esc(e.price)+'</span><button class="outline" type="button" aria-haspopup="dialog">Выбрать места'+icon('external')+'</button>'
    const show=()=>eventDialog(e,data.site,date)
    row.querySelector('button').onclick=show
    actions.set(e,show)
    root.append(row)
  })
  calendar($('calendar'),rows,items=>{
    if(items.length===1)return actions.get(items[0])()
    openModal(head('Выберите встречу')+items.map(e=>'<button class="day-event" type="button">'+esc(e.when.slice(11))+' '+esc(e.name)+'</button>').join(''),'day')
    inner.querySelectorAll('button').forEach((btn,i)=>btn.onclick=actions.get(items[i]))
  })
}
function gallery(data){
  if(empty('gallery',data.media))return
  const root=$('media-list')
  root.replaceChildren()
  data.media.forEach(m=>{
    const src=mediaURL(m.url), poster=mediaURL(m.poster)
    const movie=m.type==='video', placeholder=!src
    const btn=document.createElement(placeholder?'article':'button')
    const cover=movie?poster:src||poster
    btn.className='shot'+(placeholder?' placeholder':'')
    const bg=cover?'<img loading="lazy" decoding="async" src="'+esc(cover)+'" alt="">':src&&movie?'<video src="'+esc(src)+'#t=0.1" playsinline muted preload="metadata"></video>':''
    btn.innerHTML='<span class="crop">'+bg+'<span class="media-caption">'+icon(movie?'play':'photo')+
      (placeholder?(movie?'Скоро видео':'Скоро альбом'):(movie?'Смотреть видео':'Смотреть фото'))+'</span></span><span class="media-name">'+esc(m.title)+'</span>'
    if(!placeholder) {
      btn.type='button'
      btn.setAttribute('aria-haspopup','dialog')
      btn.onclick=()=>openModal(head(m.title)+(movie?'<video controls playsinline preload="metadata"'+(poster?' poster="'+esc(poster)+'"':'')+' src="'+esc(src)+'"></video>':'<img alt="'+esc(m.title)+'" src="'+esc(src)+'">')+para(m.description),'media')
    }
    root.append(btn)
  })
}
function reviews(data){
  const items=data.reviews
  if(empty('reviews',items))return
  const root=$('review-list')
  const display=offset=>{
    carouselIndex=(carouselIndex+offset+items.length)%items.length
    const r=items[carouselIndex]
    const date=r.date?' — '+new Date(r.date+'T12:00:00Z').toLocaleDateString('ru-RU',{year:'numeric',month:'long',day:'numeric',timeZone:'UTC'}):''
    $('review').innerHTML=para(r.text)+'<cite>'+esc(r.name+date)+'</cite>'
    if(!motion.matches&&$('review').animate)$('review').animate([{opacity:0},{opacity:1}],{duration:340})
  }
  root.innerHTML='<blockquote id="review" aria-live="polite"></blockquote>'
  if(items.length>1){
    root.insertAdjacentHTML('beforeend','<div class="review-buttons"><button class="round" type="button" id="older" aria-label="Предыдущий отзыв">'+icon('prev')+'</button><button class="round" type="button" id="newer" aria-label="Следующий отзыв">'+icon('next')+'</button></div>')
    $('older').onclick=()=>display(-1)
    $('newer').onclick=()=>display(1)
  }
  display(0)
}
const titles={owner:'Владелец сайта',address:'Адрес',email:'Электронная почта',operator:'Оператор персональных данных',provider:'Исполнитель',inn:'ИНН',ogrn:'ОГРН или ОГРНИП',authority:'Регистрирующий орган',hours:'Режим работы'}
const parts=text=>text.trim().split(/\n\s*\n/).map(piece=>{
  const [title,...copy]=piece.split('\n')
  return copy.length && title.length<95?'<h3>'+esc(title)+'</h3>'+para(copy.join('\n')):para(piece)
}).join('')
function handleLegal(){
  if(!legalData)return
  const key=location.hash.slice(1)
  if(!docs.includes(key)){if(docOpen) closeModal(); return}
  const keys=Object.keys(titles).filter(k=>legalData[k])
  const meta=keys.length?'<dl>'+keys.map(k=>'<dt>'+titles[k]+'</dt><dd>'+esc(legalData[k])+'</dd>').join('')+'</dl>':''
  const title={terms:'Условия использования',privacy:'Политика конфиденциальности',details:'Реквизиты'}[key]
  const waiting='<p>Демонстрационная версия. Данные исполнителя и оператора сайта уточняются. Оплатить услуги или забронировать место на сайте нельзя.</p>'
  openModal(head(title)+meta+(key==='details'?(!legalData.inn||!legalData.provider?waiting:'')+parts(legalData.extra):parts(legalData[key])),'document')
}
window.addEventListener('hashchange',handleLegal)
export function mountSections(data) {
  legalData=data.legal
  programRows(data)
  dates(data)
  gallery(data)
  reviews(data)
  if(!empty('faq',data.faq))accordion(data.faq,'questions',f=>['<span>'+esc(f.question)+'</span>',para(f.answer)])
  handleLegal()
}

