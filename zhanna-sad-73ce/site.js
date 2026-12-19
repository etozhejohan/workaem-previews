import {mountMotion} from './motion.js?v=14b3ebe2ad40'
import {compass} from './compass.js?v=14b3ebe2ad40'
import {mountEditorial} from './editorial.js?v=14b3ebe2ad40'
import {mountPlan} from './plan.js?v=14b3ebe2ad40'
import {almanac,setupDishes,noteDish,offerIngredients} from './almanac.js?v=14b3ebe2ad40'
import {landscape} from './harvest.js?v=14b3ebe2ad40'
import {orchard} from './orchard.js?v=14b3ebe2ad40'
import {mountCalc} from './calc.js?v=14b3ebe2ad40'
import {mountWinter} from './winter.js?v=14b3ebe2ad40'
import {mountSections,openModal,icon,esc,mediaURL,tgURL} from './sections.js?v=14b3ebe2ad40'

const $ = id => document.getElementById(id)
const updateMenu=compass()
const motion = matchMedia('(prefers-reduced-motion: reduce)')
const query=new URLSearchParams(location.search)
const isPreview=query.has('preview')
const previewOwner=isPreview && (query.get('preview')==='inline' && window.parent!==window ? window.parent : window.opener)
document.documentElement.classList.add('js')
const setText = (node,value) => { node.textContent=value||'';node.hidden=!value }
const sourcePositions = {
  'img/hero.webp':[[32,61],[68,31],[31,30]],
  'img/second.webp':[[29,38],[69,43],[50,69]],
  'img/third.webp':[[31,29],[36,64],[70,54]]
}
let content
let current=0
let turn=0
let renderedMeal
let initialRender=true
let dishVersion
let lastAnchor

function drawTitle(text) {
  const title=$('headline')
  title.classList.toggle('long-title',text.length>22)
  if (text.trim().replace(/\s+/g,' ')==='Худеем грамотно') {
    title.innerHTML='<span class="title-top">Худеем<svg class="leaf-sign" aria-hidden="true" viewBox="0 0 84 78"><path pathLength="1" d="M5 69Q18 40 56 23M21 47Q19 27 38 16C53 7 67 11 76 5 71 32 51 50 21 47Z"/><path pathLength="1" d="M11 57C0 44 0 27 9 14 15 22 17 29 16 35"/></svg></span> <span class="title-end">грамотно<svg class="ink-line" aria-hidden="true" viewBox="0 0 530 46" preserveAspectRatio="none"><path pathLength="1" d="M9 33Q133 0 485 11 Q558 13 490 17 Q408 19 339 34"/></svg></span>'
  } else title.textContent=text
}

const frames = (node,list,ms,delay=0) => {
  if (!motion.matches && node.animate) node.animate(list,{duration:ms,delay,easing:'cubic-bezier(.17,.79,.25,1)',fill:'backwards'})
}
function recipe(index) {
  const d=renderedMeal
  if(!d)return
  const ingredients=d.ingredients.split(',').map(s=>s.trim()).filter(Boolean)

  openModal('<div class="recipe"><img alt="" src="'+esc(mediaURL(d.image))+'"><div><h2 id="modal-heading">'+esc(d.name)+'</h2>'+
    (ingredients.length?'<p class="ingredient-list">'+ingredients.map((x,i)=>i===index?'<strong>'+esc(x)+'</strong>':esc(x)).join(', ')+'</p>':'')+
    (d.recipe?'<p>'+esc(d.recipe)+'</p>':'')+'</div></div>','food')
  offerIngredients(ingredients)
}
function hotspots(d) {
  const pins=$('pins')
  pins.replaceChildren()
  const positions=sourcePositions[d.image]||[[32,37],[68,42],[45,68]]
  d.ingredients.split(',').map(x=>x.trim()).filter(Boolean).slice(0,3).forEach((label,i)=>{
    const b=document.createElement('button')
    b.type='button'
    b.className='spot'
    b.style.left=positions[i][0]+'%'
    b.style.top=positions[i][1]+'%'
    b.style.setProperty('--delay',(i*.55)+'s')
    b.setAttribute('aria-label',label+'. Открыть рецепт')
    b.setAttribute('aria-haspopup','dialog')
    b.innerHTML=icon('plus')+'<span>'+esc(label)+'</span>'
    b.onclick=()=>recipe(i)
    pins.append(b)
    frames(b,[{opacity:0,scale:'.45'},{opacity:1,scale:'1'}],500,190+i*80)
  })
}
function loadMeal(pic,src){
  if(/^img\/(?:hero|third|second)\.webp$/.test(src)){
    pic.sizes='(max-width: 880px) 96vw, 54vw'
    pic.srcset=src.replace('.webp','-mobile.webp')+' 790w, '+src+' 1254w'
  }
  pic.src=src
}
let mealObserver
async function setDish(direction) {
  if(!content?.dishes?.length)return
  const num=++turn
  const list=content.dishes
  const index=(current+direction+list.length)%list.length
  const d=list[index]
  const before=$('meal')
  const src=mediaURL(d.image)
  $('recipe-note').hidden=true
  let pic=before
  // Wait for the recipe section to approach, after the dynamic sections have their full height.
  if (!direction && before.dataset.meal===src && !before.hasAttribute('src')) {
    mealObserver?.disconnect()
    if ('IntersectionObserver' in window) {
      const observer=mealObserver=new IntersectionObserver(entries=>{
        if (!entries.some(e=>e.isIntersecting))return
        observer.disconnect()
        if (observer===mealObserver && before.id==='meal')loadMeal(before,src)
      },{rootMargin:'900px 0px'})
      observer.observe($('plate'))
    } else loadMeal(before,src)
  } else if (before.getAttribute('src')!==src) {
    pic=new Image()
    pic.alt=d.name
    pic.className='meal'
    pic.width=1254
    pic.height=1254
    pic.decoding='async'
    loadMeal(pic,src)
    try {await pic.decode()} catch {
      if(num===turn) {
        $('recipe-note').hidden=false
        $('recipe-note').textContent='Фото не загрузилось. Попробуйте выбрать блюдо ещё раз.'
        if(!renderedMeal) {
          before.hidden=true
          before.removeAttribute('src')
          $('dish-name').textContent=d.name
          $('pantry').textContent=d.ingredients
          renderedMeal=d
        }
      }
      return
    }
    if(num!==turn) return
    mealObserver?.disconnect()
    mealObserver=null
    before.removeAttribute('id')
    if(!motion.matches && before.animate) {
      const fx=before.animate([{opacity:1,transform:'rotate(0)'},{opacity:0,transform:'rotate('+(-Math.sign(direction)*24)+'deg) translateX('+(-Math.sign(direction)*8)+'%) scale(.78)'}],{duration:420,easing:'ease-out',fill:'forwards'})
      fx.onfinish=()=>before.remove()
    } else before.remove()
    pic.id='meal'
    $('plate').insertBefore(pic,$('pins'))
    frames(pic,[{opacity:0,transform:'rotate('+(Math.sign(direction)*33)+'deg) translateX('+(Math.sign(direction)*18)+'%) scale(.71)'},{opacity:1,transform:'none'}],770)
  }
  current=index
  renderedMeal=d
  pic.hidden=false
  pic.alt=d.name
  hotspots(d)
  noteDish(current,list)
  $('dish-name').textContent=d.name
  $('pantry').textContent=d.ingredients
  $('read-recipe').firstChild.nodeValue=d.recipe?'Смотреть рецепт ':'Смотреть блюдо '
  if(direction) frames($('pantry'),[{opacity:0,transform:'translateX('+20*direction+'px)'},{opacity:1,transform:'none'}],480)
  $('dish').querySelector('.dish-hint').textContent=d.recipe?'Открыть рецепт':'Смотреть блюдо'
  if(direction) frames($('dish'),[{opacity:0,transform:'translateY(7px)'},{opacity:1,transform:'none'}],420)
  $('next').hidden=$('prev').hidden=list.length<2
}
$('prev').onclick=()=>setDish(-1)
$('next').onclick=()=>setDish(1)
$('read-recipe').onclick=$('dish').onclick=()=>recipe()
let finger
$('plate').addEventListener('touchstart',e=>{finger=e.touches.length===1?e.touches[0]:null},{passive:true})
$('plate').addEventListener('touchend',e=>{
  if(!finger) return
  const dx=e.changedTouches[0].clientX-finger.clientX, dy=e.changedTouches[0].clientY-finger.clientY
  if(content && Math.abs(dx)>50 && Math.abs(dx)>Math.abs(dy)*1.6) setDish(dx<0?1:-1)
  finger=null
},{passive:true})
function toggleNav(show) {
  if(($('menu').getAttribute('aria-expanded')==='true')===show)return
  $('menu').setAttribute('aria-expanded',String(show))
  $('menu').setAttribute('aria-label',show?'Закрыть меню':'Открыть меню')
  document.querySelector('.mast').classList.toggle('open',show)
  if(show){
    frames($('nav'),[{opacity:0,transform:'translateY(-8px)'},{opacity:1,transform:'none'}],290)
    $('nav').scrollTop=0
    $('nav').querySelector('a:not([hidden])')?.focus({preventScroll:true})
  }
}
$('menu').onclick=()=>toggleNav($('menu').getAttribute('aria-expanded')!=='true')
document.addEventListener('click',e=>{if(!e.target.closest('#menu')) toggleNav(false)})
document.addEventListener('keydown',e=>{
  if(e.key==='Escape' && $('menu').getAttribute('aria-expanded')==='true'){ toggleNav(false);$('menu').focus() }
})
document.addEventListener('focusin',e=>{if(!e.target.closest('.mast'))toggleNav(false)})
matchMedia('(max-width:980px)').addEventListener('change',()=>toggleNav(false))
function render(data) {
  content=data
  const s=data.site
  document.title=s.title+' — '+s.name
  document.querySelectorAll('[data-field]').forEach(node=>setText(node,s[node.dataset.field]))
  if($('headline').textContent.trim()!==s.title.trim() || (initialRender&&!$('headline').querySelector('.title-top')))drawTitle(s.title)
  $('primary').href=tgURL(s.telegram,'Здравствуйте! Хочу записаться на консультацию. Подскажите, пожалуйста, какое время свободно?')
  $('tg-contact').href=tgURL(s.telegram)
  $('tg-contact').innerHTML='Написать в Telegram'+icon('telegram')
  $('phone').href='tel:'+s.phone.replace(/[^\d+]/g,'')
  $('map').hidden=!s.map
  $('map').href=/^https:\/\//i.test(s.map)?s.map:'#contacts'
  $('map').innerHTML='Показать на карте'+icon('external')
  $('channel').hidden=!s.channel
  $('channel').href=tgURL(s.channel)
  $('channel').innerHTML=icon('telegram')+'Читать мой канал'
  const img=$('about-image')
  img.parentElement.hidden=!s.aboutImage
  if(s.aboutImage){
    if(img.getAttribute('src')!==mediaURL(s.aboutImage)){
      if(s.aboutImage==='img/about.webp'){
        img.sizes='(max-width: 780px) 89vw, 43vw'
        img.srcset='img/about-mobile.webp 676w, img/about.webp 1122w'
      }else img.removeAttribute('srcset')
      img.src=mediaURL(s.aboutImage)
    }
    img.alt=s.aboutImage==='img/about.webp'?'Блокнот для записей о питании и свежие овощи':s.name
  }
  const dishes=JSON.stringify(data.dishes)
  if(dishVersion!==dishes){
    dishVersion=dishes
    current=0
    renderedMeal=null
    $('pins').replaceChildren()
    setupDishes(content.dishes,setDish)
    setDish(0)
  }
  mountWinter($('winter'),s.winter)
  mountSections(content)
  mountMotion()
  mountPlan(content)
  mountEditorial(content)
  updateMenu(tgURL(s.telegram),s.name)
  $('failure').hidden=true
  if ((initialRender||isPreview&&lastAnchor!==location.hash) && location.hash && document.getElementById(location.hash.slice(1))) {
    requestAnimationFrame(()=>$(location.hash.slice(1))?.scrollIntoView({behavior:'instant'}))
  }
  initialRender=false
  lastAnchor=location.hash
}

function showError(message) {
  setText($('failure'),message)
  $('failure').append(' ')
  const retry=document.createElement('button')
  retry.textContent='Обновить страницу'
  retry.onclick=()=>location.reload()
  $('failure').append(retry)
}

async function start(){
  mountCalc($('calculator'))
  if(previewOwner) {
    const timer=setTimeout(()=>showError('Не удалось получить изменения. Откройте предпросмотр из редактора.'),4500)
    window.addEventListener('message',e=>{
      if(e.source!==previewOwner||e.origin!==location.origin||e.data?.type!=='zhanna-preview')return
      clearTimeout(timer)
      try{render(e.data.content)}catch{showError('Проверьте поля и вложения в редакторе.')}
    })
    previewOwner.postMessage({type:'zhanna-ready'},location.origin)
  } else {
    const res=await fetch('content.json' + '?v=14b3ebe2ad40')
    if(!res.ok)throw Error('Не удалось получить данные')
    const {content:data}=await res.json()
    render(data)
  }
}
start().catch(e=>{console.error(e);showError('Не удалось загрузить сайт целиком. Проверьте подключение к интернету.')})
orchard()
landscape()
almanac()


