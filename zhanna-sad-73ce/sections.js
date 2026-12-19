const $=id=>document.getElementById(id)
const popup=$('popup')
const inner=$('modal-body')
const docs=['privacy','terms','details']
const motion=matchMedia('(prefers-reduced-motion: reduce)')
const path={
  external:'M5 19 19 5M5 5h14v14',
  calendar:'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2M7 3v4M17 3v4M3 10h18M9 15h6M12 12v6',
  pin:'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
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
import {clubDate, nextMidnight, startTime, seatPrice, formatCost, calendarFile} from './agenda.js?v=14b3ebe2ad40'
const formatDay = options=>new Intl.DateTimeFormat('ru-RU',{timeZone:'UTC',...options})
const weekday = formatDay({weekday:'long'})
const shortDate = formatDay({day:'numeric',month:'long'})
const monthName = formatDay({month:'long'})
const hour = when=>when.slice(11)
const localDay = when=>new Date(when.slice(0,10)+'T00:00Z')
const eventDate = when=>shortDate.format(localDay(when))+' '+when.slice(0,4)
function dateFile(event,place) {
  const contents=calendarFile(event,place)
  if(!contents)return
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([contents],{type:'text/calendar;charset=utf-8'}))
  a.download='yadro-'+event.when.replace(':','-')+'.ics'
  a.hidden=true
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
function eventDialog(event,s){
  const date=eventDate(event.when),time=hour(event.when)
  const place=[s.city,s.address].filter(Boolean).join(', ')
  const locationLink=place&&/^https:\/\//i.test(s.map)?'<a class="place" href="'+esc(s.map)+'"'+external+'>'+icon('pin')+'<span>'+esc(place)+'</span>'+icon('external')+'</a>':para(place,'location')
  const cents=seatPrice(event.price)
  const cost=formatCost(cents,event.price)
  const multiplier=cents>0?'<small id="breakdown"></small>':''
  const lead=cents===null?'Стоимость':'Итого'
  const save='<button type="button" class="save-date" title="Скачать файл .ics">'+icon('calendar')+'Добавить в календарь</button>'
  const ad=/^https:\/\//i.test(event.url)?'<a href="'+esc(event.url)+'"'+external+'>Анонс клуба'+icon('external')+'</a>':''
  openModal(head(event.name)+para(date+', '+time+' по Кемерову','visit-date')+
    para(event.description)+locationLink+
    '<div class="seat-line"><span>Участники</span><div class="counter"><button id="fewer" class="round" type="button" aria-label="Убрать участника">'+icon('minus')+'</button><output id="quantity" aria-label="Число участников">1</output><button id="more" class="round" type="button" aria-label="Добавить участника">'+icon('plus')+'</button></div></div>'+
    '<div class="bill"><span>'+lead+multiplier+'</span><output id="total" aria-label="'+lead+'" aria-live="polite"></output></div>'+
    telegram(s.telegram,'','Узнать о местах')+
    '<p class="note">В Telegram откроется черновик сообщения. Запись подтвердит Жанна.</p>'+
    '<div class="event-links">'+save+ad+'</div>','event')
  let number=1
  const update=()=>{
    $('quantity').textContent=number
    $('total').textContent=formatCost(cents,event.price,number)
    if(multiplier)$('breakdown').textContent=cost+' × '+number
    $('fewer').disabled=number===1
    $('more').disabled=number===20
    const ask=cents===null?'есть ли места и сколько стоит участие?':'есть ли места?'
    const text='Здравствуйте, Жанна! Интересует встреча «'+event.name+'» '+date+' в '+time+'. Количество участников — '+number+'. Подскажите, пожалуйста, '+ask
    inner.querySelector('.cta').href=tgURL(s.telegram,text)
  }
  update()
  $('more').onclick=()=>{if(number<20){number++;update()}}
  $('fewer').onclick=()=>{if(number>1){number--;update()}}
  inner.querySelector('.save-date').onclick=()=>dateFile(event,place)
}
function calendar(root,events,select,display,selected){
  const byDate=new Map(),months=[]
  for(const e of events){
    const month=e.when.slice(0,7),date=e.when.slice(0,10)
    if(month!==months.at(-1))months.push(month)
    if(!byDate.has(date))byDate.set(date,[])
    byDate.get(date).push(e)
  }
  let step=Math.max(0,months.indexOf(selected))
  root.innerHTML='<div class="month-nav"><button class="round" type="button" aria-label="Предыдущий месяц с событиями">'+icon('prev')+'</button><h3 aria-live="polite" tabindex="-1"></h3><button class="round" type="button" aria-label="Следующий месяц с событиями">'+icon('next')+'</button></div><div class="weekdays" aria-hidden="true">'+['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(d=>'<span>'+d+'</span>').join('')+'</div><div class="month-days"></div>'
  const [back,next]=root.querySelectorAll('button'),title=root.querySelector('h3')
  const days=root.querySelector('.month-days')
  const update=offset=>{
    if(!months[step+offset])return
    step+=offset
    const m=months[step],first=localDay(m+'-01')
    const month=monthName.format(first)
    title.textContent=month[0].toUpperCase()+month.slice(1)+' '+first.getUTCFullYear()
    const restore=offset && (document.activeElement===next||document.activeElement===back)
    back.disabled=step===0
    next.disabled=step===months.length-1
    if(restore && (offset>0?next:back).disabled)(offset>0?back:next).focus({preventScroll:true})
    const today=clubDate(Date.now())
    const count=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0)).getUTCDate()
    const grid=document.createDocumentFragment()
    for(let n=1;n<=count;n++){
      const date=m+'-'+String(n).padStart(2,'0')
      const matching=byDate.get(date)
      const cell=document.createElement(matching?'button':'span')
      if(n===1)cell.style.gridColumnStart=(first.getUTCDay()+6)%7+1
      cell.textContent=n
      if(date===today)cell.setAttribute('aria-current','date')
      if(matching) {
        cell.type='button'
        cell.setAttribute('aria-haspopup','dialog')
        cell.setAttribute('aria-label',shortDate.format(localDay(date))+', '+matching.map(e=>hour(e.when)+' '+e.name).join(', '))
        cell.onclick=()=>select(matching)
      }
      grid.append(cell)
    }
    days.replaceChildren(grid)
    const adjacent=step+1<months.length?1:-1
    display(m,months[step+adjacent],offset,()=>{
      update(adjacent)
      title.focus({preventScroll:true})
      root.scrollIntoView({block:'start',behavior:motion.matches?'instant':'smooth'})
    })
    if(offset&&!motion.matches&&days.animate)days.animate([{opacity:0,transform:'translateX('+offset*16+'px)'},{opacity:1,transform:'none'}],{duration:280,easing:'ease-out'})
  }
  back.onclick=()=>update(-1)
  next.onclick=()=>update(1)
  update(0)
}
let clearAgenda
function dates(data){
  clearAgenda?.()
  const root=$('event-list'),grid=$('calendar')
  if(popup.open && ['day','event'].includes(popup.dataset.kind))closeModal()
  root.replaceChildren()
  grid.replaceChildren()
  if(empty('events',data.events))return
  const events=data.events.map(e=>({...e,start:startTime(e.when)})).filter(e=>Number.isFinite(e.start)).sort((a,b)=>a.start-b.start)
  let timer,selected,current
  const ask=()=>telegram(data.site.telegram,'Здравствуйте, Жанна! Когда запланирована ближайшая встреча в клубе?','Узнать расписание')
  const expired=()=>openModal(head('Встреча уже началась')+para('Уточните у Жанны, когда состоится следующая встреча.')+ask(),'event')
  function show(event){
    current=event
    if(event.start<=Date.now())return expired()
    eventDialog(event,data.site)
  }
  function select(items,allowSingle=true){
    if(items.length===1 && allowSingle)return show(items[0])
    current=items[0]
    openModal(head('Выберите встречу')+para(eventDate(current.when)+' · время Кемерова','visit-date')+items.map(e=>'<button class="day-event" type="button"><b>'+esc(hour(e.when))+'</b><span>'+esc(e.name)+'</span>'+icon('next')+'</button>').join(''),'day')
    inner.querySelectorAll('button').forEach((btn,i)=>btn.onclick=()=>show(items[i]))
  }
  function draw(){
    const now=Date.now()
    const rows=events.filter(e=>e.start>now)
    root.replaceChildren()
    grid.hidden=!rows.length
    if(!rows.length){
      grid.replaceChildren()
      root.innerHTML='<div class="gap-state"><p>Уточните дату следующей встречи у Жанны.</p>'+ask()+'</div>'
      return
    }
    const cards=rows.map(e=>{
      const stamp=localDay(e.when),cost=formatCost(seatPrice(e.price),e.price)
      const row=document.createElement('article')
      row.className='meeting'
      row.innerHTML='<time datetime="'+esc(e.when)+'+07:00">'+esc(eventDate(e.when))+'<small>'+esc(weekday.format(stamp))+', '+esc(hour(e.when))+'</small></time><div><h3>'+esc(e.name)+'</h3>'+para(e.description)+'</div><span class="cost">'+esc(cost)+'</span><button class="outline" type="button" aria-haspopup="dialog">Выбрать места'+icon('external')+'</button>'
      row.querySelector('button').onclick=()=>show(e)
      root.append(row)
      return row
    })
    const adjacent=document.createElement('button')
    adjacent.className='other-month'
    adjacent.type='button'
    root.append(adjacent)
    function display(month,other,direction,go){
      selected=month
      cards.forEach((card,i)=>{card.hidden=!rows[i].when.startsWith(month)})
      adjacent.hidden=!other
      if(other){
        const event=rows.find(e=>e.when.startsWith(other))
        const forward=month<other
        const label=(forward?'Следующая встреча':'Вернуться')+' · '+shortDate.format(localDay(event.when))
        adjacent.innerHTML='<span><small>'+esc(label)+'</small><strong>'+esc(event.name)+'</strong></span>'+icon(forward?'next':'prev')
        adjacent.onclick=go
      }
      if(direction&&!motion.matches&&root.animate)root.animate([{opacity:.3,transform:'translateY(13px)'},{opacity:1,transform:'none'}],{duration:360,easing:'ease-out'})
    }
    calendar(grid,rows,select,display,selected)
  }
  // Refresh only at a boundary. An overnight tab or a restored page must not
  // keep offering a meeting that has already begun.
  let until=0
  function refresh(){
    const now=Date.now()
    if((document.hidden && until) || now<until)return
    clearTimeout(timer)
    if(current && current.start<=now && popup.open && ['event','day'].includes(popup.dataset.kind)){
      const day=current.when.slice(0,10)
      const remaining=popup.dataset.kind==='day' ? events.filter(e=>e.start>now&&e.when.startsWith(day)) : []
      current=null
      if(remaining.length)select(remaining,false)
      else expired()
    }
    draw()
    const next=events.find(e=>e.start>now)
    until=next?Math.min(next.start,nextMidnight(now)):Infinity
    if(next)timer=setTimeout(refresh,Math.max(0,until-Date.now())+10)
  }
  document.addEventListener('visibilitychange',refresh)
  window.addEventListener('pageshow',refresh)
  clearAgenda=()=>{
    clearTimeout(timer)
    document.removeEventListener('visibilitychange',refresh)
    window.removeEventListener('pageshow',refresh)
  }
  refresh()
}
import {renderGallery} from './gallery.js?v=14b3ebe2ad40'
function gallery(data){
  empty('gallery',data.media)
  renderGallery($('media-list'),data.media,{esc,mediaURL,icon,openModal})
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

