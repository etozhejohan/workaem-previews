import {mountParcel} from './parcel.js'

const format=new Intl.NumberFormat('ru-RU')
const rub=value=>format.format(value)+' ₽'
const tastes=[
  {label:'Сюрприз', match:()=>true},
  ...[["К столу","пиал|тарел|круж|блюд|боул|стакан|посуда"],["Для уюта","свеч|саше|подвес|обвес|интерьер|декор"]].map(([label,pattern])=>({label,match:name=>new RegExp(pattern,'i').test(name)}))
]

// Only catalog items with exact prices are eligible. Bound the combination search
// for large catalogs, keeping inexpensive additions as well as featured pieces.
export function suggestions(products,limit,taste=0){
  const pool=products.filter(p=>p.visible && !p.priceFrom && p.price>0 && p.price<=limit)
    .map(p=>({p,match:Number(tastes[taste].match(p.category+' '+p.title))}))
    .sort((a,b)=>b.match-a.match || b.p.price-a.p.price)
  const choices=pool.length<=42 ? pool : [...new Set([
    ...pool.slice(0,14),...pool.filter(v=>v.p.price<=limit*.67).slice(0,12),
    ...pool.filter(v=>v.p.price<=limit*.36).slice(0,8),
    ...pool.slice().sort((a,b)=>a.p.price-b.p.price).slice(0,8)
  ])]
  const results=[]
  function build(start,list,sum,hits) {
    for(let i=start;i<choices.length;i++){
      const {p,match}=choices[i], total=sum+p.price
      if(total>limit)continue
      const items=[...list,p]
      const variety=new Set(items.map(item=>item.category)).size
      const score=(hits+match)/items.length*.65+total/limit*.75+variety*.08+(items.length>1 ? .42 : 0)
      results.push({items,total,score})
      if(items.length<3)build(i+1,items,total,hits+match)
    }
  }
  build(0,[],0,0)
  results.sort((a,b)=>b.score-a.score)
  // Rotate the leading piece before showing similar combinations.
  const seen=new Set(), different=[], rest=[]
  for(const entry of results){
    const id=entry.items[0].id
    if(seen.has(id))rest.push(entry)
    else {different.push(entry);seen.add(id)}
  }
  return different.concat(rest).slice(0,24)
}

const envelope=`<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="m3 6 9 7 9-7M3 18l6-6m12 6-6-6"/></svg>`
const arrow=`<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h17m-6-6 6 6-6 6"/></svg>`
const repeat=`<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10a8.5 8.5 0 1 0-.8 6M20 4v6h-6"/></svg>`
const winter=()=>document.documentElement.classList.contains('winter')
function greeting(brand,show,icon) {
  let theme=winter()?'winter':'sunset', revision=0
  show('greeting',`<div class="paperForm">
    <h2>Открытка из Саратова</h2>
    <div class="paperPreview" id="cardPreview" aria-busy="true"><span>Готовим открытку…</span></div>
    <div class="giftSwitch" role="group" aria-label="Оформление открытки">
      <button data-theme="sunset" aria-pressed="${theme==='sunset'}">Закат</button>
      <button data-theme="winter" aria-pressed="${theme==='winter'}">${icon('flake')}Зима</button>
    </div>
    <label>Кому<input id="cardName" maxlength="24" autocomplete="off" placeholder="Например, маме" spellcheck="false"></label>
    <label>Ваше пожелание<textarea id="cardWish" rows="2" maxlength="90" autocomplete="off" spellcheck="false">Пусть даже за тысячи километров ты чувствуешь моё тепло!</textarea></label>
    <div class="paperBottom"><button class="pill dark" id="saveCard" disabled>Скачать PNG ${arrow}</button>
    <p>Имя и пожелание остаются на вашем устройстве.</p></div>
    <p class="paperError" role="status"></p></div>`)
  const node=document.querySelector('.paperForm')
  const preview=node.querySelector('#cardPreview'),save=node.querySelector('#saveCard')
  const status=node.querySelector('.paperError')
  let timer
  function redraw(){
    const token=++revision
    clearTimeout(timer)
    save.disabled=true
    status.textContent=''
    preview.setAttribute('aria-busy','true')
    timer=setTimeout(async()=>{
      if(!node.isConnected || token!==revision)return
      try{
        const {makePostcard}=await import('./postcard.js')
        const canvas=await makePostcard({recipient:node.querySelector('#cardName').value,message:node.querySelector('#cardWish').value,theme,brand})
        if(token!==revision || !node.isConnected)return
        canvas.setAttribute('role','img')
        canvas.setAttribute('aria-label','Вид открытки с вашими пожеланиями')
        preview.replaceChildren(canvas)
        save.disabled=false
      }catch{
        if(token!==revision)return
        preview.textContent='Не удалось создать открытку.'
        status.textContent='Проверьте соединение и выберите оформление ещё раз.'
      }finally{
        if(token===revision)preview.setAttribute('aria-busy','false')
      }
    },75)
  }
  for(const button of node.querySelectorAll('[data-theme]')){
    button.onclick=()=>{
      theme=button.dataset.theme
      for(const b of node.querySelectorAll('[data-theme]'))b.setAttribute('aria-pressed',String(b===button))
      redraw()
    }
  }
  node.oninput=redraw
  save.onclick=()=>{
    const canvas=preview.querySelector('canvas'), token=revision
    if(!canvas||save.disabled)return
    save.disabled=true
    canvas.toBlob(blob=>{
      if(!node.isConnected||revision!==token)return
      save.disabled=false
      if(!blob){status.textContent='Не удалось сохранить открытку. Попробуйте ещё раз.';return}
      const url=URL.createObjectURL(blob)
      const link=document.createElement('a')
      link.href=url
      link.download='Осязание — Открытка из Саратова.png'
      node.append(link)
      link.click()
      link.remove()
      setTimeout(()=>URL.revokeObjectURL(url),60000)
    },'image/png')
  }
  redraw()
}

export function initGifts(section,{site,products},{show,esc,icon,addBundle}){
  let limit=3000,taste=0,options=[],cursor=0
  const exact=products.filter(p=>p.visible&&p.price>0&&!p.priceFrom)
  const lowest=Math.min(...exact.map(item=>item.price))
  const prices=[1500,3000,4500,6000]
  const max=Math.max(...prices,Math.ceil(Math.max(0,...exact.map(item=>item.price))*1.5/500)*500)
  section.innerHTML=`<div class="wrap giftScene">
    <div class="giftHead">
      <p class="eyebrow"><span class="sun" aria-hidden="true"></span>Из мастерской с теплом</p>
      <h2 id="giftTitle">Соберите <em>подарок</em></h2>
    </div>
    <div class="giftVisual">
      <div class="giftSun" aria-hidden="true"></div>
      <div class="giftStars" aria-hidden="true"><i>✦</i><i>✦</i><i>✧</i><i>✧</i></div>
      <div id="parcelHost" role="button" tabindex="0" aria-label="Открыть коробку и подобрать подарок"></div>
    </div>
    <div class="giftDetail">
      <div id="giftConfig">
        <div class="giftPrice"><label for="giftBudget">Бюджет до</label><output for="giftBudget" id="giftLimit"></output></div>
        <input id="giftBudget" type="range" min="250" max="${max}" value="2000" step="50">
        <div class="giftQuick" role="group" aria-label="Быстрый выбор бюджета">${prices.map(p=>`<button data-price="${p}">${rub(p)}</button>`).join('')}</div>
        <p class="giftLabel" id="tasteTitle">Что подарим?</p>
        <div class="giftSwitch" role="group" aria-labelledby="tasteTitle">${tastes.map((t,i)=>`<button data-taste="${i}" aria-pressed="${i===0}">${t.label}</button>`).join('')}</div>
        <button id="findGift" class="pill primary">${icon('gift')}Подобрать набор</button>
      </div>
      <div id="giftResult" hidden></div>
    </div>
    <button id="writeCard" class="letterLink">${envelope}<span>Подписать открытку</span>${arrow}</button>
    <span class="giftAnnounce" role="status"></span>
  </div>`
  const $=s=>section.querySelector(s)
  const config=$('#giftConfig'), result=$('#giftResult'),slider=$('#giftBudget')
  const host=$('#parcelHost'),parcel=mountParcel(host)
  host.onclick=()=>{
    if(!exact.length)$('#writeCard').click()
    else if(!config.hidden)$('#findGift').click()
    else ($('#anotherGift')||$('#editGift')).click()
  }
  host.onkeydown=event=>{
    if(event.key==='Enter'||event.key===' '){
      event.preventDefault()
      if(!event.repeat)host.click()
    }
  }
  if('IntersectionObserver' in window&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    const reveal=new IntersectionObserver(([entry])=>{
      if(!entry.isIntersecting)return
      reveal.disconnect()
      host.animate([{transform:'translateY(25px) rotate(-6deg) scale(.8)',opacity:.1},
        {transform:'translateY(-7px) rotate(2deg) scale(1.035)',opacity:1,offset:.66},
        {transform:'none',opacity:1}],{duration:940,easing:'cubic-bezier(.17,.72,.24,1)'})
    },{threshold:.16})
    reveal.observe(host)
  }
  const status=$('.giftAnnounce')
  $('#writeCard').onclick=()=>greeting(site.name,show,icon)
  function budget(value){
    limit=Number(value)
    slider.value=String(limit)
    slider.style.setProperty('--pos',(limit-250)/(max-250)*100+'%')
    slider.setAttribute('aria-valuetext',rub(limit))
    $('#giftLimit').textContent=rub(limit)
    for(const b of section.querySelectorAll('[data-price]'))b.setAttribute('aria-pressed',String(Number(b.dataset.price)===limit))
  }
  slider.oninput=()=>budget(slider.value)
  for(const b of section.querySelectorAll('[data-price]'))b.onclick=()=>budget(b.dataset.price)
  for(const b of section.querySelectorAll('[data-taste]'))b.onclick=()=>{
    taste=Number(b.dataset.taste)
    for(const other of section.querySelectorAll('[data-taste]'))other.setAttribute('aria-pressed',String(other===b))
  }
  function showOption(again=false){
    const current=options[cursor]
    const note=exact.length?'В этом бюджете пока нет подходящих работ. Ближайшая цена — '+rub(lowest)+'.':'Сейчас цены на работы уточняются в мастерской.'
    config.hidden=true
    result.hidden=false
    section.classList.add('unwrapped')
    if(current)parcel.open(current.items.map(i=>i.image))
    result.innerHTML=`<div class="giftCaption"><span>${current?'Ваш подарок до '+rub(limit):'Подбор подарка'}</span><button id="editGift">Изменить</button></div>
      ${current?`<ul class="giftRows">${current.items.map((p,i)=>`<li style="--i:${i}"><span>${esc(p.title)}</span><strong>${rub(p.price)}</strong></li>`).join('')}</ul>
        <p class="giftNote">Предварительно, без доставки. Наличие уточнит Софья.</p>
        <div class="giftButtons"><button id="addBundle" class="pill dark">${icon('bag')}В корзину · ${rub(current.total)}</button>
        ${options.length>1?`<button class="nextGift" id="anotherGift">${repeat}Ещё вариант</button>`:''}</div>`:`<p class="giftEmpty">${note}</p><a class="pill dark" target="_blank" rel="noopener noreferrer" href="https://t.me/${encodeURIComponent(site.telegram)}">${icon('tg')}Спросить у Софьи</a>`}`
    status.textContent=current?current.items.map(p=>p.title).join(', ')+'. Итого '+rub(current.total):note
    host.setAttribute('aria-label',$('#anotherGift')?'Показать другой подарок':'Изменить параметры подбора')
    $('#editGift').onclick=()=>{
      result.hidden=true
      config.hidden=false
      host.setAttribute('aria-label','Открыть коробку и подобрать подарок')
      section.classList.remove('unwrapped')
      parcel.reset()
      status.textContent=''
      slider.focus({preventScroll:true})
    }
    if(current)$('#addBundle').onclick=()=>addBundle(current.items)
    if($('#anotherGift'))$('#anotherGift').onclick=()=>{
      cursor=(cursor+1)%options.length
      showOption(true)
    }
    $(again?'#anotherGift':current?'#addBundle':'#editGift').focus({preventScroll:true})
    const rect=$('.giftVisual').getBoundingClientRect()
    if(rect.top<0&&rect.bottom<innerHeight*.45) $('.giftVisual').scrollIntoView({block:'start'})
  }
  $('#findGift').onclick=()=>{
    options=suggestions(products,limit,taste)
    cursor=0
    showOption()
  }
  budget(limit)
  if(!exact.length){
    host.setAttribute('aria-label','Подписать открытку')
    $('#giftTitle').textContent='Открытка из Саратова'
    config.innerHTML='<p class="giftEmpty">Напишите несколько тёплых слов близким и сохраните открытку на память.</p>'
  }
}
