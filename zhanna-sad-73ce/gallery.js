const motion = matchMedia('(prefers-reduced-motion: reduce)')
const serial = n => String(n).padStart(2,'0')
const ease = 'cubic-bezier(.16,.78,.24,1)'
let cleanup

function animate(el, frames, duration) {
  if (!motion.matches && el.animate) return el.animate(frames, {duration,easing:ease})
}

export function renderGallery(root, media, {esc,mediaURL,icon,openModal}) {
  cleanup?.()
  root.replaceChildren()
  if (!media.length) return
  const life = new AbortController()
  const {signal} = life
  const popup = document.getElementById('popup')
  const frames = []
  const arrows = (prev,next) => '<button type="button" class="round film-prev" aria-label="'+prev+'">'+icon('prev')+'</button>'+
    '<button type="button" class="round film-next" aria-label="'+next+'">'+icon('next')+'</button>'
  media.forEach((item,i)=>{
    const src = mediaURL(item.url), poster = mediaURL(item.poster)
    const movie = item.type==='video', cover = movie ? poster : src || poster
    const status = src ? (movie?'Видео':'Фото') : (movie?'Скоро видео':'Скоро альбом')
    const viewable = Boolean(src||cover)
    const el = document.createElement(viewable?'button':'article')
    el.className='shot'+(src?'':' placeholder')
    const image=cover?'<img loading="lazy" decoding="async" src="'+esc(cover)+'" alt="">':src?
      '<video src="'+esc(src)+'#t=0.1" playsinline muted preload="metadata"></video>':'<span class="film-empty">'+icon('photo')+'</span>'
    el.innerHTML='<span class="crop">'+image+
      '<span class="media-caption">'+icon(src&&movie?'play':'photo')+esc(status)+'</span>'+
      (viewable?'<span class="film-reveal">'+icon('external')+'</span>':'')+'</span>'+
      '<span class="media-name"><small aria-hidden="true">'+serial(i+1)+'</small>'+esc(item.title)+'</span>'
    if (viewable) {
      const index=frames.push({src,cover,poster,movie,status,item})-1
      el.type='button'
      el.setAttribute('aria-haspopup','dialog')
      el.setAttribute('aria-label',(src?'Открыть':'Открыть обложку')+' «'+item.title+'». '+status)
      el.onclick=()=>{el.focus({preventScroll:true});open(index)}
    }
    root.append(el)
  })

  const browse=document.createElement('div')
  browse.className='film-browse'
  browse.innerHTML=arrows('Прокрутить галерею назад','Прокрутить галерею вперёд')
  root.before(browse)
  const [back,forward]=browse.children
  const update=()=>{
    const overflow=root.scrollWidth-root.clientWidth
    browse.hidden=overflow<3
    back.disabled=root.scrollLeft<2
    forward.disabled=overflow-root.scrollLeft<2
  }
  const scroll=direction=>{
    const distance=root.children[1]?.offsetLeft-root.children[0].offsetLeft
    if(distance)root.scrollBy({left:direction*distance,behavior:motion.matches?'instant':'smooth'})
  }
  back.onclick=()=>scroll(-1)
  forward.onclick=()=>scroll(1)
  const resize=new ResizeObserver(update)
  resize.observe(root)
  root.addEventListener('scroll',update,{passive:true,signal})
  update()

  let viewer
  cleanup=()=>{
    life.abort()
    resize.disconnect()
    browse.remove()
    if(viewer?.isConnected && popup.open){
      viewer.querySelector('video')?.pause()
      popup.close()
    }
  }
  function open(initial){
    const multi=frames.length>1
    const thumbs=frames.map(({item,cover,movie},i)=>'<button type="button" class="film-thumb" data-index="'+i+'" aria-label="Открыть кадр '+(i+1)+'. '+esc(item.title)+'">'+
      (cover?'<img loading="lazy" alt="" src="'+esc(cover)+'">':icon(movie?'play':'photo'))+'</button>').join('')
    openModal('<div class="film-view" role="region" aria-label="Просмотр галереи">'+
      '<div class="film-stage"></div><div class="film-panel">'+
      '<div class="film-meter"><span></span><i aria-hidden="true"></i></div>'+
      '<div class="film-copy" aria-live="polite" aria-atomic="true"><h2 id="modal-heading">'+esc(frames[initial].item.title)+'</h2></div>'+
      (multi?'<div class="film-buttons">'+arrows('Предыдущий кадр','Следующий кадр')+'</div><div class="film-strip">'+thumbs+'</div>':'')+
      '</div></div>', 'media')
    viewer=popup.querySelector('.film-view')
    const stage=viewer.querySelector('.film-stage')
    const copy=viewer.querySelector('.film-copy')
    const meter=viewer.querySelector('.film-meter')
    const strip=viewer.querySelector('.film-strip')
    popup.addEventListener('close',()=>stage.querySelector('video')?.pause(),{once:true,signal})
    let cursor=initial, drag, incoming
    function paint(next, direction=0){
      cursor=(next+frames.length)%frames.length
      const {src,poster,cover,movie,status,item}=frames[cursor]
      const video=movie&&src
      const frame=document.createElement(video?'video':'img')
      if(video){
        frame.playsInline=true
        frame.controls=true
        frame.preload='metadata'
        frame.setAttribute('aria-label',item.title)
        if(poster)frame.poster=poster
      } else {
        frame.alt=(src?'':'Обложка. ')+item.title
        frame.draggable=false
      }
      frame.onerror=()=>{
        if(frame.parentNode!==stage)return
        const msg=document.createElement('span')
        msg.className='film-error'
        msg.textContent='Не удалось открыть '+(video?'видео.':'фотографию.')
        frame.replaceWith(msg)
      }
      frame.src=video?src:cover
      const old=stage.firstElementChild
      old?.pause?.()
      incoming?.cancel()
      stage.replaceChildren(frame)
      if(old&&direction&&!motion.matches){
        const ghost=document.createElement('div')
        ghost.className='film-ghost'
        ghost.setAttribute('inert','')
        ghost.setAttribute('aria-hidden','true')
        ghost.append(old)
        stage.append(ghost)
        const leave=animate(ghost,[{transform:'translateX(0)',opacity:1},{transform:'translateX('+(-25*direction)+'%)',opacity:0}],390)
        if(leave)leave.finished.then(()=>ghost.remove(),()=>ghost.remove())
        else ghost.remove()
        incoming=animate(frame,[{transform:'translateX('+(40*direction)+'%)',opacity:.25},{transform:'none',opacity:1}],490)
      }
      copy.innerHTML='<span class="film-kind">'+(src?'':'Обложка · ')+status+'</span>'+
        '<h2 id="modal-heading">'+esc(item.title)+'</h2>'+(item.description?'<p>'+esc(item.description)+'</p>':'')
      copy.scrollTop=0
      copy.tabIndex=copy.scrollHeight>copy.clientHeight?0:-1
      animate(copy,[{transform:'translateY(12px)',opacity:.25},{transform:'none',opacity:1}],420)
      meter.firstElementChild.textContent=serial(cursor+1)+' / '+serial(frames.length)
      meter.lastElementChild.style.transform='scaleX('+((cursor+1)/frames.length)+')'
      if(strip){
        for(const [i,thumb] of Array.from(strip.children).entries()){
          thumb.tabIndex=i===cursor?0:-1
          if(i===cursor)thumb.setAttribute('aria-current','true')
          else thumb.removeAttribute('aria-current')
        }
        const thumb=strip.children[cursor]
        if(strip.contains(document.activeElement))thumb.focus({preventScroll:true})
        const x=thumb.offsetLeft-(strip.clientWidth-thumb.clientWidth)/2
        strip.scrollTo({left:x,behavior:motion.matches||!direction?'instant':'smooth'})
      }
      popup.scrollTop=0
    }
    paint(initial)
    if(!multi)return
    const advance=step=>paint(cursor+step,step)
    viewer.querySelector('.film-prev').onclick=()=>advance(-1)
    viewer.querySelector('.film-next').onclick=()=>advance(1)
    strip.onclick=e=>{
      const thumb=e.target.closest('.film-thumb')
      if(!thumb)return
      const next=Number(thumb.dataset.index)
      if(next!==cursor)paint(next,Math.sign(next-cursor))
    }
    function key(e){
      if(!stage.isConnected||e.target.closest('video')||e.ctrlKey||e.altKey||e.metaKey)return
      if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return
      e.preventDefault()
      if(e.key==='Home')paint(0,-1)
      else if(e.key==='End')paint(frames.length-1,1)
      else advance(e.key==='ArrowRight'?1:-1)
    }
    popup.addEventListener('keydown',key,{signal})
    popup.addEventListener('close',()=>popup.removeEventListener('keydown',key),{once:true,signal})
    // Leave pinch zoom, vertical scrolling and the native video controls alone.
    viewer.onpointerdown=e=>{
      const zone=e.target.closest('.film-stage,.film-copy')
      if(!zone||!e.isPrimary||e.button!==0||e.target.closest('video'))return
      zone.setPointerCapture(e.pointerId)
      drag={x:e.clientX,y:e.clientY,id:e.pointerId}
    }
    viewer.onpointercancel=()=>{drag=null}
    viewer.onpointerup=e=>{
      if(drag?.id!==e.pointerId)return
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y
      drag=null
      if(Math.abs(dx)>44&&Math.abs(dx)>1.45*Math.abs(dy))advance(dx<0?1:-1)
    }
  }
}

