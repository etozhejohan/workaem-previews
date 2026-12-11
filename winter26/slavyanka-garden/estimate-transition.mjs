// The calculator owns navigation, focus and history. This module only paints a
// short transfer between two measurements in viewport coordinates.
let stopCurrent = null

export function cancelEstimateTransfer() {
  stopCurrent?.()
}

function viewportRect(rect) {
  if (!rect || ![rect.left,rect.top,rect.width,rect.height].every(Number.isFinite)) return null
  const {left,top,width,height} = rect
  if (width < 2 || height < 2) return null
  return {left,top,width,height,right:left+width,bottom:top+height}
}

function visibleFraction(box,width,height) {
  const w = Math.max(0, Math.min(box.right,width) - Math.max(box.left,0))
  const h = Math.max(0, Math.min(box.bottom,height) - Math.max(box.top,0))
  return (w*h)/(box.width*box.height)
}

function imageAddress(value) {
  if (!value) return ''
  try { return new URL(value,document.baseURI).href } catch { return '' }
}

// Use an unobstructed flight where the composition allows it. On a compact
// screen a path across form controls unfolds inside the photograph column.
function crossesContent(target,bounds) {
  function intersects(rect) {
    return rect.width>1 && rect.height>1 && rect.left<bounds.right && rect.right>bounds.left && rect.top<bounds.bottom && rect.bottom>bounds.top
  }
  const section=target.closest('section') || target.parentElement
  const roots=new Set([section,...document.querySelectorAll('body > header, body > nav')])
  const range=document.createRange()
  for (const root of roots) {
    if (!root) continue
    for (const control of root.querySelectorAll('button,a[href],input,textarea,select,summary')) {
      if (!control.contains(target) && intersects(control.getBoundingClientRect())) return true
    }
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT)
    while(walker.nextNode()) {
      const text=walker.currentNode
      if(!text.textContent.trim() || text.parentElement?.closest('script,style,[hidden],button,a[href],textarea,select')) continue
      range.selectNodeContents(text)
      if([...range.getClientRects()].some(intersects)) return true
    }
  }
  return false
}

export function animateEstimateTransfer(detail, targetImage) {
  cancelEstimateTransfer()
  if (!(targetImage instanceof HTMLImageElement) || !targetImage.isConnected || typeof targetImage.animate!=='function') return
  const small=matchMedia('(max-width: 760px)')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  if (reduced.matches || document.hidden || (window.visualViewport?.scale || 1) !== 1) return
  const width=document.documentElement.clientWidth, height=window.innerHeight
  const to=viewportRect(targetImage.getBoundingClientRect())
  if (!to || visibleFraction(to,width,height)<.9) return
  const from=viewportRect(detail?.imageRect)
  const source=detail?.image instanceof HTMLImageElement ? detail.image.currentSrc || detail.image.src : detail?.image
  const destination=imageAddress(targetImage.getAttribute('src'))
  if (!destination) return

  const listeners=new AbortController()
  const options={passive:true,capture:true,signal:listeners.signal}
  const animations=[]
  let overlay=null
  const initialX=window.scrollX, initialY=window.scrollY
  const stop=()=>{
    listeners.abort()
    for (const animation of animations) animation.cancel()
    overlay?.remove()
    if(stopCurrent===stop) stopCurrent=null
  }
  stopCurrent=stop
  // An instant programmatic jump can emit a queued scroll at the already
  // captured offset. Cancel only when the viewport actually moves again.
  const afterScroll=()=>{
    if(Math.abs(window.scrollY-initialY)>.5 || Math.abs(window.scrollX-initialX)>.5) stop()
  }
  window.addEventListener('scroll',afterScroll,options)
  for(const name of ['wheel','touchmove','pointerdown','keydown','resize','pagehide','popstate']) window.addEventListener(name,stop,options)
  document.addEventListener('visibilitychange',stop,options)
  reduced.addEventListener('change',stop,{signal:listeners.signal})
  window.visualViewport?.addEventListener('resize',stop,options)

  const actualImage = imageAddress(source) === destination
  if (!small.matches || !actualImage || !from || visibleFraction(from,width,height)<.65) {
    const arrival=targetImage.animate([{opacity:.6,transform:'scale(.96)'},{opacity:1,transform:'scale(1)'}],{duration:310,easing:'cubic-bezier(.2,.8,.2,1)'})
    animations.push(arrival)
    arrival.onfinish=stop
    return
  }
  const bounds={
    left:Math.max(0,Math.floor(Math.min(from.left,to.left))-1),
    top:Math.max(0,Math.floor(Math.min(from.top,to.top))-1),
    right:Math.min(width,Math.ceil(Math.max(from.right,to.right))+1),
    bottom:Math.min(height,Math.ceil(Math.max(from.bottom,to.bottom))+1)
  }
  // Keep the destination in normal flow at all times. A large source crop
  // or a path over the form is resolved inside the final thumbnail instead.
  const sx=from.width/to.width, sy=from.height/to.height
  const withinCard=Math.max(sx/sy,sy/sx)>1.2 || Math.max(sx,sy)>2 || crossesContent(targetImage,bounds)
  overlay=document.createElement('span')
  overlay.dataset.estimateFlight=''
  overlay.inert=true
  overlay.setAttribute('aria-hidden','true')
  const appearance=getComputedStyle(targetImage)
  Object.assign(overlay.style,{
    position:'fixed',display:'block',left:to.left+'px',top:to.top+'px',
    width:to.width+'px',height:to.height+'px',pointerEvents:'none',overflow:'hidden',
    transformOrigin:'0 0',borderRadius:appearance.borderRadius,zIndex:'120',contain:'strict'
  })
  const picture=document.createElement('img')
  picture.alt=''
  picture.setAttribute('aria-hidden','true')
  picture.draggable=false
  picture.src=destination
  Object.assign(picture.style,{display:'block',width:'100%',height:'100%',maxWidth:'none',maxHeight:'none',margin:'0',padding:'0',border:'0',pointerEvents:'none',objectFit:appearance.objectFit,objectPosition:appearance.objectPosition})
  overlay.append(picture)
  document.body.append(overlay)
  const timing={duration:425,easing:'cubic-bezier(.2,.73,.23,1)',fill:'both'}
  let flight
  if(withinCard) {
    // Pan from the source direction without exposing an empty edge.
    const zoom=Math.max(1.23,Math.min(1.72,Math.sqrt(Math.max(sx,sy))))
    const pan=(delta,size)=>Math.tanh(delta/size)*(zoom-1)*size*.46
    const dx=pan((from.left+from.right-to.left-to.right)/2,to.width)
    const dy=pan((from.top+from.bottom-to.top-to.bottom)/2,to.height)
    flight=picture.animate([
      {transform:`translate3d(${dx}px,${dy}px,0) scale(${zoom})`},
      {transform:'translate3d(0,0,0) scale(1)'}
    ],timing)
  } else {
    // Animate the measured rectangles with transforms only. Counter-scale
    // the inner crop so a rectangular thumbnail never stretches the photo.
    flight=overlay.animate([
      {transform:`translate3d(${from.left-to.left}px,${from.top-to.top}px,0) scale(${sx},${sy})`},
      {transform:'translate3d(0,0,0) scale(1)'}
    ],timing)
    const cover=Math.max(sx,sy)
    animations.push(picture.animate([{transform:`scale(${cover/sx},${cover/sy})`},{transform:'scale(1)'}],timing))
  }
  animations.push(flight)
  // Keep the destination photograph present even if an image request fails.
  const landing=targetImage.animate([{opacity:.42},{opacity:1}],{duration:365,easing:'ease-out'})
  animations.push(landing)
  flight.onfinish=stop
  picture.addEventListener('error',stop,{once:true,signal:listeners.signal})
}
