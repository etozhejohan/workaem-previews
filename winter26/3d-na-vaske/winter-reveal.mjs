const NS = 'http://www.w3.org/2000/svg'
const running = new WeakMap()
let nextScene = 0

function svg(tag, attributes, parent) {
  const node=parent.ownerDocument.createElementNS(NS,tag)
  for (const [key,value] of Object.entries(attributes)) node.setAttribute(key,value)
  parent.append(node)
  return node
}

function point(angle, radius, phase=0) {
  const r=radius*(1+.038*Math.cos(6*angle+phase)+.04*Math.sin(3*angle-phase)+.035*Math.sin(2*angle+.7))
  return [Math.cos(angle)*r,Math.sin(angle)*r]
}
const pair=p=>p.map(x=>+x.toFixed(2)).join(' ')

function wave(radius, phase) {
  const points=Array.from({length:42},(_,i)=>point(i*2*Math.PI/42,radius,phase))
  const midpoint=(a,b)=>pair([(a[0]+b[0])/2,(a[1]+b[1])/2])
  let d='M'+midpoint(points.at(-1),points[0])
  points.forEach((p,i)=>{ d+='Q'+pair(p)+' '+midpoint(p,points[(i+1)%points.length]) })
  return d+'Z'
}

function scene(doc,x,y,w,h,night) {
  const id='wr-'+ ++nextScene
  const stage=doc.createElement('div')
  stage.className='winter-reveal'
  stage.dataset.tide=night?'polar':'dawn'
  stage.setAttribute('aria-hidden','true')
  stage.inert=true
  stage.style.pointerEvents='none'
  const picture=svg('svg',{width:'100%',height:'100%',viewBox:'0 0 '+w+' '+h,focusable:'false','aria-hidden':'true'},stage)
  const defs=svg('defs',{},picture)
  const ribbon=svg('linearGradient',{id:id+'-ribbon',x1:'-95',y1:'35',x2:'90',y2:'-45',gradientUnits:'userSpaceOnUse'},defs)
  const palette=night?['#a8a2fb','#78dcca','#b3f7de','#84c4ef','#cfb9ff']:['#e3ac72','#f2cea4','#fcebd0','#c3e6db','#94cede']
  for (const [i,color] of palette.entries()) {
    svg('stop',{offset:(i/(palette.length-1)*100)+'%','stop-color':color},ribbon)
  }
  const glow=svg('radialGradient',{id:id+'-glow',cx:0,cy:0,r:115,gradientUnits:'userSpaceOnUse'},defs)
  for (const [offset,index,alpha] of [[0,0,0],[.57,0,0],[.72,0,.10],[.84,1,.28],[.91,2,.52],[.956,3,.18],[1,4,0]]) {
    svg('stop',{offset,'stop-color':palette[index],'stop-opacity':alpha},glow)
  }
  const origin=svg('g',{transform:'translate('+x+' '+y+')'},picture)
  const bloom=svg('g',{class:'wr-bloom'},origin)
  const paint='url(#'+id+'-ribbon)'
  svg('circle',{r:115,fill:'url(#'+id+'-glow)'},bloom)
  svg('path',{d:wave(98,0)+wave(81,1.3),'fill-rule':'evenodd',fill:paint,opacity:.27},bloom)
  svg('path',{d:wave(101,.16)+wave(97,.38),'fill-rule':'evenodd',fill:paint,opacity:.66},bloom)
  // Facets are part of one fixed vector drawing, keeping DOM and paint work
  // independent of viewport area and device pixel ratio.
  let facets=''
  for(let i=0;i<20;i++) {
    const a=2*Math.PI*(i+.22)/20
    const tip=point(a,101,.16),right=point(a+.046,95,0),base=point(a+.012,90,1.3),left=point(a-.053,96,.2)
    facets+='M'+pair(tip)+'L'+pair(right)+' '+pair(base)+' '+pair(left)+'Z'
  }
  svg('path',{d:facets,fill:paint,opacity:.29},bloom)
  for(const [r,phase,opacity] of [[102,.12,.87],[98,.45,.48],[87,1.16,.33]]) {
    svg('path',{d:wave(r,phase),fill:'none',stroke:paint,'stroke-width':1.4,'vector-effect':'non-scaling-stroke',opacity},bloom)
  }
  const glint=svg('g',{class:'wr-glint'},origin)
  let spokes=''
  for(let i=0;i<6;i++) {
    const a=Math.PI*i/3
    const at=(d,t=0)=>pair([d*Math.cos(a)-t*Math.sin(a),d*Math.sin(a)+t*Math.cos(a)])
    spokes+='M'+at(3)+'L'+at(12)+'M'+at(6)+'L'+at(8.7,2.1)+'M'+at(6)+'L'+at(8.7,-2.1)
  }
  svg('path',{d:spokes,fill:'none',stroke:palette[2],'stroke-width':1.35,'stroke-linecap':'round'},glint)
  return {stage,bloom,glint}
}

function iconCenter(trigger) {
  if (!trigger?.getBoundingClientRect) return null
  const control=trigger.closest?.('[data-holiday-toggle],button') || trigger
  const icon=control.querySelector?.('[data-winter-origin],svg') || trigger
  const box=icon.getBoundingClientRect()
  return box.width && box.height ? {x:box.left+box.width/2,y:box.top+box.height/2} : null
}

/** Discard this document's transition and its rapid-toggle timestamp. */
export function cancelWinterReveal(doc = document) {
  const session=running.get(doc)
  running.delete(doc)
  session?.stop?.()
}

/** Apply the theme synchronously exactly once; the removable visual follows it. */
export function winterReveal(trigger, applyTheme) {
  const source=trigger?.currentTarget || trigger
  const doc=source?.ownerDocument || document
  const win=doc.defaultView
  const previous=running.get(doc)
  const stamp=win?.performance.now() ?? 0
  const center=iconCenter(source)
  previous?.stop?.()
  const session={stamp,stop:null}
  running.set(doc,session)
  const result=applyTheme()
  // Also tolerate a theme callback that synchronously starts another switch.
  if (!win || running.get(doc)!==session || !doc.body || doc.hidden || !center ||
      typeof win.Element.prototype.animate!=='function' || previous && stamp-previous.stamp<140) return result
  const reduced=win.matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)')
  if (reduced.matches) return result
  const w=doc.documentElement.clientWidth,h=win.innerHeight
  if (w<1 || h<1 || center.x<0 || center.x>w || center.y<0 || center.y>h) return result
  const night=doc.body.dataset.holiday==='on' || source?.getAttribute?.('aria-pressed')==='true'
  const {stage,bloom,glint}=scene(doc,center.x,center.y,w,h,night)
  doc.body.append(stage)
  const radius=Math.hypot(Math.max(center.x,w-center.x),Math.max(center.y,h-center.y))
  const scale=(radius+20)/76
  const duration=night?1080:840
  const animations=[]
  const lifetime=new AbortController()
  let deadline
  const stop=()=>{
    lifetime.abort()
    win.clearTimeout(deadline)
    for (const animation of animations) animation.cancel()
    stage.remove()
    session.stop=null
  }
  session.stop=stop
  const options={signal:lifetime.signal}
  reduced.addEventListener('change',()=>{if(reduced.matches) stop()},options)
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden) stop()},options)
  win.addEventListener('pagehide',stop,options)
  win.addEventListener('resize',stop,options)
  // Release the visual before the next gesture reaches its control. Capture
  // also catches scrolling inside a panel; passive listeners preserve defaults.
  for (const type of ['pointerdown','touchmove','wheel','scroll']) {
    win.addEventListener(type,stop,{capture:true,passive:true,signal:lifetime.signal})
  }
  try {
    const turn=(k,angle)=>'scale('+k+') rotate('+angle+'deg)'
    const tide=bloom.animate([
      {offset:0,transform:turn(.045,-16),opacity:.32},
      {offset:.10,transform:turn(scale*.065,-12),opacity:.91},
      {offset:.37,transform:turn(scale*.35,-5),opacity:1},
      {offset:.78,transform:turn(scale*.82,3),opacity:.83},
      {offset:1,transform:turn(scale,6),opacity:0},
    ],{duration,easing:'cubic-bezier(.40,.16,.29,.94)',fill:'both'})
    animations.push(tide,glint.animate([
      {opacity:.85,transform:'scale(.42) rotate(-18deg)'},
      {offset:.24,opacity:.95,transform:'scale(1.05) rotate(-5deg)'},
      {opacity:0,transform:'scale(2.8) rotate(12deg)'}
    ],{duration:420,easing:'ease-out',fill:'both'}))
    tide.finished.then(stop,()=>{})
    deadline=win.setTimeout(stop,duration+300)
  } catch {stop()}
  return result
}
