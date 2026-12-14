import {mountCart} from './cart.mjs'
import {mountProductView} from './product-view.mjs'
import {mountRatingBadges} from './rating-view.mjs'
import {setupShelf,animateCatalog} from './shelf.mjs'
import {remaining} from './orders.mjs'
const $=id=>document.getElementById(id)
const node=(tag,cls,label)=>{
 const n=document.createElement(tag);if(cls)n.className=cls
 if(label!==undefined)n.textContent=label
 return n
}
const icon=(key)=>{
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
 svg.setAttribute('class','ic');svg.setAttribute('aria-hidden','true')
 const use=document.createElementNS(svg.namespaceURI,'use')
 use.setAttribute('href','#i-'+key)
 svg.append(use);return svg
}
const money=n=>new Intl.NumberFormat('ru-RU').format(n)+' ₽'
const norm=v=>String(v||'').toLowerCase().replaceAll('ё','е').replace(/[^a-zа-я0-9]/g,'')
const favoriteKey='az-shop-favs:'+new URL('./',import.meta.url).pathname
function readFavorites(){
 try{const items=JSON.parse(localStorage.getItem(favoriteKey)||'[]');if(Array.isArray(items))return new Set(items)}catch{}
 return new Set()
}
function noun(n){return n%100>=11&&n%100<=14?'товаров':n%10===1?'товар':n%10>=2&&n%10<=4?'товара':'товаров'}
function photo(p){
 const image=node('img','sh-image')
 image.alt='';image.src=p.image;image.decoding='async';image.loading='lazy'
 image.onerror=()=>image.replaceWith(icon('box'))
 return image
}
function animateBuy(from){
 if(matchMedia('(prefers-reduced-motion: reduce)').matches||!from.animate)return
 const cart=$('cart-open'),dest=cart.getBoundingClientRect(),origin=from.getBoundingClientRect()
 const chip=node('span','sh-flight','+1')
 document.body.append(chip)
 const x=origin.x+origin.width*.5-17,y=origin.y+origin.height*.5-17,dx=dest.x+dest.width*.5-17,dy=dest.y+dest.height*.5-17
 chip.animate([{transform:'translate('+x+'px,'+y+'px) scale(.8)',opacity:0},{transform:'translate('+x+'px,'+(y-38)+'px)',opacity:1,offset:.2},{transform:'translate('+dx+'px,'+dy+'px) scale(.55)',opacity:.1}],{easing:'cubic-bezier(.36,.1,.4,1)',duration:640}).finished.then(()=>{chip.remove();cart.animate([{transform:'scale(1)'},{transform:'scale(1.09)'},{transform:'scale(1)'}],{duration:280})})
}
export function mountShop(content){
 const section=$('catalog'),config=content.shop,heart=$('favorites-open'),bag=$('cart-open')
 const home=section.classList.contains('shop-rail')
 const demo=new URLSearchParams(location.search).get('demo')==='1'
 const catalog='./catalog.html'+(demo?'?demo=1':'')
 const goFavorites=catalog+(demo?'&':'?')+'favorites=1'
 section.hidden=!config?.enabled||content.layout?.find(b=>b.id==='catalog')?.visible===false;heart.hidden=bag.hidden=section.hidden
 if(section.hidden)return
 heart.disabled=bag.disabled=false
 const products=content.products.filter(p=>p.active),cart=mountCart(content)
 const index=new Map(products.map(p=>[p.id,p]))
 const searchText=new Map(products.map(p=>[p.id,norm([p.title,p.category,p.sku,p.specs,p.description,p.wb,p.ozon].join(' '))]))
 const categories=[...new Set(products.map(p=>p.category))]
 const grid=$('sh-grid'),cats=$('sh-cats'),search=$('sh-search'),sort=$('sh-sort'),stock=$('sh-stock'),more=$('sh-more'),empty=$('sh-empty')
 const shelf=home?setupShelf(grid):null
 if(!home)animateCatalog()
 let saved=readFavorites(),favOnly=!home&&new URLSearchParams(location.search).has('favorites'),category='',limit=8,matched=[],previous='',selected=null
 const favorites={
   has:id=>saved.has(id),
   toggle(id){
    if(!index.has(id))return
    if(saved.has(id))saved.delete(id);else saved.add(id)
    try{localStorage.setItem(favoriteKey,JSON.stringify([...saved]))}catch{}
    window.dispatchEvent(new Event('shop:favorites'))
   }
 }
 const viewer=mountProductView(content,cart,()=>{
   selected=null
   if(location.hash.startsWith('#product/'))history.replaceState(null,'',previous||'#catalog')
 },favorites)
 function open(p){
   if(!p||selected===p.id)return
   if(!location.hash.startsWith('#product/')){
     previous=location.hash
     history.pushState(null,'','#product/'+p.id)
   }
   selected=p.id
   viewer.open(p)
 }
 function route(){
   if(!location.hash.startsWith('#product/')){if(selected)viewer.close();return}
   const item=index.get(location.hash.slice(9))
   if(item)open(item)
   else{
     if(selected)viewer.close()
     history.replaceState(null,'','#catalog')
     $('sh-alert').hidden=false
     $('sh-alert').textContent='Эта позиция сейчас недоступна. Посмотрите другие товары.'
     section.scrollIntoView({behavior:'instant'})
   }
 }
 $('shop-title').textContent=config.title
 $('shop-intro').textContent=config.intro
 for(const [label,link] of [['Wildberries',config.wb],['Ozon',config.ozon]]){
   if(!link||!/^https:\/\/(?:[a-z0-9-]+\.)*(?:wildberries|ozon)\.ru\//i.test(link))continue
   const a=node('a','',label);a.href=link;a.rel='noopener noreferrer';a.target='_blank';a.append(icon('arr'));$('sh-links').append(a)
 }
 function showButton(p,button){
    const qty=cart.count(p.id)||0,available=remaining(p)
    button.classList.toggle('is-added',qty>0)
    button.disabled=available<1
    button.replaceChildren(icon('bag'),node('span','',!available?'Нет в наличии':qty?'В корзине · '+qty:'В корзину'))
    button.classList.toggle('has-qty',qty>0&&available>0)
    button.dataset.qty=qty
    button.ariaLabel=(!available?'Нет в наличии':qty?'Открыть корзину':'В корзину')+' · '+p.title
    button.title=button.ariaLabel
 }
 function reflect(){
    heart.setAttribute('aria-pressed',String(favOnly))
    const count=products.filter(p=>saved.has(p.id)).length
    $('favorite-dot').hidden=!count
    heart.setAttribute('aria-label','Избранное, '+count+' '+noun(count))
    for(const card of grid.children){
       const p=index.get(card.dataset.id)
       const fav=card.querySelector('.sh-heart')
       fav.setAttribute('aria-pressed',String(saved.has(p.id)))
       fav.ariaLabel=(saved.has(p.id)?'Убрать из избранного · ':'В избранное · ')+p.title
       showButton(p,card.querySelector('.sh-buy'))
       const availability=card.querySelector('.sh-left')
       availability.textContent=remaining(p)>0?'В наличии':'Нет в наличии'
       availability.classList.toggle('sold',!remaining(p))
    }
 }
 function card(p,i){
   const tile=node('article','sh-card');tile.dataset.id=p.id
   tile.style.setProperty('--delay',Math.min(i%8,5)*48+'ms')
   const a=node('a','sh-link');a.href='#product/'+p.id
   const pic=node('div','sh-pic')
   if(p.image){
     const img=photo(p);if(i<4)img.loading='eager'
     if(/\/item-(268-3|499-3|402-2|249-2|86-2)\.webp$/.test(p.image)){
       const soft=img.cloneNode();soft.className='sh-soft';pic.classList.add('sh-full-frame');pic.append(soft)
     }
     pic.append(img)
   }else pic.append(icon('box'))
   const discount=p.oldPrice>p.price?Math.floor(100*(p.oldPrice-p.price)/p.oldPrice):0
   if(p.images?.[0]&&p.images[0]!==p.image){
     const preview=photo({image:p.images[0]});preview.classList.add('sh-alt')
     preview.onerror=()=>preview.remove()
     preview.onload=()=>pic.classList.add('has-alternate')
     if(matchMedia('(hover:hover)').matches)pic.append(preview)
   }
   if(discount)pic.append(node('span','sh-badge','−'+discount+'%'))
   const fav=node('button','sh-heart');fav.type='button';fav.append(icon('heart'))
   fav.onclick=()=>favorites.toggle(p.id)
   const head=node('div','sh-name');head.append(node('h3','',p.title))
   a.append(pic,head)
   a.onclick=e=>{if(e.ctrlKey||e.shiftKey||e.metaKey||e.altKey)return;e.preventDefault();open(p)}
   const price=node('div','sh-price')
   price.append(node('strong','',money(p.price)))
   if(p.oldPrice>p.price)price.append(node('s','',money(p.oldPrice)))
   const foot=node('div','sh-foot'),buy=node('button','sh-buy')
   buy.type='button'
   buy.onclick=()=>{
      if(cart.count(p.id)){cart.open();return}
      if(cart.add(p.id,1)){animateBuy(buy);$('sh-results').textContent='В корзине · '+p.title}
   }
   const ratings=node('button','sh-score');ratings.type='button';ratings.dataset.ratingFor=p.id
   ratings.title='Оценки и отзывы · '+p.title
   ratings.onclick=()=>{open(p);requestAnimationFrame(()=>document.querySelector('dialog[open] .pv-rating')?.click())}
   foot.append(ratings,node('span','sh-left'))
   const cost=node('div','sh-cost');cost.append(price,buy)
   tile.append(a,fav,foot,cost)
   return tile
 }
 function clear(){
   if(favOnly&&!home)history.replaceState(null,'',catalog)
   favOnly=false;category='';search.value='';stock.checked=false;sort.value='top'
   $('sh-alert').hidden=true
 }
 function list(append=false){
   const terms=search.value.trim().split(/\s+/).map(norm).filter(Boolean)
   matched=products.filter(p=>(!favOnly||saved.has(p.id))&&(!category||p.category===category)&&(!stock.checked||remaining(p)>0)&&terms.every(word=>searchText.get(p.id).includes(word)))
   matched.sort((a,b)=>sort.value==='low'?a.price-b.price:sort.value==='high'?b.price-a.price:sort.value==='name'?a.title.localeCompare(b.title,'ru'):Number(b.featured)-Number(a.featured))
   for(const b of cats.children)b.setAttribute('aria-pressed',String(b.value===category))
   $('shop-title').textContent=favOnly?'Избранное':home&&config.title==='Каталог товаров'?'Готовые изделия':config.title
   $('sh-num').textContent=String(matched.length)
   $('sh-results').textContent=matched.length+' '+noun(matched.length)
   if(!append){grid.replaceChildren();limit=home?Math.min(matched.length,12):12}
   const begin=grid.childElementCount
   grid.append(...matched.slice(begin,limit).map((p,i)=>card(p,i+begin)))
   reflect()
   mountRatingBadges(grid)
   if(shelf)shelf()
   more.hidden=home||matched.length<=limit
   more.textContent='Показать ещё '+Math.min(12,Math.max(0,matched.length-limit))
   empty.hidden=!!matched.length
   if(!matched.length){
     empty.querySelector('h3').textContent=!products.length?'Каталог обновляется':favOnly?'Здесь пока пусто':'Ничего не нашлось'
     empty.querySelector('p').textContent=!products.length?'Спросите у мастерской о наличии нужной детали.':favOnly?'Отметьте понравившиеся товары сердечком или измените фильтры.':'Попробуйте другое название или артикул.'
     const b=empty.querySelector('button');b.textContent=!products.length?'Контакты':favOnly?'Все товары':'Сбросить фильтры'
   }
   if(favOnly){
     $('sh-alert').replaceChildren()
     const b=node('button','sh-all','← Все товары');b.onclick=()=>{clear();list()};$('sh-alert').append(b);$('sh-alert').hidden=false
   }else $('sh-alert').hidden=true
 }
 for(const entry of ['',...categories]){
   const b=node('button','sh-tab',entry||'Все товары');b.type='button';b.value=entry;b.onclick=()=>{category=entry;list()};cats.append(b)
 }
 empty.querySelector('button').onclick=()=>{if(!products.length){location.href='./'+(demo?'?demo=1':'')+'#contacts';return}clear();list();search.focus({preventScroll:true})}
 more.onclick=()=>{const begin=grid.childElementCount;limit+=12;list(true);grid.children[begin]?.querySelector('a').focus({preventScroll:true})}
 search.oninput=()=>list();stock.onchange=sort.onchange=()=>list()
 heart.onclick=()=>{
   if(home){location.href=goFavorites;return}
   const next=!favOnly;clear();favOnly=next
   if(next)history.replaceState(null,'',goFavorites)
   list();section.scrollIntoView()
 }
 for(const link of document.querySelectorAll('a[href="#catalog"]'))link.addEventListener('click',()=>{if(favOnly){clear();list()}})
 window.addEventListener('shop:cart',reflect)
 window.addEventListener('pageshow',e=>{
   if(!e.persisted)return
   saved=readFavorites()
   window.dispatchEvent(new StorageEvent('storage',{key:null}))
 })
 window.addEventListener('shop:orders',()=>stock.checked?list():reflect())
 window.addEventListener('shop:favorites',()=>favOnly?list():reflect())
 window.addEventListener('storage',e=>{
   if(e.key!==favoriteKey&&e.key!==null)return
   saved=readFavorites()
   window.dispatchEvent(new Event('shop:favorites'))
 })
 window.addEventListener('hashchange',route)
 list();route()
}
