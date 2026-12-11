import {initWinter} from './winter.js'
import {renderClasses} from './classes.js'
import {legalText} from './legal.js'
import {shop} from './shop.js'
import {initGifts} from './gifts.js'
import {animateLandscape} from './landscape.js'
import {animateSections, animatePanel} from './motion.js'

const $ = s => document.querySelector(s)
const all = s => [...document.querySelectorAll(s)]
const esc = s => String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const icon = id => `<svg class="ico" aria-hidden="true"><use href="#${id}"/></svg>`
const params = new URLSearchParams(location.search)
const preview = params.get('preview') === '1'
const root = new URL('./', location.href)
const brandKey = document.documentElement.dataset.studio
let models=[]
const modal = $('#modal'), panel = $('#panel')
let disposal
function emptyPanel(){
  disposal?.()
  disposal = null
  panel.replaceChildren()
}
function show(type,html,label) {
  const repeat = modal.open && modal.className===type
  emptyPanel()
  modal.className=type
  panel.innerHTML=html
  const heading=panel.querySelector('h2')
  if (heading) {
    heading.id='modalTitle'
    modal.setAttribute('aria-labelledby','modalTitle')
    modal.removeAttribute('aria-label')
  } else {
    modal.removeAttribute('aria-labelledby')
    modal.setAttribute('aria-label',label || 'Просмотр')
  }
  if(!modal.open) modal.showModal()
  modal.scrollTop=0
  $('.close').focus({preventScroll:true})
  animatePanel(panel,type,repeat)
}
$('.close').onclick=()=>modal.close()
modal.addEventListener('click',e=>{
  if(e.target!==modal) return
  const b=modal.getBoundingClientRect()
  if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)modal.close()
})
modal.addEventListener('close',()=>{if(!modal.open)emptyPanel()})
const burger=$('.burger')
function menu(open){
  $('#nav').classList.toggle('visible',open)
  burger.setAttribute('aria-expanded',String(open))
}
burger.onclick=()=>menu(burger.getAttribute('aria-expanded')!=='true')
document.addEventListener('click',e=>{if(!e.target.closest('.burger'))menu(false)})
document.addEventListener('keydown',e=>{if(e.key==='Escape')menu(false)})
$('#retry').onclick=()=>location.reload()
initWinter($('#winter'))
animateLandscape($('.hero'))
$('#open3d').onclick=async()=>{
  show('foxView',`<h2>Аромат в карагаче</h2><p>Поворачивайте мышью или пальцем.</p><div id="foxBox"><div class="spinner" role="status" aria-label="Загружаем модель"></div></div><p class="caption">Художественная модель. Фотографии работ — в каталоге.</p>`)
  const box=$('#foxBox')
  try {
    const {mountShowcase}=await import('./fox/scene.js')
    if(!box.isConnected) return
    box.replaceChildren()
    const cleanup=await mountShowcase(box,brandKey,models)
    if(!box.isConnected)cleanup?.()
    else disposal=cleanup
  } catch {
    if(box.isConnected)box.innerHTML=`<img src="./assets/hero.webp" alt="Аромат в карагаче"><p>Не удалось загрузить модель. Попробуйте открыть её ещё раз.</p>`
  }
}

function adaptPaths(data){
  // One application can live at a dedicated hostname or under a showcase path.
  const path = value=>/^\/(?:assets|media)\//.test(value)?new URL(value.slice(1),root).href:value
  for(const key of ['hero','aboutImage']) data.site[key]=path(data.site[key])
  for(const key of ['gallery','products','classes']){
    data[key]=data[key].filter(item=>item.visible)
    for(const item of data[key]){
      for(const field of ['image','url','poster'])if(item[field])item[field]=path(item[field])
    }
  }
  return data
}
async function load(){
  if(preview) {
    try {
      const draft=sessionStorage.getItem('atelier-preview:'+root.pathname)
      if(draft)return JSON.parse(draft)
    } catch {}
  }
  const response=await fetch('./content.json',{cache:'no-store',credentials:'omit'})
  if(!response.ok)throw Error('Каталог недоступен')
  return (await response.json()).data
}
function page(data){
  const site=data.site
  models=data.products.slice()
  for(const node of all('[data-copy]'))node.textContent=site[node.dataset.copy]
  if(Math.max(site.title.length,site.accent.length)>12)$('.leadText').classList.add('longTitle')
  document.title=site.name+' — '+site.title+' '+site.accent
  if(site.hero!==new URL('assets/hero.webp',root).href){
    $('#cover source')?.remove()
    $('#cover img').src=site.hero
    $('#cover img').alt=site.tagline
    $('.hero').classList.add('customHero')
  }
  $('#aboutPhoto').src=site.aboutImage
  $('#aboutPhoto').alt='В мастерской «'+site.name+'»'
  $('.channel').href='https://t.me/'+encodeURIComponent(site.channel)
  $('#contactTelegram').href='https://t.me/'+encodeURIComponent(site.telegram)
  $('#phone').href='tel:'+site.phone.replace(/[^\d+]/g,'')
  $('#phone').hidden=!site.phone.trim()
  $('#location').hidden=!site.address.trim()
  $('[data-copy="hours"]').hidden=!site.hours.trim()
  $('#location').href='https://yandex.ru/maps/?text='+encodeURIComponent(site.address)
  $('#faq').hidden=!data.faq.some(q=>q.visible)
  if(!data.classes.length){
    const link=$('.cta .ghost')
    link.href='#catalog'
    link.textContent='В каталог'
  }
  for(const link of all('[data-legal]'))link.onclick=()=>show('legal',legalText(link.dataset.legal,data))
  for(const key of ['classes','products']){
    const hash=key==='classes'?'#classes':'#catalog'
    if(!data[key].length){
      $(hash).hidden=true
      for(const link of all(`a[href="${hash}"]`))link.hidden=true
    }
  }
  renderClasses($('#classes'),data)
  const addBundle=shop(data,{$,esc,icon,show,modal})
  initGifts($('#gifts'),data,{show,esc,icon,addBundle})
  const reviews=data.reviews.filter(r=>r.visible)
  $('#reviews').hidden=!reviews.length
  $('.quotes').innerHTML=reviews.map(r=>`<figure data-in><blockquote>«${esc(r.text)}»</blockquote><figcaption>${esc(r.name)}${r.date?' · '+esc(r.date):''}</figcaption></figure>`).join('')
  const questions=data.faq.filter(q=>q.visible)
  $('#faq').hidden=!questions.length
  $('.questions').innerHTML=questions.map(q=>`<details><summary>${esc(q.question)}${icon('plus')}</summary><p>${esc(q.answer)}</p></details>`).join('')
  $('#gallery').hidden=!data.gallery.length
  for(const item of data.gallery){
    const movie=item.type==='video', placeholder=movie&&!item.url
    const node=document.createElement(placeholder?'figure':'button')
    node.className='media'
    node.dataset.in=''
    const photo=movie?item.poster:item.url
    node.innerHTML=(photo?`<img loading="lazy" src="${esc(photo)}" alt="">`:`<video muted playsinline preload="metadata" src="${esc(item.url)}#t=0.1"></video>`)+
      (movie?placeholder?'<b class="play soon">Скоро видео</b>':`<b class="play">${icon('play')}</b>`:'')+`<span>${esc(item.title)}</span>`
    if(!placeholder)node.onclick=()=>show('lightbox',
      (movie?`<video autoplay controls playsinline src="${esc(item.url)}" poster="${esc(item.poster)}"></video>`:`<img src="${esc(photo)}" alt="${esc(item.title)}">`)+`<h2>${esc(item.title)}</h2>`)
    $('.galleryGrid').append(node)
  }
  animateSections()
  const where=location.hash.substring(1)
  if(['catalog','gifts','about','classes','contacts','gallery','reviews','faq'].includes(where)){
    document.getElementById(where).scrollIntoView({behavior:'instant'})
  }
}
try {
  page(adaptPaths(await load()))
} catch(error) {
  $('#requestError').hidden=false
  console.error(error)
}
