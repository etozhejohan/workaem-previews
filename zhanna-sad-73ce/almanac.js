// Secondary scenes: changing courses, local club clock, and a travelling sprig.
import {mediaURL} from './sections.js?v=7fb2bab89922'
const $=id=>document.getElementById(id)
const motion=matchMedia('(prefers-reduced-motion: reduce)')
const by=s=>document.querySelector(s)
let disposeDishes
const twodigits=n=>String(n).padStart(2,'0')
export function setupDishes(meals,go){
  disposeDishes?.()
  const abort=new AbortController(), options={signal:abort.signal}
  const book=$('recipes'),thumbs=$('courses'),toggle=$('cycle')
  thumbs.replaceChildren()
  let inView=false, timeout=0, paused=motion.matches || meals.length<2
  const stop=()=>{clearTimeout(timeout);timeout=0;book.classList.remove('counting')}
  const run=()=>{
    stop()
    if(!paused && inView && !document.hidden && !by('dialog[open]')){
      book.classList.add('counting')
      timeout=setTimeout(()=>{if(!by('dialog[open]'))go(1);run()},6900)
    }
  }
  function pause(value){
    paused=value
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
    pic.src=mediaURL(m.image)
    btn.append(pic)
    btn.onclick=()=>{
      const active=Number(thumbs.querySelector('[aria-pressed="true"]')?.dataset.course || 0)
      if(active!==j)go(j-active)
    }
    thumbs.append(btn)
  }
  function manual(e){if(!e.target.closest('#cycle'))pause(true)}
  toggle.onclick=()=>pause(!paused)
  book.addEventListener('pointerdown',manual,{...options,passive:true})
  book.addEventListener('focusin',manual,options)
  book.addEventListener('click',manual,options)
  document.addEventListener('visibilitychange',run,options)
  motion.addEventListener('change',()=>pause(motion.matches),options)
  const watch=new IntersectionObserver(([entry])=>{
    inView=entry.isIntersecting
    run()
  },{rootMargin:'-23% 0px -23% 0px'})
  watch.observe(book)
  pause(paused)
  disposeDishes=()=>{watch.disconnect();abort.abort();stop()}
}

export function noteDish(current,list){
  const element=$('courses').children[current]
  $('recipes').dataset.course=current%3
  for(const btn of $('courses').children)btn.setAttribute('aria-pressed',String(btn===element))
  if(element && $('courses').scrollWidth>$('courses').clientWidth){
    $('courses').scrollTo({left:element.offsetLeft-30,behavior:motion.matches?'instant':'smooth'})
  }
  $('course-count').textContent=twodigits(current+1)+' / '+twodigits(list.length)
  if(motion.matches)return
  const sprig=by('.menu-sprig')
  sprig?.animate([{opacity:0,translate:'-14% 10%',rotate:'-16deg'},{opacity:1,translate:'0 0',rotate:'0deg'}],{duration:940,easing:'cubic-bezier(.16,.88,.25,1)'})
}

export function almanac(){
  const time=by('#events .timezone')
  const localTime=new Intl.DateTimeFormat('ru-RU',{timeZone:'Asia/Novokuznetsk',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'})
  time.innerHTML='<span class="time-face" aria-hidden="true"><i></i><i></i><b></b></span><span>В Кемерове <time></time></span>'
  const dial=time.querySelector('.time-face')
  function clock(){
    const hhmmss=localTime.format(new Date())
    const [hour,min,sec]=hhmmss.split(':').map(Number)
    const display=time.querySelector('time')
    display.textContent=hhmmss.slice(0,5)
    dial.style.setProperty('--hour',(30*hour+.5*min)+'deg')
    dial.style.setProperty('--min',(6*min)+'deg')
    dial.style.setProperty('--second',(6*sec)+'deg')
  }
  let timer=0,visible=false
  function active(){
    clearInterval(timer)
    clock()
    if(!document.hidden&&visible)timer=setInterval(clock,1000)
  }
  new IntersectionObserver(([e])=>{visible=e.isIntersecting;active()}).observe(time)
  document.addEventListener('visibilitychange',active)
  clock()
  const footer=$('contacts'),cook=$('recipes')
  const meter=document.createElement('div')
  meter.className='page-line'
  meter.setAttribute('aria-hidden','true')
  document.body.append(meter)
  let frame=0
  function paint(){
    frame=0
    const h=innerHeight
    const scroll=scrollY,remaining=document.documentElement.scrollHeight-h
    meter.style.transform='scaleX('+Math.min(1,Math.max(0,scroll/remaining))+')'
    if(motion.matches)return
    for(const node of [cook,footer]){
      const box=node.getBoundingClientRect()
      if(box.bottom<0 || box.top>h) continue
      const t=(h-box.top)/(h+box.height)
      node.style.setProperty('--travel',String(t-.5))
    }
  }
  function request(){if(!frame)frame=requestAnimationFrame(paint)}
  addEventListener('scroll',request,{passive:true})
  addEventListener('resize',request)
  request()
  const play=new IntersectionObserver(entries=>{
    for(const e of entries) if(e.isIntersecting){
      e.target.classList.add('on-stage')
      play.unobserve(e.target)
    }
  },{rootMargin:'0px 0px -12% 0px'})
  for(const pane of [footer,$('events'),cook])play.observe(pane)
}

