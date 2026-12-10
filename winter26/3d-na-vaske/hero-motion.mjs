const cutout = new URL('./assets/venza-cutout.webp', import.meta.url).href

function layer(name, parent) {
  const el=document.createElement('div')
  el.className='hm-'+name
  parent?.append(el)
  return el
}

export function mountHeroMotion(hero) {
  const stage=hero?.querySelector('.specimen-stage')
  if (!stage || typeof stage.animate!=='function') return () => {}
  const figure=stage.closest('.specimen')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const events=new AbortController()
  const pass=layer('pass',stage)
  pass.setAttribute('aria-hidden','true')
  pass.hidden=true
  const silhouette=layer('silhouette',pass)
  silhouette.style.setProperty('--hm-shape','url("'+cutout+'")')
  const trail=layer('trail',silhouette)
  const carriage=layer('carriage',pass)
  layer('rail',carriage)
  const shuttle=layer('shuttle',carriage)
  const head=layer('head',shuttle)
  const icon=document.createElementNS('http://www.w3.org/2000/svg','svg')
  icon.setAttribute('viewBox','0 0 34 30')
  icon.setAttribute('focusable','false')
  const drawPath=(d,cls)=>{
    const path=document.createElementNS(icon.namespaceURI,'path')
    path.setAttribute('d',d); path.setAttribute('class',cls); icon.append(path)
  }
  drawPath('M7 2H27V13L24 16H10L7 13ZM11 17H23V21L18 26H16L11 21Z','hm-machine')
  drawPath('M11 5H23M11 8H23M11 11H19M15 22H19','hm-fins')
  head.append(icon)
  let running=[], textMotion=[], sequence=0, seen=false
  function stopScan() {
    sequence++
    for (const animation of running) animation.cancel()
    running=[]; pass.hidden=true
  }
  function stopAll() {
    stopScan()
    for (const animation of textMotion) animation.cancel()
    textMotion=[]
  }
  function inViewport() {
    const r=stage.getBoundingClientRect()
    return r.width>0 && r.height>0 && r.bottom>0 && r.top<innerHeight && r.right>0 && r.left<innerWidth
  }
  function run(kind,initial=false) {
    stopScan()
    if (reduced.matches || document.hidden || !inViewport()) return
    pass.hidden=false; pass.dataset.kind=kind
    silhouette.hidden=kind!=='photo' || figure?.dataset.case!=='venza'
    const token=sequence, duration=initial?2260:kind==='photo'?1230:980
    const options={duration,fill:'both',easing:'linear'}
    const animate=(target,frames)=>{const a=target.animate(frames,options);running.push(a);return a}
    const reverse=kind==='three'
    let rows=initial?[12,23,26,43,47,63,70,83]:[16,24,27,42,45,59,64,78]
    if (reverse) rows=rows.map(y=>100-y)
    const times=[0,.12,.25,.38,.50,.66,.80,1]
    const opacity=[0,.93,.95,.95,.95,.92,.75,0]
    animate(carriage,rows.map((y,i)=>({
      offset:times[i],transform:'translateY('+y+'%)',opacity:opacity[i],
    })))
    const columns=kind==='contour'?[18,27,60,67,53,35,49,81]:[22,33,67,73,53,29,44,77]
    animate(shuttle,columns.map((x,i)=>({offset:times[i],transform:'translateX('+x+'%)'})))
    let end
    if (!silhouette.hidden) {
      // The coating is clipped to the actual photographed silhouette. Only a
      // narrow band of etched lines is exposed behind the passing carriage.
      end=animate(trail,rows.map((y,i)=>{
        const centre=25+y*.5
        return {offset:times[i],clipPath:'inset('+Math.max(0,centre-12)+'% 0 '+(100-centre)+'% 0)',opacity:opacity[i]*.72}
      }))
    } else end=running[0]
    end.finished.then(()=>{if(sequence===token)stopScan()},()=>{})
  }
  const reveal=()=>{
    if (reduced.matches || document.hidden) return
    textMotion=[...hero.querySelectorAll('#hero-title > span, #hero-title > em')].map((el,i)=>
      el.animate([
        {clipPath:'inset(0 0 55% 0)',translate:'0 .09em',opacity:.68},
        {clipPath:'inset(-12% -2% -10% -2%)',translate:'0 0',opacity:1},
      ],{duration:570,delay:i*100,easing:'cubic-bezier(.15,.83,.26,1)'}))
  }
  let observer=null
  function firstPass() {
    if (seen || document.hidden) return
    seen=true
    const view=figure?.dataset.view
    run(view==='3d'?'three':view==='contour'?'contour':'photo',true)
  }
  function checkViewport() {
    if (inViewport()) firstPass()
    else stopAll()
  }
  if ('IntersectionObserver' in window) {
    observer=new IntersectionObserver(entries=>{
      const entry=entries[entries.length-1]
      if (!entry.isIntersecting || entry.intersectionRatio===0) stopAll()
      else if (entry.intersectionRatio>=.18) firstPass()
    },{threshold:[0,.18]})
    observer.observe(stage)
  } else {
    window.addEventListener('scroll',checkViewport,{passive:true,signal:events.signal})
    window.addEventListener('resize',checkViewport,{signal:events.signal})
    checkViewport()
  }
  reveal()
  let current=hero.querySelector('.view-control button[aria-pressed="true"]')?.id
  const modeNames={'photo-mode':'photo','model-mode':'contour','three-mode':'three'}
  hero.addEventListener('click',event=>{
    const button=event.target.closest?.('.view-control button')
    if (!button || button.disabled || !Object.hasOwn(modeNames,button.id) || current===button.id) return
    current=button.id;seen=true
    run(modeNames[current])
  },{signal:events.signal})
  const onReduced=()=>{if(reduced.matches)stopAll()}
  reduced.addEventListener('change',onReduced,{signal:events.signal})
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopAll();else checkViewport()},{signal:events.signal})
  return ()=>{events.abort();observer?.disconnect();stopAll();pass.remove()}
}
