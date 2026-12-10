const outlineUrl = new URL('./assets/venza-scan.svg', import.meta.url).href
let nextId = 0

function element(tag, name, parent) {
  const node=document.createElement(tag)
  node.className='hm-'+name
  parent?.append(node)
  return node
}

export function mountHeroMotion(hero) {
  const stage=hero?.querySelector('.specimen-stage')
  const figure=stage?.closest('.specimen')
  const photo=stage?.querySelector('#hero-photo')
  if (!photo || figure.dataset.case!=='venza' || figure.hidden) return () => {}
  const events=new AbortController()
  const listen=(target,type,fn,opts={})=>target.addEventListener(type,fn,{...opts,signal:events.signal})
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const pass=element('div','pass',stage)
  pass.id='venza-comparison-'+ ++nextId
  pass.setAttribute('aria-hidden','true')
  pass.hidden=true
  element('div','register',pass)
  const blueprint=element('img','blueprint',pass)
  blueprint.alt=''
  blueprint.draggable=false
  blueprint.decoding='async'
  const sourceLabel=element('span','source',pass)
  sourceLabel.textContent='Контур по фотографии'
  const front=element('div','front',stage)
  front.hidden=true
  front.setAttribute('aria-hidden','true')
  const controls=element('div','controls')
  controls.setAttribute('role','group')
  controls.setAttribute('aria-label','Сравнение контура с фотографией')
  controls.hidden=true
  stage.after(controls)
  const scan=element('button','scan',controls)
  scan.type='button';scan.setAttribute('aria-controls',pass.id)
  const icon=element('i','scan-icon',scan)
  icon.setAttribute('aria-hidden','true')
  const action=element('span','action',scan)
  const compareGroup=element('div','compare-group',controls)
  const rangeStart=element('span','endpoint',compareGroup); rangeStart.textContent='Контур'
  const range=element('input','compare',compareGroup)
  range.type='range';range.min='0';range.max='100';range.value='100'
  range.setAttribute('aria-label','Доля фотографии при сравнении с контуром')
  range.setAttribute('aria-controls',pass.id)
  const rangeEnd=element('span','endpoint',compareGroup); rangeEnd.textContent='Фото'
  let frame=0, percent=100, seen=false, hasAsset=false, failed=false, loading=false
  let drag=null, currentView=null, entering=false
  const isPhoto=()=>!figure.hidden && figure.dataset.case==='venza' && (!figure.dataset.view || figure.dataset.view==='photo')
  const isVisible=(minimum=0)=>{
    const r=stage.getBoundingClientRect()
    const w=Math.min(r.right,innerWidth)-Math.max(r.left,0)
    const h=Math.min(r.bottom,innerHeight)-Math.max(r.top,0)
    return !document.hidden && w>0 && h>0 && w*h>=minimum*r.width*r.height
  }
  function align() {
    // Match the source image even when a responsive layout changes its framing.
    const picture=getComputedStyle(photo)
    blueprint.style.objectFit=picture.objectFit
    blueprint.style.objectPosition=picture.objectPosition
    blueprint.style.transform=picture.transform
    blueprint.style.transformOrigin=picture.transformOrigin
  }
  function setPercent(value) {
    percent=Math.max(0,Math.min(100,value))
    const position=percent.toFixed(3)+'%'
    pass.hidden=percent>=100
    pass.style.clipPath='inset(0 0 0 '+position+')'
    sourceLabel.hidden=percent>20
    front.hidden=percent<=0 || percent>=100
    front.style.transform='translateX('+position+')'
    const rounded=Math.round(percent)
    if (Number(range.value)!==rounded) range.value=String(rounded)
    const description=rounded===0?'Контур':rounded===100?'Фотография':rounded+' % фотографии'
    if (range.getAttribute('aria-valuetext')!==description) range.setAttribute('aria-valuetext',description)
  }
  function setAction() {
    action.textContent=frame?'Остановить':reduced.matches?(percent<50?'Показать фото':'Показать контур'):'Сканировать'
  }
  function stop() {
    if (frame) cancelAnimationFrame(frame)
    frame=0
    setAction()
  }
  function leave() {
    drag=null
    if (frame) {stop();setPercent(100)}
  }
  function play() {
    if (!isPhoto() || !hasAsset || !isVisible() || reduced.matches) return
    stop();align();setPercent(0)
    // Keep the complete drawing on screen briefly before revealing the aligned photo.
    const started=performance.now(), hold=340, sweep=1960
    function step(now) {
      const t=Math.max(0,Math.min(1,(now-started-hold)/sweep))
      setPercent(100*(t*t*(3-2*t)))
      if (t===1) {frame=0;setAction()}
      else frame=requestAnimationFrame(step)
    }
    frame=requestAnimationFrame(step);setAction()
  }
  function tryIntro() {
    if (seen || !hasAsset || !isPhoto() || !isVisible(.18)) return
    seen=true
    if (!reduced.matches) play()
  }
  async function prepare() {
    if (loading || hasAsset || failed) return
    loading=true
    try {
      blueprint.src=outlineUrl
      await Promise.all([blueprint.decode(),photo.decode()])
      if (events.signal.aborted) return
      hasAsset=true
      if (isPhoto()) {controls.hidden=false;align();tryIntro()}
    } catch { failed=true;controls.hidden=true }
  }
  function syncView() {
    const next=isPhoto()
    if (next===currentView) return
    currentView=next
    controls.hidden=!next || !hasAsset
    stage.classList.toggle('hm-interactive',next)
    leave();setPercent(100);setAction()
    if (next) {
      if (!hasAsset) void prepare()
      else if (entering && isVisible()) { seen=true;play() }
      else tryIntro()
    }
    entering=true
  }
  listen(scan,'click',()=>{
    seen=true
    if (frame) {stop();return}
    if (reduced.matches) {align();setPercent(percent<50?100:0);setAction()}
    else play()
  })
  listen(range,'input',()=>{
    seen=true;stop();align();setPercent(Number(range.value));setAction()
  })
  listen(stage,'dragstart',e=>{if(isPhoto()) e.preventDefault()})
  listen(stage,'pointerdown',e=>{
    if (!isPhoto() || !hasAsset || !e.isPrimary || e.button!==0) return
    const box=stage.getBoundingClientRect()
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:box.left,width:box.width,active:false}
  })
  listen(stage,'pointermove',e=>{
    if (!drag || drag.id!==e.pointerId) return
    if (!drag.active) {
      const dx=Math.abs(e.clientX-drag.x),dy=Math.abs(e.clientY-drag.y)
      if (dy>8 && dy>=dx) {drag=null;return}
      if (dx<7 || dx<=dy*1.25) return
      drag.active=true;stage.setPointerCapture(e.pointerId)
      seen=true;stop();align()
    }
    setPercent((e.clientX-drag.left)/drag.width*100);setAction()
  })
  for (const type of ['pointerup','pointercancel']) {
    listen(stage,type,e=>{if(drag?.id===e.pointerId) drag=null})
  }
  // Touch gives the image implicit capture. Its bubbling loss when the stage
  // takes over is part of the transfer, not the end of the drag.
  listen(stage,'lostpointercapture',e=>{if(e.target===stage && drag?.id===e.pointerId) drag=null})
  listen(stage,'pointerleave',()=>{if(drag && !drag.active) drag=null})
  listen(reduced,'change',()=>{stop();setPercent(100);setAction()})
  listen(document,'visibilitychange',()=>document.hidden?leave():tryIntro())
  const views=new MutationObserver(syncView)
  views.observe(figure,{attributes:true,attributeFilter:['data-view','data-case','hidden']})
  let viewport=null
  if ('IntersectionObserver' in window) {
    viewport=new IntersectionObserver(entries=>{
      const e=entries[entries.length-1]
      if (!e.isIntersecting || !e.intersectionRatio) leave()
      else if(e.intersectionRatio>=.18) tryIntro()
    },{threshold:[0,.18]})
    viewport.observe(stage)
  } else listen(window,'scroll',()=>isVisible()?tryIntro():leave(),{passive:true})
  const size=new ResizeObserver(()=>{if (hasAsset && isPhoto()) align()})
  size.observe(stage)
  syncView()
  return ()=>{
    events.abort();views.disconnect();viewport?.disconnect();size.disconnect();stop()
    stage.classList.remove('hm-interactive');controls.remove();front.remove();pass.remove()
  }
}
