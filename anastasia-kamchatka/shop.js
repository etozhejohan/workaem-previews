import {initShelf,flyToCart} from './motion.js'
const fmt=new Intl.NumberFormat('ru-RU')
const amount=n=>fmt.format(n)+' ₽'
const price=p=>p.price?(p.priceFrom?'от ':'')+amount(p.price):'Цена по запросу'
const key='atelier-bag-v1:'+new URL('./',location.href).pathname
export function shop({products,site},{$,esc,icon,show,modal}){
  const catalog=$('#items'),filters=$('#filters'),more=$('#more'),bag=$('#openCart')
  const shelf=initShelf(catalog,filters)
  const cart=new Map()
  const floating=document.createElement('button')
  floating.className='floatingCart'
  floating.hidden=true
  floating.onclick=basket
  document.body.append(floating)
  let pastHeader=false,nearCatalog=false
  function updateFloating(){
    floating.hidden=!pastHeader||!cart.size||!nearCatalog
    floating.innerHTML=icon('bag')+'<span>'+quantity()+'</span>'
    floating.setAttribute('aria-label','Перейти в корзину, товаров '+quantity())
  }
  if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>{
    pastHeader=entry.boundingClientRect.bottom<0
    updateFloating()
  }).observe($('.topbar'))
  if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>{
    nearCatalog=entry.isIntersecting
    updateFloating()
  },{rootMargin:'-100px 0px 0px 0px'}).observe($('#catalog'))
  try {
    const saved=JSON.parse(localStorage.getItem(key))
    for(const p of products){
      const qty=saved?.[p.id]
      if(Number.isInteger(qty)&&qty>0&&qty<=99)cart.set(p.id,qty)
    }
  } catch {}
  const chosen=()=>products.filter(p=>cart.has(p.id))
  const quantity=()=>[...cart.values()].reduce((a,b)=>a+b,0)
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  let filter='',limit=8,timer
  const talk=message=>'https://t.me/'+encodeURIComponent(site.telegram)+'?text='+encodeURIComponent(message)
  const card=p=>catalog.querySelector(`[data-add="${CSS.escape(p.id)}"]`)
  function sync(){
    const n=quantity()
    $('#count').hidden=n===0
    $('#count').textContent=n>99?'99+':n
    bag.setAttribute('aria-label','Корзина, товаров '+n)
    updateFloating()
    for(const p of products){
      const button=card(p)
      if(!button)continue
      button.classList.toggle('added',cart.has(p.id))
      button.innerHTML=cart.has(p.id)?icon('bag'):icon('plus')
      button.setAttribute('aria-label',(cart.has(p.id)?'Открыть корзину, добавлено — ':'Добавить в корзину — ')+p.title)
    }
  }
  function change(p,by){
    const qty=(cart.get(p.id)||0)+by
    if(qty<=0)cart.delete(p.id)
    else cart.set(p.id,Math.min(qty,99))
    try{localStorage.setItem(key,JSON.stringify(Object.fromEntries(cart)))}catch{}
    sync()
    if(!reduced.matches)bag.animate([{transform:'scale(1)'},{transform:'scale(1.3) rotate(-8deg)'},{transform:'scale(1)'}],350)
  }
  function add(p){
    if(cart.has(p.id))return basket()
    change(p,1)
    const toast=$('.toast')
    clearTimeout(timer)
    toast.innerHTML=`${icon('bag')}<span>В корзине</span><button>Открыть</button>`
    toast.classList.add('on')
    flyToCart(card(p)?.closest('.product')?.querySelector('img'),toast.querySelector('svg'))
    toast.querySelector('button').onclick=basket
    timer=setTimeout(()=>toast.classList.remove('on'),3600)
  }
  function product(p){
    const cert=/^https:\/\//i.test(p.certificate)?`<a class="doclink" target="_blank" rel="noopener noreferrer" href="${esc(p.certificate)}">Документ о соответствии</a>`:''
    show('productView',`<img class="bigPhoto" src="${esc(p.image)}" alt="${esc(p.title)}">
      <div class="detailInfo"><span class="kicker">${esc(p.category)}</span><h2>${esc(p.title)}</h2>
      <strong>${price(p)}</strong><p>${esc(p.description)}</p>${p.details?`<p class="small">${esc(p.details)}</p>`:''}${cert}
      <button class="pill dark" id="fromItem">${icon('bag')}${cart.has(p.id)?'Открыть корзину':'Добавить в корзину'}</button>
      <a class="ask" target="_blank" rel="noopener noreferrer" href="${esc(talk('Здравствуйте! Подскажите, пожалуйста, есть ли сейчас в мастерской «'+p.title+'» и сколько стоит эта работа?'))}">Спросить у Анастасии</a></div>`)
    $('#fromItem').onclick=()=>{if(!cart.has(p.id))change(p,1);basket()}
  }
  function render(start=0){
    const list=filter?products.filter(p=>p.category===filter):products
    const old=shelf.before()
    for(const b of filters.children)b.setAttribute('aria-pressed',String(b.value===filter))
    if(!start)catalog.replaceChildren()
    catalog.insertAdjacentHTML('beforeend',list.slice(start,limit).map(p=>`<article class="product">
      <button class="detail" data-id="${esc(p.id)}"><span class="pic"><img src="${esc(p.image)}" alt="" loading="lazy" decoding="async"></span><strong>${esc(p.title)}</strong><span class="cost">${price(p)}</span></button>
      <button class="add" data-add="${esc(p.id)}"></button></article>`).join(''))
    more.hidden=list.length<=limit
    sync()
    shelf.present(old,start)
  }
  for(const category of ['',...new Set(products.map(p=>p.category))]){
    const b=document.createElement('button')
    b.value=category;b.textContent=category||'Все'
    b.addEventListener('click',()=>{if(filter!==category){filter=category;limit=8;render()}})
    filters.append(b)
  }
  more.onclick=()=>{const old=limit;limit+=8;render(old);catalog.children[old]?.querySelector('button').focus({preventScroll:true})}
  catalog.onclick=e=>{
    const button=e.target.closest('button')
    if(!button)return
    const item=products.find(p=>p.id===(button.dataset.id||button.dataset.add))
    if(item)button.dataset.add?add(item):product(item)
  }
  function basket(){
    $('.toast').classList.remove('on')
    const list=chosen()
    if(!list.length){
      show('basket',`<h2>Корзина</h2><div class="empty">${icon('gift')}<h3>Здесь пока пусто</h3><p>Выберите подарки из каталога, чтобы узнать общую стоимость.</p></div><a class="pill dark" href="#catalog">За подарками</a>`)
      $('#panel a').onclick=()=>modal.close()
      return
    }
    const rows=list.map((p,i)=>`<li>
      <img src="${esc(p.image)}" alt="">
      <div class="cartDesc"><h3>${esc(p.title)}</h3><p>${price(p)}</p><div class="stepper">
      <button data-index="${i}" data-change="-1" aria-label="Уменьшить количество «${esc(p.title)}»" ${cart.get(p.id)===1?'disabled':''}>−</button>
      <span>${cart.get(p.id)}</span>
      <button data-index="${i}" data-change="1" aria-label="Увеличить количество «${esc(p.title)}»" ${cart.get(p.id)===99?'disabled':''}>+</button></div></div>
      <button class="erase" data-index="${i}" data-change="-99" aria-label="Убрать «${esc(p.title)}»">${icon('cross')}</button>
      </li>`).join('')
    const total=list.reduce((sum,p)=>sum+p.price*cart.get(p.id),0)
    const unknown=list.some(p=>!p.price)
    const prefix=unknown||list.some(p=>p.priceFrom)?'от ':''
    const result=total?prefix+amount(total):'По запросу'
    const lines=list.map(p=>`• ${p.title} — ${cart.get(p.id)} шт.`).join('\n')
    const draft='Здравствуйте! Меня интересуют работы из мастерской:\n'+lines+'\nПодскажите, пожалуйста, что есть в наличии и сколько будет стоить весь набор?'
    const previous=modal.classList.contains('basket')&&modal.open?modal.scrollTop:0
    show('basket',`<h2>Корзина</h2><ul class="chosen">${rows}</ul>
      <div class="total"><span>Предварительно</span><strong>${result}</strong></div>
      <p class="small">${unknown?'Цена некоторых работ не указана. ':''}Наличие и полную стоимость подтвердит Анастасия. В Telegram откроется черновик сообщения.</p>
      <a class="pill primary" href="${esc(talk(draft))}" target="_blank" rel="noopener noreferrer">${icon('tg')}Обсудить в Telegram</a>
      <button class="ask" id="continue">Продолжить выбор</button>`)
    modal.scrollTop=previous
    $('#continue').onclick=()=>modal.close()
    $('.chosen').onclick=e=>{
      const b=e.target.closest('button')
      if(!b)return
      const {index,change:by}=b.dataset
      change(list[Number(index)],Number(by))
      basket()
      $('.chosen button[data-index="'+index+'"][data-change="'+by+'"]')?.focus({preventScroll:true})
    }
  }
  bag.onclick=basket
  render()
  return items=>{
    for(const item of items) change(item,1)
    basket()
  }
}
