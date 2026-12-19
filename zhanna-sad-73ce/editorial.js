// A two-page botanical illustration. Every stroke has its own interval in the scroll.
const NS='http://www.w3.org/2000/svg'
const clamp=n=>Math.min(1,Math.max(0,n))
const reduced=matchMedia('(prefers-reduced-motion: reduce), print, (forced-colors: active)')
let previous

function append(parent,name,attributes={}) {
  const el=document.createElementNS(NS,name)
  for(const [key,value] of Object.entries(attributes))el.setAttribute(key,value)
  parent.append(el)
  return el
}
function paper(parent,viewBox,kind) {
  return append(parent,'svg',{viewBox,class:'ed-art '+kind,'aria-hidden':'true',focusable:'false'})
}
function ink(parent,d,weight=1.3,kind='') {
  return append(parent,'path',{d,pathLength:1,'stroke-width':weight,class:kind})
}
function drawing() {
  const marks=[]
  const trace=(parent,d,at,length,weight,kind)=>{
    const node=ink(parent,d,weight,kind)
    marks.push({node,at,length,filled:!!kind?.includes('ed-petal')})
    return node
  }
  let lastStep=-1
  const draw=p=>{
    if(p===lastStep)return
    lastStep=p
    for (const mark of marks) {
      const {node,at,length,filled}=mark
      const fraction=clamp((p-at)/length)
      if(mark.last===fraction)continue
      mark.last=fraction
      node.style.strokeDashoffset=(1.04*(1-fraction)).toFixed(4)
      if(filled)node.style.fillOpacity=clamp(fraction*2.7).toFixed(3)
    }
  }
  return {draw,trace}
}

// Two outer contours, a midrib and irregular lateral veins. Local origin is the petiole.
function leaf(parent,trace,x,y,angle,size,start,tinted=false) {
  const root=append(parent,'g',{transform:'translate('+x+' '+y+') rotate('+angle+') scale('+size+')'})
  trace(root,'M0 1C-12 -14 -29 -26 -24 -54C-21 -71 -5 -89 -4 -106C3 -88 18 -86 23 -56C29 -29 7 -14 0 1Z',
    start,.21,1.35,tinted?'ed-petal ed-sage':'ed-petal')
  trace(root,'M0 0C-4 -21 8 -52 -4 -98',start+.045,.14,1.1)
  trace(root,'M0 -19Q-7 -32 -19 -42M2 -37Q-8 -47 -17 -61M2 -55Q-7 -59 -12 -73M2 -70L-7 -82',
    start+.1,.12,.87)
  trace(root,'M1 -26Q13 -34 18 -48M2 -42Q13 -50 17 -66M2 -59Q10 -64 10 -77',
    start+.12,.115,.9)
}

function portrait(host) {
  const {draw,trace}=drawing()
  const lines=paper(host,'0 0 500 580','ed-arch')
  lines.setAttribute('preserveAspectRatio','none')
  trace(lines,'M-12 453V250C-12 106 103 -13 250 -13S512 106 512 250V310',0,.66,1.15)
  trace(lines,'M-21 282C-26 113 99 -23 249 -22',.14,.42,.8)
  const vine=paper(host,'0 0 265 355','ed-vine')
  const stem='M23 334C84 315 156 272 174 194S169 98 220 49M105 295Q139 271 131 212M159 236Q185 205 218 197M178 157Q174 119 151 87'
  trace(vine,stem,.18,.46,4.4,'ed-keyline')
  trace(vine,stem,.18,.46,1.3)
  leaf(vine,trace,127,263,-54,.96,.29)
  leaf(vine,trace,139,263,83,1.03,.37,true)
  leaf(vine,trace,132,218,-29,.72,.42,true)
  leaf(vine,trace,187,209,59,.79,.51)
  leaf(vine,trace,178,154,-35,.92,.6)
  leaf(vine,trace,182,134,41,.82,.67,true)
  leaf(vine,trace,196,86,8,.75,.755)
  return draw
}

// The same pen crosses the boundary between two paper colours. Stroke positions match
// in the two viewBoxes so neither section needs to cover its neighbour.
function flourish(about,programs) {
  const {draw,trace}=drawing()
  const first=paper(about,'0 0 1000 100','ed-tail')
  first.setAttribute('preserveAspectRatio','none')
  trace(first,'M0 30C164 95 298 69 383 48C457 30 543 23 554 49C562 70 516 72 508 55C495 29 617 15 712 37C786 54 817 73 830 100',0,.69,1.5)
  trace(first,'M0 36C88 70 198 82 276 68',.09,.21,.9)
  const second=paper(programs,'0 0 1000 100','ed-bloom')
  second.setAttribute('preserveAspectRatio','none')
  trace(second,'M830 0C850 42 892 81 1002 75',.68,.3,1.5)
  trace(second,'M856 35Q907 7 968 28Q897 60 856 35M858 35Q894 29 942 28',.72,.24,1.4)
  trace(second,'M847 26Q814 72 757 66Q803 31 847 26M844 28L785 59',.75,.25,1.4)
  return draw
}

function ordinal(summary,index) {
  const number=document.createElement('span')
  number.setAttribute('aria-hidden','true')
  number.className='ed-number'
  const text=document.createElement('span')
  text.textContent=String(index+1).padStart(2,'0')
  number.append(text)
  const bud=paper(number,'0 0 48 48','ed-bud')
  ink(bud,'M4 43C7 33 18 24 31 16M12 32C10 22 17 10 42 5C41 23 31 34 12 32Z',1.65)
  ink(bud,'M19 26L21 17M25 21L33 21M11 33Q26 39 36 32',1.1)
  // Keep the content and the existing motion targets in their original order.
  summary.append(number)
  return number
}

export function mountEditorial(content) {
  previous?.()
  const about=document.getElementById('about')
  const programs=document.getElementById('programs')
  if(!about||!programs)return
  const nodes=[]
  const photo=about.querySelector('.story-photo:not([hidden])')
  const image=photo?.querySelector('#about-image')
  const copy=about.querySelector('.story-text p')
  const bio=content?.site?.about?.trim()||''
  const rich=bio.length>85&&/^\p{L}/u.test(bio)
  const paragraphs=about.querySelector('.story-text')
  const controller=new AbortController()
  const listener={signal:controller.signal,passive:true}
  about.classList.add('ed-story')
  programs.classList.add('ed-index')
  if(rich)copy?.classList.add('ed-drop')
  let host,drawPhoto,drawStem,raf=0,active=true,dirty=true
  if(photo) {
    host=document.createElement('div')
    host.className='ed-print'
    photo.before(host)
    host.append(photo)
    drawPhoto=portrait(host)
  }
  if(!programs.hidden) {
    drawStem=flourish(about,programs)
    nodes.push(about.lastElementChild,programs.lastElementChild)
    programs.querySelectorAll('#offer-list summary').forEach((el,i)=>nodes.push(ordinal(el,i)))
  }
  // Both portrait motion and the botanical linework use the same neutral layout.
  // Measuring a transformed element every frame feeds its previous rotation and
  // translation back into its progress and makes the text jump on a stop/start.
  function geometry(node) {
    if(!node)return null
    let offset=0
    for(let parent=node;parent&&parent!==about;parent=parent.offsetParent)offset+=parent.offsetTop
    return {offset,height:Math.max(1,node.offsetHeight)}
  }
  let frame,paragraph,oldPan,oldStep,oldReveal
  function update() {
    raf=0
    if(controller.signal.aborted)return
    const vh=innerHeight||1
    const still=reduced.matches
    const page=about.getBoundingClientRect()
    if(dirty){
      frame=geometry(host)
      paragraph=geometry(copy)
      dirty=false
    }
    if(frame) {
      const distance=vh-page.top-frame.offset
      const step=still?1:clamp(distance/(Math.min(frame.height,vh)*1.12))
      if(step!==oldStep){
        drawPhoto(step)
        host.style.setProperty('--ed-drift',((1-step)*-3).toFixed(2)+'deg')
        oldStep=step
      }
      const pan=(still?0:(clamp(distance/(vh+frame.height))-.5)*12).toFixed(2)
      if(image && oldPan!==pan){
        image.style.setProperty('--mv-pan',pan+'%')
        oldPan=pan
      }
    }
    if(paragraph){
      const reveal=still?1:clamp((vh-page.top-paragraph.offset)/(Math.min(paragraph.height,vh*.56)*.82))
      if(reveal!==oldReveal){
        paragraphs.style.setProperty('--ed-reveal',reveal.toFixed(3))
        oldReveal=reveal
      }
    }
    drawStem?.(still?1:clamp((vh-page.bottom+Math.min(vh*.2,145))/(Math.min(vh*.5,405))))
  }
  function request(){
    if(!raf&&active&&!document.hidden&&!reduced.matches&&!controller.signal.aborted)raf=requestAnimationFrame(update)
  }
  function invalidate(){
    dirty=true
    request()
  }
  function preference(){
    cancelAnimationFrame(raf)
    dirty=true
    update()
  }
  const observer='IntersectionObserver' in window?new IntersectionObserver(([entry])=>{
    active=entry.isIntersecting
    request()
  },{rootMargin:'210px 0px'}):null
  observer?.observe(about)
  addEventListener('scroll',request,listener)
  addEventListener('resize',invalidate,listener)
  document.addEventListener('visibilitychange',invalidate,listener)
  reduced.addEventListener?.('change',preference,listener)
  const measure='ResizeObserver' in window?new ResizeObserver(invalidate):null
  for(const element of [about,host,copy])if(element)measure?.observe(element)
  update()
  const cleanup=()=>{
    if(previous!==cleanup)return
    previous=null
    controller.abort()
    observer?.disconnect()
    measure?.disconnect()
    cancelAnimationFrame(raf)
    if(host)host.replaceWith(photo)
    image?.style.removeProperty('--mv-pan')
    for(const node of nodes)node.remove()
    copy?.classList.remove('ed-drop')
    paragraphs?.style.removeProperty('--ed-reveal')
    about.classList.remove('ed-story')
    programs.classList.remove('ed-index')
  }
  previous=cleanup
  return cleanup
}
