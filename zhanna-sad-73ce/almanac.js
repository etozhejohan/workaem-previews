// Secondary scenes: changing courses, local club clock, and a travelling sprig.
import {mediaURL} from './sections.js?v=14b3ebe2ad40'
const $=id=>document.getElementById(id)
const motion=matchMedia('(prefers-reduced-motion: reduce)')
const by=s=>document.querySelector(s)
let disposeDishes, disposeAlmanac
const twodigits=n=>String(n).padStart(2,'0')
const previews = new Map(['hero','second','third'].map(name=>['img/'+name+'.webp','img/'+name+'-thumb.webp']))

// The ingredient field may contain only the three markers visible on the plate.
// Include the preparation text too, rather than claiming this is a complete shopping list.
export function offerIngredients(ingredients){
  const recipe=by('#modal-body .recipe')
  if(!recipe || !ingredients.length || recipe.querySelector('.recipe-save'))return
  const heading=recipe.querySelector('h2')
  const steps=recipe.querySelector('p:not(.ingredient-list)')?.textContent.trim()
  const text=[heading.textContent,ingredients.map(x=>'• '+x).join('\n'),steps].filter(Boolean).join('\n\n')
  const row=document.createElement('div')
  row.className='recipe-save'
  const button=document.createElement('button')
  button.type='button'
  const label=steps?'Скопировать рецепт':'Скопировать список'
  button.innerHTML='<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15 5V4a1 1 0 0 0-1-1H5a2 2 0 0 0-2 2v9a1 1 0 0 0 1 1h1"/></svg><span></span>'
  const caption=button.lastElementChild
  caption.textContent=label
  const done=document.createElement('span')
  done.className='copy-result'
  done.setAttribute('aria-hidden','true')
  done.textContent='✓ Скопировано'
  button.append(done)
  button.setAttribute('aria-label',label)
  const feedback=document.createElement('span')
  feedback.setAttribute('role','status')
  feedback.className='visually-hidden'
  row.append(button,feedback)
  heading.parentElement.append(row)
  let manual, pending=false, reset=0
  function selectText(){
    manual.focus()
    manual.select()
    manual.setSelectionRange(0,text.length)
  }
  button.onclick=async()=>{
    if(pending)return
    if(manual)return selectText()
    clearTimeout(reset)
    button.classList.remove('is-copied')
    feedback.textContent=''
    pending=true
    try{
      await navigator.clipboard.writeText(text)
      if(!button.isConnected)return
      button.classList.add('is-copied')
      feedback.textContent='Скопировано'
      reset=setTimeout(()=>{
        feedback.textContent=''
        button.classList.remove('is-copied')
      },1800)
    } catch {
      if(!button.isConnected)return
      manual=document.createElement('textarea')
      manual.rows=5
      manual.readOnly=true
      manual.setAttribute('aria-label','Текст для копирования')
      manual.value=text
      row.append(manual)
      feedback.className=''
      feedback.textContent='Скопируйте выделенный текст вручную.'
      caption.textContent='Выделить текст'
      button.setAttribute('aria-label',caption.textContent)
      selectText()
    } finally {pending=false}
  }
}

export function setupDishes(meals,go){
  disposeDishes?.()
  const abort=new AbortController(), options={signal:abort.signal}
  const book=$('recipes'),thumbs=$('courses'),toggle=$('cycle')
  thumbs.replaceChildren()
  let inView=false, timeout=0, paused=motion.matches || meals.length<2, alive=true
  const stop=()=>{clearTimeout(timeout);timeout=0;book.classList.remove('counting')}
  const run=()=>{
    stop()
    if(alive && !paused && meals.length>1 && inView && !document.hidden && !by('dialog[open]')){
      book.classList.add('counting')
      timeout=setTimeout(()=>{if(!by('dialog[open]'))go(1);run()},6900)
    }
  }
  function pause(value){
    paused=value || meals.length<2
    $('dish-name').setAttribute('aria-live',paused?'polite':'off')
    toggle.setAttribute('aria-label',paused?'Включить смену блюд':'Остановить смену блюд')
    toggle.classList.toggle('paused',paused)
    run()
  }
  $('recipe-rack').hidden=meals.length<2
  for(const [j,m] of meals.entries()){
    const btn=document.createElement('button')
    btn.type='button'
    btn.setAttribute('aria-label',m.name)
    btn.title=m.name
    btn.dataset.course=j
    btn.setAttribute('aria-pressed',String(j===0))
    const pic=new Image()
    pic.alt=''
    pic.loading='lazy'
    pic.decoding='async'
    pic.src=previews.get(m.image) || mediaURL(m.image)
    pic.onerror=()=>{
      pic.replaceWith(document.createTextNode(twodigits(j+1)))
    }
    btn.append(pic)
    btn.onclick=()=>{
      const active=Number(thumbs.querySelector('[aria-pressed="true"]')?.dataset.course || 0)
      if(active!==j)go(j-active)
    }
    thumbs.append(btn)
  }
  function manual(e){if(!e.target.closest('#cycle') && !paused)pause(true)}
  toggle.onclick=()=>pause(!paused)
  // A vertical page scroll across the plate is not a request to pause the carousel.
  let finger
  $('plate').addEventListener('touchstart',e=>{finger=e.touches.length===1?e.touches[0]:null},{...options,passive:true})
  $('plate').addEventListener('touchend',e=>{
    if(!finger)return
    const dx=e.changedTouches[0].clientX-finger.clientX,dy=e.changedTouches[0].clientY-finger.clientY
    if(Math.abs(dx)>50 && Math.abs(dx)>Math.abs(dy)*1.6)pause(true)
    finger=null
  },{...options,passive:true})
  $('plate').addEventListener('touchcancel',()=>{finger=null},options)
  thumbs.addEventListener('keydown',e=>{
    const btn=e.target.closest('button')
    if(!btn||e.ctrlKey||e.altKey||e.metaKey)return
    const i=Number(btn.dataset.course), n=meals.length
    const dest={Home:0,End:n-1,ArrowLeft:(i+n-1)%n,ArrowRight:(i+1)%n}[e.key]
    if(!Number.isInteger(dest))return
    e.preventDefault()
    thumbs.children[dest].focus({preventScroll:true})
    thumbs.children[dest].click()
  },options)
  book.addEventListener('focusin',manual,options)
  book.addEventListener('click',manual,options)
  document.addEventListener('visibilitychange',run,options)
  $('popup').addEventListener('beforetoggle',e=>{if(e.newState==='open')stop()},options)
  $('popup').addEventListener('close',run,options)
  motion.addEventListener('change',()=>pause(motion.matches),options)
  const watch=new IntersectionObserver(([entry])=>{
    if(!alive)return
    inView=entry.isIntersecting && entry.intersectionRatio>=.15
    run()
  },{threshold:.15})
  watch.observe($('plate'))
  pause(paused)
  disposeDishes=()=>{alive=false;watch.disconnect();abort.abort();stop()}
}

export function noteDish(current,list){
  const element=$('courses').children[current]
  $('recipes').dataset.course=current%3
  for(const btn of $('courses').children)btn.setAttribute('aria-pressed',String(btn===element))
  if(element && $('courses').scrollWidth>$('courses').clientWidth){
    const rack=$('courses')
    rack.scrollTo({left:element.offsetLeft+(element.offsetWidth-rack.clientWidth)/2,behavior:motion.matches?'instant':'smooth'})
  }
  $('course-count').textContent=twodigits(current+1)+' / '+twodigits(list.length)
  if(motion.matches)return
  const sprig=by('.menu-sprig')
  sprig?.animate([{opacity:0,translate:'-14% 10%',rotate:'-16deg'},{opacity:1,translate:'0 0',rotate:'0deg'}],{duration:940,easing:'cubic-bezier(.16,.88,.25,1)'})
}

export function almanac(){
  disposeAlmanac?.()
  const scope=new AbortController(), options={signal:scope.signal}
  const time=by('#events .timezone')
  const localTime=new Intl.DateTimeFormat('ru-RU',{timeZone:'Asia/Novokuznetsk',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'})
  time.innerHTML='<span class="time-face" aria-hidden="true"><i></i><i></i><b></b></span><span>В Кемерове <time></time></span>'
  const dial=time.querySelector('.time-face')
  const display=time.querySelector('time')
  function clock(){
    const hhmmss=localTime.format(new Date())
    const [hour,min,sec]=hhmmss.split(':').map(Number)
    if(display.textContent!==hhmmss.slice(0,5)){
      display.textContent=hhmmss.slice(0,5)
      dial.style.setProperty('--hour',(30*hour+.5*min)+'deg')
      dial.style.setProperty('--min',(6*min)+'deg')
    }
    if(!motion.matches)dial.style.setProperty('--second',(6*sec)+'deg')
  }
  let timer=0,visible=false
  function active(){
    clearTimeout(timer)
    if(scope.signal.aborted || document.hidden || !visible)return
    clock()
    const quantum=motion.matches?60000:1000
    timer=setTimeout(active,quantum-Date.now()%quantum+5)
  }
  const clockObserver=new IntersectionObserver(([e])=>{visible=e.isIntersecting;active()})
  clockObserver.observe(time)
  document.addEventListener('visibilitychange',active,options)
  motion.addEventListener('change',active,options)
  clock()
  const footer=$('contacts'),cook=$('recipes')
  const meter=document.createElement('div')
  meter.className='page-line'
  meter.setAttribute('aria-hidden','true')
  document.body.append(meter)
  const moving=new Set()
  const track=new IntersectionObserver(entries=>{
    for(const entry of entries)if(entry.isIntersecting)moving.add(entry.target);else moving.delete(entry.target)
    request()
  })
  for(const node of [cook,footer])track.observe(node)
  let frame=0
  function paint(){
    frame=0
    const h=innerHeight
    const scroll=scrollY,remaining=document.documentElement.scrollHeight-h
    const updates=[]
    if(!motion.matches)for(const node of moving){
      const box=node.getBoundingClientRect()
      if(box.bottom<0 || box.top>h) continue
      const t=(h-box.top)/(h+box.height)
      updates.push([node,String(t-.5)])
    }
    meter.style.transform='scaleX('+Math.min(1,Math.max(0,scroll/Math.max(1,remaining)))+')'
    for(const [node,value] of updates)node.style.setProperty('--travel',value)
  }
  function request(){if(!frame&&!scope.signal.aborted)frame=requestAnimationFrame(paint)}
  addEventListener('scroll',request,{...options,passive:true})
  addEventListener('resize',request,options)
  motion.addEventListener('change',request,options)
  const reflow=new ResizeObserver(request)
  reflow.observe(document.body)
  request()
  const play=new IntersectionObserver(entries=>{
    for(const e of entries) if(e.isIntersecting){
      e.target.classList.add('on-stage')
      play.unobserve(e.target)
    }
  },{rootMargin:'0px 0px -12% 0px'})
  for(const pane of [footer,$('events'),cook])play.observe(pane)
  disposeAlmanac=()=>{
    scope.abort()
    for(const observer of [clockObserver,track,reflow,play])observer.disconnect()
    clearTimeout(timer)
    cancelAnimationFrame(frame)
    meter.remove()
  }
}

