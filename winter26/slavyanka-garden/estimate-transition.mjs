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
  if (!small.matches || reduced.matches || document.hidden || (window.visualViewport?.scale || 1) !== 1) return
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
    if(overlay && targetImage.parentElement===overlay && overlay.parentNode) overlay.replaceWith(targetImage)
    else overlay?.remove()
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
  if (!actualImage || !from || visibleFraction(from,width,height)<.65) {
    const arrival=targetImage.animate([{opacity:.42,clipPath:'inset(0 13% 0 0)'},{opacity:1,clipPath:'inset(0)'}],{duration:225,easing:'ease-out'})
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
  const withinCard=crossesContent(targetImage,bounds)
  overlay=document.createElement('span')
  overlay.dataset.estimateFlight=''
  const picture=document.createElement('img')
  picture.alt=''
  picture.setAttribute('aria-hidden','true')
  picture.draggable=false
  picture.src=destination
  const appearance=getComputedStyle(targetImage)
  Object.assign(picture.style,{position:'absolute',display:'block',left:'0',top:'0',width:to.width+'px',height:to.height+'px',maxWidth:'none',maxHeight:'none',margin:'0',padding:'0',border:'0',pointerEvents:'none',objectFit:appearance.objectFit,objectPosition:appearance.objectPosition,borderRadius:appearance.borderRadius})
  overlay.append(picture)
  const frame=(box,position)=>({
    transform:'translate3d('+box.left+'px,'+box.top+'px,0)',
    width:box.width+'px',height:box.height+'px',objectPosition:position
  })
  const timing={duration:385,easing:'cubic-bezier(.22,.62,.27,1)',fill:'both'}
  let start=from, end=to
  if(withinCard) {
    const card=targetImage.parentElement
    // Reserve room beside the description instead of covering it. The photo
    // itself keeps its original crop during the first part of the transfer.
    const startWidth=Math.min(from.width,Math.max(to.width,card.clientWidth*.46))
    const startHeight=Math.min(from.height,Math.max(to.height,to.height*1.35))
    Object.assign(overlay.style,{position:'relative',display:'block',overflow:'hidden',pointerEvents:'none',flex:'0 0 auto',alignSelf:'center',width:to.width+'px',height:to.height+'px',borderRadius:appearance.borderRadius})
    targetImage.before(overlay)
    overlay.append(targetImage)
    const envelope=overlay.animate([{width:startWidth+'px',height:startHeight+'px'},{width:to.width+'px',height:to.height+'px'}],timing)
    animations.push(envelope)
    const origin=overlay.getBoundingClientRect()
    start={...from,left:Math.min(0,Math.max(startWidth-from.width,from.left-origin.left)),top:Math.min(0,Math.max(startHeight-from.height,from.top-origin.top))}
    end={...to,left:0,top:0}
    picture.style.zIndex='1'
  } else {
    overlay.inert=true
    overlay.setAttribute('aria-hidden','true')
    Object.assign(overlay.style,{position:'fixed',inset:'0',pointerEvents:'none',overflow:'hidden',zIndex:'120',contain:'strict'})
    document.body.append(overlay)
  }
  const flight=picture.animate([frame(start,detail.imagePosition || appearance.objectPosition),frame(end,appearance.objectPosition)],timing)
  animations.push(flight)
  // Keep the destination photograph present even if an image request fails.
  const landing=targetImage.animate([{opacity:.42},{opacity:1}],{duration:365,easing:'ease-out'})
  animations.push(landing)
  flight.onfinish=stop
  picture.addEventListener('error',stop,{once:true,signal:listeners.signal})
}
