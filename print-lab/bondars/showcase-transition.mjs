function fit(width, height, box) {
  const scale = Math.min(box.width / width, box.height / height)
  return {
    x:box.x + (box.width - width*scale)/2, y:box.y + (box.height - height*scale)/2,
    width:width*scale, height:height*scale,
  }
}

// Measure the painted object inside its CSS box, including catalogue padding,
// object-position and hover scale. The flying copy has the source aspect ratio.
function painted(image, frame) {
  if (!image?.complete || !image.naturalWidth || !frame) return null
  const box = image.getBoundingClientRect()
  const crop = frame.getBoundingClientRect()
  if (box.width < 1 || box.height < 1 || crop.bottom <= 0 || crop.top >= innerHeight ||
      crop.right <= 0 || crop.left >= innerWidth) return null
  const css = getComputedStyle(image)
  const sx = box.width / (image.offsetWidth || box.width)
  const sy = box.height / (image.offsetHeight || box.height)
  const left = parseFloat(css.paddingLeft)*sx, right = parseFloat(css.paddingRight)*sx
  const top = parseFloat(css.paddingTop)*sy, bottom = parseFloat(css.paddingBottom)*sy
  const width = box.width-left-right, height = box.height-top-bottom
  const ratios = [width/image.naturalWidth,height/image.naturalHeight]
  const scale = css.objectFit === 'cover' ? Math.max(...ratios) : Math.min(...ratios)
  const w = image.naturalWidth*scale, h = image.naturalHeight*scale
  if (!(w > 0 && h > 0)) return null
  const [px,py] = css.objectPosition.split(' ').map(value => value.endsWith('%') ? parseFloat(value)/100 : .5)
  const x = box.x+left+(width-w)*px, y = box.y+top+(height-h)*py
  const clip = [Math.max(0,crop.top-y)/h, Math.max(0,x+w-crop.right)/w,
    Math.max(0,y+h-crop.bottom)/h, Math.max(0,crop.left-x)/w]
  return {x,y,width:w,height:h,src:image.currentSrc || image.src,clip:'inset(' + clip.map(v=>v*100+'%').join(' ') + ')'}
}

export function thumbnailFor(opener) {
  const frame = opener?.closest?.('.sc-image')
  if (frame) return painted(frame.querySelector('img'),frame)
  const image = opener?.closest?.('figure')?.querySelector('#hero-photo')
  return image ? painted(image,image.parentElement) : null
}

export function makePhotoMotion(dialog, stage) {
  const preference = matchMedia('(prefers-reduced-motion: reduce)')
  let flight = null, movement = null, outgoing = null, waiting = null
  stage.dataset.showcaseMotion = ''
  const enabled = () => !preference.matches && typeof stage.animate === 'function' && !document.hidden

  function stopEffects() {
    flight?.cancel(); flight = null
    movement?.cancel(); movement = null
    outgoing?.remove(); outgoing = null
  }
  preference.addEventListener('change',stopEffects)

  function fly(thumb, destination, returning) {
    if (!enabled() || !thumb || !destination?.width || !destination?.height) return
    const layer = document.createElement('div')
    if (!layer.showPopover) return
    const end = fit(thumb.width,thumb.height,destination)
    layer.className = 'sc-photo-flight'
    layer.dataset.showcaseFlight = returning ? 'return' : 'open'
    layer.popover = 'manual'
    layer.inert = true
    layer.setAttribute('aria-hidden','true')
    if (!returning) {
      // Keep visible controls and captions above the flight, even when the
      // source card starts below the modal or the browser is zoomed in.
      const box = dialog.getBoundingClientRect(), view = stage.getBoundingClientRect()
      const rect = (l,t,r,b) => 'M'+l+' '+t+'H'+r+'V'+b+'H'+l+'Z'
      const mask = rect(0,0,innerWidth,innerHeight) +
        rect(box.left,box.top,box.right,Math.max(box.top,Math.min(box.bottom,view.top))) +
        rect(box.left,Math.max(box.top,Math.min(box.bottom,view.bottom)),box.right,box.bottom)
      layer.style.clipPath = 'path(evenodd, "' + mask + '")'
    }
    const ghost = document.createElement('span')
    layer.append(ghost)
    Object.assign(ghost.style,{
      left:thumb.x+'px', top:thumb.y+'px', width:thumb.width+'px', height:thumb.height+'px',
      backgroundImage:'url(' + JSON.stringify(thumb.src) + ')',
    })
    const parent = returning ? document.body : dialog
    parent.append(layer)
    try { layer.showPopover() } catch { layer.remove(); return }
    const card = {transform:'none',clipPath:thumb.clip}
    const full = {
      transform:'translate(' + (end.x-thumb.x) + 'px,' + (end.y-thumb.y) + 'px) scale(' + end.width/thumb.width + ')',
      clipPath:'inset(0% 0% 0% 0%)',
    }
    const frames = returning
      ? [{...full,opacity:.8},{opacity:.94,offset:.60},{...card,opacity:1}]
      : [{...card,opacity:1},{opacity:.95,offset:.45},{...full,opacity:0}]
    const anim = ghost.animate(frames,{duration:returning ? 245 : 330,easing:'cubic-bezier(.2,.72,.23,1)',fill:'both'})
    flight = anim
    const remove = () => { layer.remove(); if (flight === anim) flight = null }
    anim.finished.then(remove,remove)
    return anim
  }

  function stopWaiting() {
    waiting?.abort()
    waiting = null
    stage.removeAttribute('aria-busy')
    stage.classList.remove('sc-image-loading')
  }

  function replace(node, direction = 0, thumb = null) {
    const old = direction && enabled() ? painted(stage.querySelector('img.sc-asset'),stage) : null
    stopEffects()
    stopWaiting()
    stage.querySelector('video')?.pause()
    stage.replaceChildren(node)
    if (!(node instanceof HTMLImageElement)) return
    if (!node.complete || !node.naturalWidth) {
      const request = new AbortController()
      waiting = request
      stage.setAttribute('aria-busy','true')
      let preview
      if (thumb) {
        preview = document.createElement('span')
        preview.className = 'sc-preview-pending'
        preview.setAttribute('aria-hidden','true')
        preview.style.backgroundImage = 'url(' + JSON.stringify(thumb.src) + ')'
        stage.prepend(preview)
      }
      const timer = setTimeout(()=>stage.classList.add('sc-image-loading'),200)
      request.signal.addEventListener('abort',()=>{ clearTimeout(timer); preview?.remove() },{once:true})
      const ready = () => { if (waiting === request) stopWaiting() }
      node.addEventListener('load',ready,{once:true,signal:request.signal})
      node.addEventListener('error',ready,{once:true,signal:request.signal})
    }
    if (!direction || !enabled() || !dialog.open) return
    const distance = Math.sign(direction)*Math.min(35,stage.clientWidth*.065)
    if (old) {
      const copy = document.createElement('span')
      const box = stage.getBoundingClientRect()
      copy.className = 'sc-outgoing-frame'
      copy.setAttribute('aria-hidden','true')
      Object.assign(copy.style,{left:old.x-box.x+'px',top:old.y-box.y+'px',width:old.width+'px',height:old.height+'px',
        backgroundImage:'url(' + JSON.stringify(old.src) + ')'})
      stage.append(copy)
      outgoing = copy
      const anim = copy.animate([{opacity:.85},{opacity:0,transform:'translateX('+ -distance +'px)'}],{duration:165,easing:'ease-out'})
      const remove = () => { copy.remove(); if (outgoing === copy) outgoing = null }
      anim.finished.then(remove,remove)
    }
    movement = node.animate([{transform:'translateX('+distance+'px)',opacity:.58},{transform:'none',opacity:1}],
      {duration:230,easing:'cubic-bezier(.18,.75,.22,1)'})
  }

  function destination() {
    const image = stage.querySelector('img.sc-asset')
    const box = stage.getBoundingClientRect(), viewport = dialog.getBoundingClientRect()
    if (box.bottom <= Math.max(viewport.top,0) || box.top >= Math.min(viewport.bottom,innerHeight)) return null
    return painted(image,stage) || box
  }
  return {
    replace,
    open(thumb) {
      if (!thumb || !fly(thumb,destination(),false)) return
      const photo = stage.querySelector('img.sc-asset')
      if (photo) movement = photo.animate([{opacity:.05},{opacity:.2,offset:.38},{opacity:1}],
        {duration:275,easing:'ease-out'})
    },
    prepareReturn(opener) {
      if (!enabled() || !thumbnailFor(opener)) return null
      const from = destination()
      return () => fly(thumbnailFor(opener),from,true)
    },
    reset() { stopEffects(); stopWaiting() },
    destroy() { stopEffects(); stopWaiting(); preference.removeEventListener('change',stopEffects) },
  }
}
