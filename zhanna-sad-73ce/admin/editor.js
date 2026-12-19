import {pages, must, limit, problem} from './schema.js?v=14b3ebe2ad40'
import {icon} from './icons.js?v=14b3ebe2ad40'
import {changedTabs, count, setupCommands} from './commands.js?v=14b3ebe2ad40'
import {setupDrop, setupReorder} from './gestures.js?v=14b3ebe2ad40'
import {setupStudio} from './studio.js?v=14b3ebe2ad40'

const $ = id => document.getElementById(id)
const demo = true
const localOwner=!demo&&['localhost','127.0.0.1','[::1]'].includes(location.hostname)
const publishHelp='Для загрузки на бесплатный хостинг запустите «Публикация.cmd» на компьютере после сохранения.'
const tabs = Object.keys(pages)
const current = () => tabs.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'home'
const esc = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])
const snap = () => JSON.stringify(content)
let content, original, version, csrf, active=current(), busy=false, editKey='', previewWindow
let previous=[], next=[], saved='', approvals=new Set()
const expanded = {}, blobs = new Set(), metadata=new Map()
const reduce = matchMedia('(prefers-reduced-motion: reduce)')
let baseline, uploadReq
let mediaTiles=true
const page = $('page')
for (const el of document.querySelectorAll('[data-icon]')) el.innerHTML=icon(el.dataset.icon)
const img = (url,cls='') => '<img src="'+esc(url)+'" alt="" class="'+cls+'">'
const button = (action,symbol,label,disabled=false,extra='') => '<button class="square '+extra+'" type="button" data-do="'+action+'" title="'+esc(label)+'" aria-label="'+esc(label)+'"'+(disabled?' disabled':'')+'>'+icon(symbol)+'</button>'
const dirty = () => Boolean(content && snap()!==original)

function notice(error='',success=false){
  $('message').classList.toggle('success',success)
  $('message').hidden=!error
  $('message').querySelector('span').textContent=error
}
$('message').querySelector('button').onclick=()=>notice()
function ask(title,body,verb){
  $('confirm-title').textContent=title
  $('question').textContent=body
  $('approve').textContent=verb
  return new Promise(resolve=>{
    $('confirm').returnValue=''
    $('confirm').onclose=()=>resolve($('confirm').returnValue==='yes')
    $('confirm').showModal()
  })
}
async function api(path, method = 'GET'){
  if (method !== 'GET' || path !== 'content') throw Error('Доступно только владельцу.')
  const res = await fetch('content.json' + '?v=14b3ebe2ad40', {credentials:'omit', cache:'no-store'})
  if (!res.ok) throw Error('Не удалось загрузить содержимое сайта.')
  return res.json()
}

async function init(){
  $('loadError').textContent=''
  $('retry').hidden=$('signin').hidden=true
  $('loading').hidden=false
  try {

    const result=await api('content')
    content=result.content
    version=result.version
    original=snap()
    baseline=JSON.parse(original)
    $('workspace').hidden=false
    $('gate').hidden=true
    $('signin').replaceChildren()
    $('demo').hidden=!demo
    $('access').textContent=demo?'Деморежим':'Владелец сайта'
    $('saveLabel').textContent=demo?'Сохранить в демо':localOwner?'Сохранить':'Опубликовать'
    $('publish').title=localOwner?publishHelp:$('saveLabel').textContent
    $('footnote').textContent=demo?'На основном сайте ничего не изменится.':localOwner?publishHelp:'Правки станут видны посетителям только после публикации.'
    render()
  } catch (e){$('loadError').textContent=e.message;$('retry').hidden=false}
  finally {$('loading').hidden=true}
}
$('retry').onclick=init
$('exit').onclick=async()=>{
  if (busy) return
  if((dirty()||demo&&saved)&&!await ask('Выйти из редактора?',demo?'Демонстрационные правки исчезнут.':'Неопубликованные правки исчезнут.','Выйти')) return
  try {

    original=snap()
    previewWindow?.close()
    location.replace(new URL('./',document.baseURI))
  } catch (e){notice(e.message)}
}
const menu=$('drawer')
$('menu').onclick=()=>{
  menu.append($('rail'))
  menu.showModal()
  $('closeNav').focus()
}
$('closeNav').onclick=()=>menu.close()
menu.onclose=()=>$('workspace').prepend($('rail'))
menu.onclick=e=>{if(e.target===menu)menu.close()}
matchMedia('(min-width:60rem)').onchange=e=>{if(e.matches)menu.close()}
function nav(){
  $('sections').innerHTML=tabs.map(id=>{
    const p=pages[id]
    const count=p.row?'<small>'+content[id].length+'</small>':''
    const indicator='<span class="nav-highlighter" aria-hidden="true"></span>'
    const flag='<span class="edit-flag" hidden>'+icon('edit')+'<span class="sr">Есть изменения</span></span>'
    return '<button data-tab="'+id+'" '+(active===id?'aria-current="page"':'')+'>'+indicator+icon(p.icon)+esc(p.label)+flag+count+'</button>'
  }).join('')
}
function go(id,focus=true){
  if(!tabs.includes(id)||busy) return
  menu.close()
  if(location.hash!=='#'+id)history.replaceState(null,'',location.pathname+location.search+'#'+id)
  const first=$('sections').querySelector('[aria-current]')?.getBoundingClientRect()
  active=id
  notice()
  render()
  const activeTab=$('sections').querySelector('[aria-current]')
  if(first?.width&&!reduce.matches){
    const delta=first.top-activeTab.getBoundingClientRect().top
    activeTab.querySelector('.nav-highlighter').animate([{transform:'translateY('+delta+'px)'},{transform:'none'}],{duration:280,easing:'cubic-bezier(.15,.82,.22,1)'})
  }
  window.scrollTo(0,0)
  if(focus) $('heading').focus({preventScroll:true})
}
window.addEventListener('hashchange',()=>{if(content) go(current())})
$('sections').onclick=e=>{const el=e.target.closest('button[data-tab]');if(el)go(el.dataset.tab)}
function update(){
  const changed=dirty()
  const changes=changed?changedTabs(content,baseline):[]
  $('undo').disabled=busy||!previous.length
  $('redo').disabled=busy||!next.length
  $('publish').disabled=busy
  $('menu').disabled=$('reset').disabled=$('exit').disabled=$('preview').disabled=$('watch').disabled=busy
  $('find').disabled=$('new').disabled=$('changes').disabled=busy
  $('changes').hidden=!changed
  for(const tab of $('sections').children){
    const modified=changes.includes(tab.dataset.tab)
    tab.classList.toggle('modified',modified)
    tab.querySelector('.edit-flag').hidden=!modified
  }
  $('reset').hidden=!changed
  const status=busy?'Подождите…':changed?'Есть правки':saved||(demo?'Деморежим':localOwner?'Локальная версия':'Сайт опубликован')
  if($('status').textContent!==status)$('status').textContent=status
  $('status').classList.toggle('changed',changed)
  $('user').textContent=content.site.name||'Редактор'
  page.querySelector('.sample')?.classList.toggle('frost',content.site.winter)
  for(const node of page.querySelectorAll('[data-sample]'))node.textContent=content.site[node.dataset.sample]
  schedulePreview()
  if(!busy)studio.sync()
}
function lock(on){
  busy=on
  page.inert=$('sections').inert=on
  $('workspace').setAttribute('aria-busy',String(on))
  update()
}
function marker(){return {json:snap(),tab:active,row:expanded[active]}}
function remember(key=''){
  if (key && key===editKey) return
  previous.push(marker())
  if(previous.length>40)previous.shift()
  editKey=key
  next=[]
  notice()
}
function restore(from,to){
  if(busy||!from.length) return
  const old=from.pop()
  to.push(marker())
  content=JSON.parse(old.json)
  expanded[old.tab]=old.row
  if(old.tab!==active) go(old.tab)
  else render()
  reveal(old.row)
  $('announcer').textContent=from===previous?'Действие отменено':'Действие повторено'
}
function releaseUnused(){
  if(!demo) return
  for(const url of blobs){
    if([snap(),original,...previous.map(x=>x.json),...next.map(x=>x.json)].some(s=>s.includes(url))) continue
    URL.revokeObjectURL(url)
    blobs.delete(url)
    metadata.delete(url)
  }
}
$('undo').onclick=()=>restore(previous,next)
$('redo').onclick=()=>restore(next,previous)
$('reset').onclick=async()=>{
  if(!busy && await ask('Отменить все правки?',demo||localOwner?'Вернёмся к последнему сохранению.':'Все разделы вернутся к последней публикации.','Отменить правки')){
    remember()
    content=JSON.parse(original)
    render()
    window.scrollTo(0,0)
  }
}
window.addEventListener('beforeunload',event=>{
  if (!demo && (dirty()||busy)) {event.preventDefault();event.returnValue=true}
})

const address=(group,index,name)=>[group,index,name].join('-')
function navigate({id,field,row,add}){
  if(Number.isInteger(row))expanded[id]=row
  go(id,false)
  if(add)return page.querySelector('[data-do="add"]')?.click()
  const el=field?$(address(pages[id].group,'',field)):Number.isInteger(row)?$('item-'+row)?.querySelector('[data-edit]'):$('heading')
  el?.focus({preventScroll:true})
  if(field||Number.isInteger(row))el?.closest('label,li,.field')?.scrollIntoView({block:'center'})
}
setupCommands({data:()=>content,baseline:()=>baseline,select:navigate,blocked:()=>busy})
function asset(field,id,value,kind,mandatory) {
  const movie=kind==='video', accept=movie?'video/mp4,video/webm':'image/jpeg,image/png,image/webp'
  const title=field.type==='file'?(movie?'Видео':'Фотография'):field.label
  const thumb=value?(movie?'<video src="'+esc(value)+'" controls playsinline preload="metadata"></video>':img(value)):icon(movie?'video':'media')
  return `<div class="field wide" id="wrap-${id}">
    <strong>${title}${mandatory?' <small>обязательно</small>':''}</strong>
    <div class="upload ${value?'has-file':''}">
      <div class="thumb">${thumb}</div>
      <div class="u-copy">
        <label class="picker">${icon('upload')}${value?'Заменить файл':'Выбрать файл'}
          <input type="file" id="${id}" data-file="${kind}" accept="${accept}" aria-label="${title}" aria-describedby="hint-${id} error-${id}">
        </label>
        <small id="hint-${id}">${movie?'MP4 или WebM':'JPG, PNG или WebP'} до 80 МБ. <span class="drop-hint">Можно перетащить файл сюда.</span> ${esc(field.hint)}</small>
        ${value?'<button class="quiet expand" type="button" data-do="enlarge">'+icon('expand')+'Увеличить</button>':''}
        ${metadata.has(value)?'<small>'+esc(metadata.get(value))+'</small>':''}
        <progress value="0" max="100" aria-label="Загрузка" hidden></progress>
      </div>
      ${value&&!mandatory?button('clear','trash','Убрать файл',false,'remove'):''}
    </div>
    <small class="error" id="error-${id}"></small>
  </div>`
}
function fieldHTML(field,group,index=''){
  const {name,label,type,hint,wide}=field
  const obj=index===''?content[group]:content[group][index]
  const id=address(group,index,name)
  const value=obj[name]
  const mandatory=must(group,name)
  if (name==='poster'&&obj.type==='photo') {
    if(obj.url) return ''
    return asset({...field,label:'Обложка до загрузки фото'},id,value,'photo',false)
  }
  if (type==='photo'||type==='file')return asset(field,id,value,type==='photo'?'photo':obj.type,mandatory)
  if(type==='switch') return `<label class="season wide">${icon('snow')}<span>${label}<small>${hint}</small></span><input id="${id}" type="checkbox" role="switch" ${value?'checked':''} data-edit></label>`
  const attrs='id="'+id+'" data-edit aria-describedby="error-'+id+'" '+(mandatory?'required':'')
  const max=' maxlength="'+limit(type)+'"'
  let input=''
  const area=['area','long','document'].includes(type)
  if (area) input='<textarea '+attrs+max+' rows="'+({area:3,long:6,document:12})[type]+'">'+esc(value)+'</textarea>'
  else if(type==='select') input='<select '+attrs+'><option value="photo">Фото</option><option value="video" '+(value==='video'?'selected':'')+'>Видео</option></select>'
  else {
    const control=['tel','date','url','datetime-local'].includes(type)?type:'text'
    const options=['inn','ogrn'].includes(type)?' inputmode="numeric"':type==='mail'?' inputmode="email"':type==='handle'?' autocapitalize="none" spellcheck="false"':''
    input='<input '+attrs+' type="'+control+'" value="'+esc(value)+'"'+max+options+'>'
  }
  return `<label class="field ${wide||area?'wide':''}" id="wrap-${id}"><span>${label}${mandatory?' <small>обязательно</small>':''}</span>
    ${input}${hint?'<small>'+esc(hint)+'</small>':''}
    <small class="error" id="error-${id}"></small>
  </label>`
}
function rowTitle(obj){return obj.title||obj.name||obj.question||pages[active].singular}
function summary(obj){
  if (active==='events' && obj.when) return obj.when.split('T')[0].split('-').reverse().join('.')+' в '+obj.when.split('T')[1]
  if (active==='programs')return [obj.duration,obj.price].filter(Boolean).join(', ')
  if (active==='media') return obj.url?(obj.type==='photo'?'Фото':'Видео'):'Место для '+(obj.type==='photo'?'фото':'видео')
  return obj.ingredients||obj.text||obj.answer||''
}
function protectedData(group,obj){
  return group==='reviews'||group==='media'&&(obj.url||obj.poster)||group==='dishes'&&obj.image||group==='site'&&obj.aboutImage
}
function approvalKey(group,obj){
  return group+':'+JSON.stringify(group==='reviews'?obj:group==='site'?obj.aboutImage:group==='dishes'?obj.image:[obj.url,obj.poster])
}
function needsApproval(group,obj){
  if (!protectedData(group,obj))return false
  const source=baseline[group]
  return !(Array.isArray(source)?source:[source]).some(old=>approvalKey(group,obj)===approvalKey(group,old))
}
function permission(group,obj,index=''){
  if(!needsApproval(group,obj))return ''
  const id=address(group,index,'consent')
  const checked=approvals.has(approvalKey(group,obj))
  const copy=group==='reviews'?'У меня есть разрешение автора на публикацию отзыва и имени.':'У меня есть права на материал и разрешения людей в кадре на публикацию.'
  return '<label class="consent wide"><input type="checkbox" id="'+id+'" data-consent '+(checked?'checked':'')+'><span>'+copy+'<small class="error" id="error-'+id+'"></small></span></label>'
}
function rowHTML(obj,i,tiles=false){
  const p=pages[active]
  const open=expanded[active]===i
  const image=obj.image||(obj.type==='photo'&&obj.url)||obj.poster
  const thumb=active==='dishes'&&/^img\/(hero|second|third)\.webp$/.test(image)?image.replace('.webp','-thumb.webp'):image
  let lead=image?img(thumb,'mini'):obj.type?icon(obj.type==='video'?'video':'media'):''
  if(tiles)lead='<span class="reel">'+(image?'<img loading="lazy" src="'+esc(image)+'" alt="">':lead)+'</span>'
  return `<li data-row="${i}" id="item-${i}" class="${open?'open':''}">
    <div class="rowbar">
      ${button('grip','grip','Перетащить или переместить с помощью Alt и стрелок',content[active].length<2,'grip')}
      <button class="toggle" type="button" data-do="toggle" aria-expanded="${open}" aria-controls="fields-${i}">
        ${lead}<span><strong>${esc(rowTitle(obj))}</strong><small>${esc(summary(obj))}</small></span>${icon('more')}
      </button>
      <div class="tools">
        ${['programs','events'].includes(active)?button('copy','duplicate','Создать копию',content[active].length>=100):''}
        ${button('up','up',tiles?'На одну позицию назад':'Переместить выше',i===0)}${button('down','down',tiles?'На одну позицию вперёд':'Переместить ниже',i===content[active].length-1)}
        ${button('remove','trash','Удалить запись',active==='dishes'&&content.dishes.length===1,'remove')}
      </div>
    </div>
    <div id="fields-${i}" class="fields detail" ${open?'':'hidden'}>
      ${open?p.row.map(field=>fieldHTML(field,active,i)).join(''):''}
      <div class="approve wide">${open?permission(active,obj,i):''}</div>
      <button class="close-row quiet" data-do="toggle">${icon('check')}Свернуть</button>
    </div>
  </li>`
}
function collection(list,p){
  if(!list.length)return '<div class="empty">'+icon(p.icon)+'<p>'+(p.empty||'Записей пока нет. Добавьте первую с помощью кнопки выше.')+'</p></div>'
  const media=active==='media'
  const tiles=media&&mediaTiles&&!list[expanded.media]
  const header=media?`<div class="gallery-bar">
    <small>Загружено ${list.filter(row=>row.url).length} из ${list.length}</small>
    <div role="group" aria-label="Вид галереи">
      <button data-do="tiles" aria-pressed="${tiles}">${icon('grid')}Обложки</button>
      <button data-do="list" aria-pressed="${!tiles}">${icon('list')}Список</button>
    </div>
  </div>`:''
  return header+'<ol class="'+(tiles?'tiles':'')+'">'+list.map((row,i)=>rowHTML(row,i,tiles)).join('')+'</ol>'
}
function sample(){
  return `<aside class="sample" aria-label="Эскиз первого экрана">
    <div class="cover-header">${img('img/mark.svg')}<span data-sample="name"></span></div>
    <div class="fruit" aria-hidden="true">
      <div class="sprig">${img('img/mint.webp')}${img('img/raspberry.webp')}${img('img/blueberry.webp')}</div>
      <div class="slivers">${[0,1,2,3].map(i=>img('img/piece'+i+'.webp')).join('')}</div>
      <div class="snow">${icon('snow').repeat(5)}</div>
    </div>
    <div class="cover-copy"><strong data-sample="title"></strong><p data-sample="intro"></p>
      <span data-sample="cta"></span>
    </div>
    <button class="full-view" data-do="preview" aria-controls="studio">${icon('mobile')}Проверить на телефоне</button>
  </aside>`
}
function overview(){
  const future=content.events.map((event,row)=>({row,when:event.when,time:Date.parse(event.when+':00+07:00')}))
    .filter(event=>event.time>Date.now()).sort((a,b)=>a.time-b.time)[0]
  const date=future&&new Date(future.time).toLocaleDateString('ru-RU',{day:'numeric',month:'long',timeZone:'Asia/Novokuznetsk'})
  const pending=content.media.findIndex(row=>!row.url)
  const quick=(id,title,caption,row,add=false)=>'<button data-do="quick" data-section="'+id+'" '+(add?'data-add':'')+
    (Number.isInteger(row)&&row>=0?' data-target="'+row+'"':'')+'>'+icon(pages[id].icon)+'<span><small>'+esc(caption)+'</small><strong>'+esc(title)+'</strong></span>'+icon(add?'plus':'arrow')+'</button>'
  const media=pending>=0?'Загрузить '+(content.media[pending].type==='video'?'видео':'фото'):content.media.length<100?'Добавить материал':'Все материалы'
  return '<div class="overview" aria-label="Быстрые действия" role="group">'+
    quick('events',future?date+', '+future.when.split('T')[1]:'Все встречи',future?'Ближайшая встреча':'Расписание',future?.row)+
    quick('media',media,'Галерея · '+count(content.media.length),pending,pending<0&&content.media.length<100)+
    quick('reviews',content.reviews.length<100?'Добавить отзыв':'Все отзывы','Отзывы · '+count(content.reviews.length),null,content.reviews.length<100)+'</div>'
}
function render(){
  editKey=''
  const entering=page.dataset.view!==active
  page.dataset.view=active
  const p=pages[active]
  const fields=p.fields?.map(field=>fieldHTML(field,p.group)).join('')||''
  const cap=active==='dishes'?10:100
  const list=p.row?content[active]:null
  const consent=active==='about'?permission('site',content.site):''
  const add=list?'<button class="add" data-do="add" '+(list.length>=cap?'disabled':'')+'>'+icon('plus')+p.add+'</button>':''
  const tip=list&&list.length>=cap?'Достигнут предел записей ('+cap+').':p.tip
  page.innerHTML=`<div class="topic"><div><h1 id="heading" tabindex="-1">${p.heading||p.label}</h1><p>${tip}</p></div>${add}</div>
    ${active==='home'?overview():''}
    <div class="body ${active==='home'?'split':''}">
      ${fields?'<div class="fields">'+fields+consent+'</div>':''}
      ${active==='home'?sample():''}
      ${list?collection(list,p):''}
    </div>`
  nav()
  update()
  if(entering&&!reduce.matches){
    for(const node of page.querySelectorAll('.topic,.body')){
      node.animate([{opacity:.55,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:node.className==='topic'?220:370,easing:'cubic-bezier(.15,.83,.3,1)'})
    }
  }
  releaseUnused()
}
function parts(id){
  const [group,index,name]=id.split('-')
  const obj=index===''?content[group]:content[group][index]
  const field=(index===''?pages[active].fields:pages[active].row)?.find(f=>f.name===name)
  return {group,index,name,obj,field}
}
function inlineError(el,error){
  el.setAttribute('aria-invalid',error?'true':'false')
  const slot=$('error-'+el.id)
  if(slot) slot.textContent=error
}
function reveal(i){
  if(i==null||i==='')return
  const target=$('item-'+i)
  if(target) target.querySelector('.toggle').scrollIntoView({block:'nearest'})
}
function updateConsent(group,index,obj){
  const slot=$('item-'+index)?.querySelector('.approve')
  if(slot)slot.innerHTML=permission(group,obj,index)
}
page.addEventListener('input',e=>{
  const el=e.target
  if(!el.matches('[data-edit]')||el.tagName==='SELECT')return
  const {group,index,name,obj,field}=parts(el.id)
  if(!obj||!field)return
  const value=el.type==='checkbox'?el.checked:el.value
  remember(el.type==='checkbox'?'':el.id)
  obj[name]=value
  if(index!==''){
    const button=$('item-'+index).querySelector('.toggle')
    button.querySelector('strong').textContent=rowTitle(obj)
    button.querySelector('small').textContent=summary(obj)
    if(group==='reviews')updateConsent(group,index,obj)
  }
  if(el.getAttribute('aria-invalid')==='true')inlineError(el,problem(field,group,value))
  update()
})
page.addEventListener('focusout',e=>{
  const el=e.target
  editKey=''
  if(!el.matches('[data-edit]')||!el.isConnected||el.type==='checkbox')return
  const {group,obj,name,field}=parts(el.id)
  if(field && obj)inlineError(el,problem(field,group,obj[name]))
})
page.addEventListener('change',async e=>{
  const el=e.target
  if(!el.id||!el.isConnected)return
  const {group,index,obj,name}=parts(el.id)
  if(el.matches('[data-file]')&&el.files[0])return upload(el,el.files[0])
  if(el.matches('[data-consent]')){
    const key=approvalKey(group,obj)
    if(el.checked)approvals.add(key)
    else approvals.delete(key)
    inlineError(el,'')
    notice()
  }
  if(el.matches('select[data-edit]')){
    const value=el.value
    if((obj.url||obj.poster)&&!await ask('Изменить формат?','Придётся заново выбрать файл и обложку.','Изменить')){el.value=obj[name];return}
    remember()
    obj[name]=value
    obj.url=obj.poster=''
    render()
    $(el.id).focus()
  }
})
function reorder(from,to){
  const items=content[active]
  if(busy||to<0||to>=items.length||from===to||!items[from])return
  const before=new Map(items.map((obj,i)=>[obj,$('item-'+i).getBoundingClientRect()]))
  const expandedItem=items[expanded[active]]
  remember()
  items.splice(to,0,items.splice(from,1)[0])
  expanded[active]=expandedItem?items.indexOf(expandedItem):null
  render()
  const item=$('item-'+to)
  item.querySelector('.grip').focus({preventScroll:true})
  if(!reduce.matches)items.forEach((obj,i)=>{
    const node=$('item-'+i)
    const now=node.getBoundingClientRect(),old=before.get(obj)
    const dx=old.left-now.left, dy=old.top-now.top
    if(dx||dy)node.animate([{transform:'translate('+dx+'px,'+dy+'px)'},{transform:'none'}],{duration:295,easing:'cubic-bezier(.15,.82,.22,1)'})
  })
  reveal(to)
  $('announcer').textContent='Новая позиция '+(to+1)+' из '+items.length
}
setupReorder(page,reorder)
setupDrop(page,upload)
function enlarge(trigger){
  const original=trigger.closest('.upload').querySelector('.thumb :is(img,video)')
  if(!original)return
  const media=original.cloneNode()
  if(media instanceof HTMLVideoElement){
    original.pause()
    media.currentTime=original.currentTime
  }else media.alt=trigger.closest('.field').querySelector('strong').textContent
  $('media-view').replaceChildren(media)
  $('enlarge').showModal()
}
$('enlarge').onclose=()=>$('media-view').replaceChildren()
$('closeMedia').onclick=()=>$('enlarge').close()
page.onclick=async event=>{
  const trigger=event.target.closest('button[data-do]')
  if (!trigger||busy)return
  const action=trigger.dataset.do
  if(action==='quick')return navigate({id:trigger.dataset.section,row:Number(trigger.dataset.target),add:trigger.hasAttribute('data-add')})
  if(action==='preview')return $('watch').click()
  if(active==='media'&&(action==='tiles'||action==='list')){
    mediaTiles=action==='tiles'
    if(mediaTiles)expanded.media=null
    render()
    return page.querySelector('[data-do="'+action+'"]').focus({preventScroll:true})
  }
  if(action==='enlarge')return enlarge(trigger)
  if(action==='grip')return notice('Тяните за точки или воспользуйтесь стрелками для перемещения.',true)
  if(action==='clear'){
    const input=trigger.closest('.upload').querySelector('input')
    const {obj,name}=parts(input.id)
    if(!await ask('Убрать файл?','Файл исчезнет из раздела после сохранения.','Убрать'))return
    remember()
    obj[name]=''
    render()
    return $(input.id).focus()
  }
  const arr=content[active], p=pages[active]
  let i=Number(trigger.closest('li')?.dataset.row)
  if(action==='add'){
    if(arr.length>=(active==='dishes'?10:100))return
    remember()
    arr.unshift(Object.fromEntries(p.row.map(field=>[field.name,field.name==='type'?'photo':''])))
    i=expanded[active]=0
  }else if(action==='copy'){
    if(arr.length>=100)return
    remember()
    const copy={...arr[i],name:arr[i].name.slice(0,1980)+' (копия)'}
    if(active==='events')copy.when=''
    arr.splice(i+1,0,copy)
    expanded[active]=++i
  }else if(action==='remove'){
    if(!await ask('Удалить запись?',String(rowTitle(arr[i])).slice(0,120)+' исчезнет из раздела после публикации.','Удалить'))return
    remember()
    arr.splice(i,1)
    expanded[active]=null
    i=Math.max(0,i-1)
  }else if(action==='toggle'){
    expanded[active]=expanded[active]===i?null:i
  }else if(action==='up'||action==='down')return reorder(i,i+(action==='up'?-1:1))
  else return
  render()
  const item=$('item-'+i)
  if(!item){page.querySelector('[data-do=add]').focus();return}
  const target=['add','copy'].includes(action)?item.querySelector('[data-edit]'):item.querySelector('.toggle')
  target.focus({preventScroll:true})
  if(action==='copy')target.select()
  if(expanded[active]===i)item.scrollIntoView({block:'start'})
  else reveal(i)
}


function checkFile(file,kind){
  const valid=kind==='video'?['video/mp4','video/webm']:['image/jpeg','image/webp','image/png']
  if(!valid.includes(file.type))throw Error(kind==='video'?'Выберите видео MP4 или WebM.':'Выберите фотографию JPG, PNG или WebP.')
  if(!file.size||file.size>80*1024*1024)throw Error('Выберите непустой файл размером до 80 МБ.')
  return new Promise((resolve,reject)=>{
    const video=kind==='video'
    const el=document.createElement(video?'video':'img')
    const url=URL.createObjectURL(file)
    const finish=valid=>{
      clearTimeout(timer)
      el.onloadedmetadata=el.onload=el.onerror=null
      const pixels=video?[el.videoWidth,el.videoHeight]:[el.naturalWidth,el.naturalHeight]
      const size=file.size>=1048576?(file.size/1048576).toLocaleString('ru-RU',{maximumFractionDigits:1})+' МБ':Math.ceil(file.size/1024)+' КБ'
      const duration=video&&isFinite(el.duration)?' · '+Math.ceil(el.duration)+' с':''
      el.removeAttribute('src')
      if(video)el.load()
      URL.revokeObjectURL(url)
      if(valid)resolve(pixels.join(' × ')+' · '+size+duration)
      else reject(Error('Браузер не смог открыть файл. Выберите другой или проверьте его формат.'))
    }
    const timer=setTimeout(()=>finish(false),15000)
    if(video){el.preload='metadata';el.onloadedmetadata=()=>finish(el.videoWidth>0)}
    else el.onload=()=>finish(el.naturalWidth>0)
    el.onerror=()=>finish(false)
    el.src=url
  })
}
function sendFile(file,progress){
  if (demo){
    const url=URL.createObjectURL(file)
    blobs.add(url)
    return Promise.resolve(url)
  }
}
$('abort').onclick=()=>uploadReq?.abort()
async function upload(el,file){
  if(busy)return
  // Some file pickers omit the WebP/WebM type. Decode locally before upload either way.
  if(!file.type||file.type==='application/octet-stream'){
    const ext=file.name.split('.').pop().toLowerCase()
    const type={webp:'image/webp',jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',mp4:'video/mp4',webm:'video/webm'}[ext]
    if(type)file=file.slice(0,file.size,type)
  }
  const {name,obj}=parts(el.id)
  const progress=el.closest('.upload').querySelector('progress')
  lock(true)
  notice()
  inlineError(el,'')
  progress.value=0
  progress.hidden=false
  try {
    const info=await checkFile(file,el.dataset.file)
    const url=await sendFile(file,progress)
    metadata.set(url,info)
    remember()
    obj[name]=url
    if(name==='url'&&obj.type==='photo')obj.poster=''
    render()
  } catch(e) {inlineError(el,e.message)}
  finally {
    uploadReq=null
    $('abort').hidden=true
    progress.hidden=true
    el.value=''
    lock(false)
    $(el.id)?.focus({preventScroll:true})
  }
}
function invalid(tab,group,index,name,error){
  expanded[tab]=index===''?null:index
  go(tab,false)
  const id=address(group,index,name)
  const el=$(id)
  if(el){
    inlineError(el,error)
    el.focus({preventScroll:true})
    el.closest('label,.field')?.scrollIntoView({block:'center'})
  }
  notice('Проверьте раздел «'+pages[tab].label+'». '+error)
  return false
}
function validate(permissions=true,quiet=false){
  for (const [tab,p] of Object.entries(pages)){
    const inspect=(fields,group,index,obj)=>{
      for(const field of fields){
        const error=problem(field,group,obj[field.name])
        if(error)return quiet?false:invalid(tab,group,index,field.name,error)
      }
      if(permissions&&(group!=='site'||tab==='about')&&needsApproval(group,obj)&&!approvals.has(approvalKey(group,obj)))
        return invalid(tab,group,index,'consent','Подтвердите разрешение на публикацию.')
      return true
    }
    if(p.fields&&!inspect(p.fields,p.group,'',content[p.group]))return false
    if(p.row&&content[tab].some((obj,i)=>!inspect(p.row,tab,i,obj)))return false
  }
  return true
}
function canonical(){
  return JSON.parse(snap(),(key,val)=>typeof val==='string'?val.trim():val)
}
$('publish').onclick=async()=>{
  if(busy||!validate())return
  if(!dirty()){notice(demo?'Попробуйте изменить любой раздел. Сайт останется прежним.':localOwner?'Все правки сохранены. '+publishHelp:'Все правки уже опубликованы.',true);return}
  if(!demo&&!await ask(localOwner?'Сохранить изменения?':'Опубликовать изменения?',localOwner?publishHelp:'Посетители сразу увидят правки во всех разделах.',localOwner?'Сохранить':'Опубликовать'))return
  lock(true)
  notice()
  try {
    const draft=canonical()
    if (demo) content=draft
    saved=demo?'Сохранено в демо':(localOwner?'Сохранено в ':'Опубликовано в ')+new Date().toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'})
    original=snap()
    baseline=JSON.parse(original)
    previous=[]
    next=[]
    approvals.clear()
    render()
    if(demo) notice('Правки сохранены в этой вкладке. Нажмите «Предпросмотр», чтобы увидеть их на странице.',true)
    if(localOwner)notice('Правки сохранены на компьютере. '+publishHelp,true)
  } catch(e){notice(e.message)}
  finally{lock(false)}
}
document.addEventListener('keydown',e=>{
  if(!(e.metaKey||e.ctrlKey)||!content||document.querySelector('dialog[open]:not([data-docked])'))return
  if(e.code==='KeyS'){
    e.preventDefault()
    $('publish').click()
  }
  if(!e.target.matches('input,textarea,select')&&['KeyY','KeyZ'].includes(e.code)){
    e.preventDefault()
    $(e.code==='KeyY'||e.shiftKey?'redo':'undo').click()
  }
})
// The receiver must be the exact window opened by this editor on the same origin.
const anchors={dishes:'recipes',programs:'programs',events:'events',about:'about',media:'gallery',reviews:'reviews',faq:'faq',contacts:'contacts',company:'details',documents:'privacy'}
const studio=setupStudio({
  validate:()=>!busy&&validate(false),
  draft:()=>!busy&&validate(false,true)?canonical():null,
  anchor:()=>anchors[active]||'top'
})
let previewReady=false, previewTimer, lastPreview=''
function pushPreview(){
  if(!previewReady||!previewWindow||previewWindow.closed||lastPreview===snap())return
  if(!validate(false,true))return
  previewWindow.postMessage({type:'zhanna-preview',content:canonical()},location.origin)
  lastPreview=snap()
}
function schedulePreview(){
  clearTimeout(previewTimer)
  if(previewReady&&!busy&&previewWindow&&!previewWindow.closed)previewTimer=setTimeout(pushPreview,460)
}
$('preview').onclick=()=>{
  notice()
  if(!validate(false))return
  const hash=anchors[active]?'#'+anchors[active]:''
  previewReady=false
  previewWindow=window.open(new URL('./?preview=1'+hash,document.baseURI).href,'_blank')
  if(!previewWindow)notice('Разрешите всплывающие окна для этого сайта и повторите предпросмотр.')
}
window.addEventListener('message',e=>{
  if(e.origin!==location.origin||!previewWindow||e.source!==previewWindow||e.data?.type!=='zhanna-ready')return
  previewReady=true
  lastPreview=''
  pushPreview()
})
init()
