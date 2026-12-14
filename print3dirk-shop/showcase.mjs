/* Portfolio, studio journal and lightbox. All editor input is inserted as plain text. */
const icons = {
  expand: 'M6 4h14v14M20 4 4 20',
  close: 'M5 5l14 14m0-14L5 19',
  back: 'M20 12H4m7-7-7 7 7 7',
  next: 'M4 12h16m-7-7 7 7-7 7',
  play: 'M7 4v16l13-8Z',
  camera: 'M3 6h4l2-3h6l2 3h4a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1ZM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  more: 'M12 3v18M3 12h18',
  zoom: 'M10 6v8M6 10h8m1 5 6 6M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
  unzoom: 'M6 10h8m1 5 6 6M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
}
const plural = new Intl.PluralRules('ru')
const noun = {one:'работу', few:'работы', many:'работ', other:'работы'}
const pad = n => String(n).padStart(2,'0')
const byId = id => document.getElementById(id)
const clean = value => typeof value === 'string' ? value.trim() : ''
// Keep the series tied to the exact bundled cover, never to an editable title or post URL.
const houseAlbum = [
  ['439_2','Готовая фигурка','Фигурка в синем пиджаке с тростью на круглой чёрной подставке.'],
  ['435_1','После печати','Серая заготовка до росписи. На рубашке уже видны пуговицы, на пиджаке — карманы.'],
  ['439_1','После росписи','Вид спереди. Фигурка ещё без чёрной подставки.'],
  ['439_3','Сборка','Фигурка установлена на подставку. С этого ракурса хорошо видны трость и складки одежды.'],
  ['439_4','Роспись лица','Крупный план. Видны отдельные волоски бороды и красно-белая капсула на языке.']
].map(([key,stage,alt])=>({image:'./assets/house-'+key+'.jpg',stage,alt}))
const houseCover = new URL(houseAlbum[0].image,import.meta.url).href
function el(tag, name = '', text = '') {
  const node = document.createElement(tag)
  if (name) node.className = name
  if (text) node.textContent = text
  return node
}
function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  const path = document.createElementNS(svg.namespaceURI, 'path')
  svg.setAttribute('viewBox','0 0 24 24')
  svg.setAttribute('aria-hidden','true')
  svg.setAttribute('class','sc-symbol')
  path.setAttribute('d',icons[name])
  svg.append(path)
  return svg
}
function button(className, label, glyph) {
  const node = el('button',className)
  node.type = 'button'
  node.setAttribute('aria-label',label)
  if (glyph) node.append(icon(glyph))
  return node
}

function href(value) {
  if (!clean(value)) return null
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.username && !url.password ? url : null
  } catch { return null }
}
function source(value) {
  if (!clean(value)) return ''
  try {
    const url = new URL(value, document.baseURI)
    return ['blob:', 'https:'].includes(url.protocol) || (url.origin === location.origin && ['http:','file:'].includes(url.protocol)) ? url.href : ''
  } catch { return '' }
}
function external(url, label, name) {
  const link = el('a',name,label)
  link.href = url.href
  link.target = '_blank'
  link.rel = 'noopener noreferrer'
  link.append(icon('expand'))
  return link
}
function normalize(items, works) {
  return (Array.isArray(items) ? items : []).filter(Boolean).map(row => {
    const video = !works && row.kind === 'video'
    const item = {
      video, works, src:source(works ? row.image : row.src), url:href(row.url),
      originalImage:works ? row.image : null,
      name:clean(row.title) || (video ? 'Видео из мастерской' : 'Работа мастерской'),
      category:works ? clean(row.category) : (video ? 'Видео' : 'Фото'),
      description:clean(row.description), failed:false
    }
    if (works && item.src===houseCover) {
      item.album = houseAlbum.map(({image,stage,alt},index)=>({
        ...item,stage,alt,src:new URL(image,import.meta.url).href,
        url:index===1 && item.url?.href==='https://t.me/print3dirk/439' ? href('https://t.me/print3dirk/435') : item.url,
        description:index ? alt : (item.description || alt)
      }))
    }
    return item
  })
}
function drawing(video, error = false) {
  const plate = el('span','sc-placeholder ' + (video ? 'sc-nozzle' : 'sc-layers'))
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg')
  svg.setAttribute('aria-hidden','true')
  svg.setAttribute('viewBox','0 0 280 150')
  // Only fixed vector artwork, never content from the editor.
  svg.innerHTML = video ?
    '<path d="M37 20h206M37 25h206M36 116l108-24 103 24-105 27zM36 116v5l106 27 105-27v-5M60 25v84m160-84v84"/><path class="sc-signal" d="m88 112 55-13 51 13-54 15zM88 112v-14l55-12 51 12v14m-106-14 52 15 54-15m-106 5 52 15 54-15m-106 5 52 15 54-15"/><g class="sc-head"><path d="M108 12h64v40h-64zM115 52h50v10h-50zm9 10 5 8h22l5-8M115 19h23v26h-23zm29 0h19v26h-19zm-24 6h13m-13 5h13m-13 5h13m19-8h7m-7 7h7"/><path class="sc-signal" d="m134 70 4 8h4l4-8zM140 78v18"/></g>' :
    '<g class="sc-top-layer"><path d="m140 11 86 31-86 32-86-32zM54 42v6l86 32 86-32v-6"/><ellipse cx="140" cy="42" rx="33" ry="12"/><path d="M110 46q30-14 60 0M140 74v6"/></g><path class="sc-signal" d="m76 67-22 8 86 32 86-32-22-8M54 75v6l86 32 86-32v-6m-86 32v6"/><path d="m76 100-22 8 86 32 86-32-22-8M54 108v6l86 32 86-32v-6M140 140v6M54 53v16m172-16v16M54 86v16m172-16v16"/>'
  plate.append(svg,el('span','sc-prepare',error ? (video?'Видео недоступно':'Фото недоступно') : (video?'Видео готовится':'Фото готовится')))
  return plate
}

function loadedAsset(item, full, onError, observer, eager=false) {
  if (!item.src || item.failed) return drawing(item.video,item.failed)
  const asset = el(item.video?'video':'img','sc-asset')
  if (item.video) {
    asset.setAttribute('aria-label',item.name)
    asset.controls = full
    asset.playsInline = true
    asset.preload = full ? 'auto' : 'metadata'
    if (!full) {
      asset.tabIndex = -1
      asset.muted = true
      asset.setAttribute('aria-hidden','true')
    }
  } else {
    asset.alt = full ? item.alt || item.name : ''
    asset.decoding = 'async'
    asset.loading = full || eager ? 'eager' : 'lazy'
    asset.draggable = false
  }
  asset.addEventListener('error',() => {
    if (!asset.isConnected) return
    if (!full) item.failed = true
    asset.replaceWith(drawing(item.video,true))
    onError()
  }, {once:true})
  if (!full && item.video && observer) {
    asset.dataset.src = item.src
    observer.observe(asset)
  } else asset.src = item.src
  return asset
}

function makeViewer(telegram) {
  const dialog = el('dialog','sc-dialog')
  dialog.setAttribute('aria-labelledby','sc-viewer-title')
  const hero = el('div','sc-viewer-stage')
  const title = el('h3')
  title.id = 'sc-viewer-title'
  const details = el('p','sc-viewer-detail')
  const footer = el('div','sc-viewer-footer')
  const actions = el('div','sc-viewer-source')
  const toolbar = el('div','sc-viewer-head')
  const position = el('span','sc-viewer-position')
  const category = el('span','sc-viewer-category')
  const prev = button('sc-step sc-previous','Предыдущая работа','back')
  const next = button('sc-step sc-next','Следующая работа','next')
  const zoom = button('sc-step sc-zoom','Увеличить фото','zoom')
  const close = button('sc-step sc-viewer-close','Закрыть просмотр','close')
  const caption = el('div','sc-caption')
  const stage = el('p','sc-stage-name')
  stage.hidden = true
  const strip = el('div','sc-strip')
  strip.hidden = true
  strip.setAttribute('role','group')
  strip.setAttribute('aria-label','Фотографии работы')
  const status = el('span','sc-assistive')
  status.setAttribute('role','status')
  status.setAttribute('aria-atomic','true')
  toolbar.append(position,category,prev,next,zoom,close)
  caption.append(stage,title,details)
  footer.append(caption,actions)
  dialog.append(toolbar,hero,strip,footer,status)
  document.body.append(dialog)
  let current = [], index = 0, opener = null, lock, start = null, enlarged = false
  let panX = 0, panY = 0
  function resetZoom(v=false) {
    enlarged = v
    zoom.setAttribute('aria-pressed',String(v))
    zoom.setAttribute('aria-label',v?'Уменьшить фото':'Увеличить фото')
    zoom.replaceChildren(icon(v?'unzoom':'zoom'))
    hero.classList.toggle('sc-enlarged',v)
    panX = panY = 0
    pan(0,0)
  }
  function pan(x,y) {
    const img = hero.querySelector('img')
    if (!img) return
    if (!enlarged) { img.style.removeProperty('transform');return }
    const ratio = Math.min(hero.clientWidth / img.naturalWidth, hero.clientHeight / img.naturalHeight)
    const limitX = Math.max(0,img.naturalWidth * ratio - hero.clientWidth/2)
    const limitY = Math.max(0,img.naturalHeight * ratio - hero.clientHeight/2)
    panX = Math.max(-limitX,Math.min(x,limitX))
    panY = Math.max(-limitY,Math.min(y,limitY))
    img.style.transform = 'translate(' + panX + 'px,' + panY + 'px) scale(2)'
  }
  function toggle() {
    if (!zoom.hidden && hero.querySelector('img')?.naturalWidth) resetZoom(!enlarged)
  }
  function releaseVideo() {
    const video = hero.querySelector('video')
    if (video) {
      video.pause()
      video.removeAttribute('src')
      video.load()
    }
  }
  function enterAlbum(item) {
    current = item.album
    index = 0
    strip.replaceChildren()
    current.forEach((photo,i)=>{
      const thumb = button('sc-thumb','Фото '+(i+1)+' из '+current.length+'. '+photo.stage)
      const img = el('img')
      img.src = photo.src
      img.alt = ''
      img.draggable = false
      thumb.append(img)
      thumb.addEventListener('click',()=>{
        if (index!==i) { index=i;show() }
      })
      strip.append(thumb)
    })
  }
  function show() {
    const item = current[index]
    const inAlbum = !!item.stage
    dialog.classList.toggle('sc-static',inAlbum || !!item.album)
    dialog.classList.toggle('sc-album',inAlbum)
    strip.hidden = stage.hidden = !inAlbum
    if (inAlbum) {
      stage.textContent = item.stage
      Array.from(strip.children).forEach((thumb,i)=>thumb.setAttribute('aria-current',String(i===index)))
    }
    releaseVideo()
    start = null
    resetZoom()
    const asset = loadedAsset(item,true,()=>{
      zoom.hidden=true
      actions.querySelector('.sc-estimate:not(.sc-open-album)')?.remove()
      actions.hidden = !actions.childElementCount
    })
    hero.classList.toggle('sc-video',item.video)
    hero.replaceChildren(asset)
    prev.hidden = next.hidden = current.length < 2
    prev.setAttribute('aria-label',inAlbum?'Предыдущее фото':'Предыдущая работа')
    next.setAttribute('aria-label',inAlbum?'Следующее фото':'Следующая работа')
    zoom.hidden = item.video || item.failed || inAlbum || !!item.album
    title.textContent = item.name
    details.textContent = item.description
    details.hidden = !item.description
    position.textContent = pad(index+1) + ' / ' + pad(current.length)
    category.textContent = item.category
    status.textContent = (inAlbum?'Фото ':'Работа ') + (index+1) + ' из ' + current.length + '. ' + item.name +
      (inAlbum ? '. '+item.stage+'. '+item.alt : '')
    if (item.video) asset.play?.().catch(()=>{})
    actions.replaceChildren()
    if (item.album) {
      // Reaching the cover from another work keeps the ordinary portfolio arrows.
      const open = button('sc-estimate sc-open-album','Открыть серию фото','camera')
      open.append('Все '+item.album.length+' фото')
      open.addEventListener('click',()=>{enterAlbum(item);show();strip.firstElementChild.focus({preventScroll:true})})
      actions.append(open)
    }
    const target = href(telegram)
    if (item.works && target?.hostname === 't.me' && !target.port && /^\/[\w]+\/?$/.test(target.pathname)) {
      target.search = ''
      target.hash = ''
      if (new URLSearchParams(location.search).get('demo') !== '1') {
        target.searchParams.set('text','Здравствуйте! Хочу обсудить похожий заказ по работе «'+item.name+'».')
      }
      actions.append(external(target,'Обсудить похожий заказ','sc-discuss'))
    }
    if (item.works && !item.video && item.src && !item.failed) {
      const estimateLabel = inAlbum && index>0 ? 'Оценить по обложке' : 'Оценить по фото'
      const estimate = button('sc-estimate',estimateLabel,'camera')
      estimate.append(estimateLabel)
      estimate.addEventListener('click',()=>{
        if (!dialog.open || current[index] !== item) return
        const detail = {image:item.originalImage,title:item.name}
        dismiss()
        window.dispatchEvent(new CustomEvent('azbuka:work-photo',{detail}))
      })
      actions.append(estimate)
    }
    if (item.url) actions.append(external(item.url,'Публикация мастера','sc-source'))
    actions.hidden = !actions.childElementCount
    dialog.scrollTop = 0
  }
  function move(delta) {
    if (current.length < 2) return
    index = (index+delta+current.length)%current.length
    show()
  }
  function release() {
    if (dialog.open || lock === undefined) return
    releaseVideo()
    hero.replaceChildren()
    strip.replaceChildren()
    document.documentElement.style.overflow = lock
    lock = undefined
    if (opener?.isConnected) opener.focus({preventScroll:true})
    current = []
    opener = start = null
  }
  function dismiss() {
    if (dialog.open) dialog.close()
    release()
  }
  zoom.addEventListener('click',toggle)
  prev.addEventListener('click',()=>move(-1))
  next.addEventListener('click',()=>move(1))
  close.addEventListener('click',dismiss)
  dialog.addEventListener('close',release)
  dialog.addEventListener('cancel',e=>{ e.preventDefault();dismiss() })
  dialog.addEventListener('click',e=>{
    if (e.target !== dialog) return
    const box = dialog.getBoundingClientRect()
    if (e.clientX<box.left || e.clientX>box.right || e.clientY<box.top || e.clientY>box.bottom) dismiss()
  })
  dialog.addEventListener('keydown',e=>{
    if (e.target.closest('video') || e.altKey || e.ctrlKey || e.metaKey) return
    if (enlarged && ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)) {
      e.preventDefault()
      pan(panX + (e.key==='ArrowRight'?-56:e.key==='ArrowLeft'?56:0),panY + (e.key==='ArrowDown'?-56:e.key==='ArrowUp'?56:0))
    } else if (['ArrowLeft','ArrowRight'].includes(e.key)) {
      e.preventDefault()
      move(e.key==='ArrowLeft'?-1:1)
    }
  })
  hero.addEventListener('pointerdown',e=>{
    if (!e.isPrimary || e.button !== 0 || !e.target.closest('img')) return
    start = {id:e.pointerId,x:e.clientX,y:e.clientY,panX,panY}
    hero.setPointerCapture?.(e.pointerId)
  })
  hero.addEventListener('pointermove',e=>{
    if (enlarged && start && start.id === e.pointerId) pan(start.panX+e.clientX-start.x,start.panY+e.clientY-start.y)
  })
  hero.addEventListener('pointercancel',()=>{start=null})
  hero.addEventListener('pointerup',e=>{
    if (!start || e.pointerId !== start.id) return
    const dx=e.clientX-start.x,dy=e.clientY-start.y
    start=null
    if (Math.hypot(dx,dy)<6) toggle()
    else if (!enlarged && Math.abs(dx)>44 && Math.abs(dx)>Math.abs(dy)*1.5) move(dx>0?-1:1)
  })
  return {
    open(items,item,trigger) {
      current = items.filter(entry=>entry.src && !entry.failed)
      index = current.indexOf(item)
      if (index<0 || !dialog.isConnected) return false
      if (item.album) enterAlbum(item)
      dialog.classList.toggle('sc-static',!!item.album)
      opener = trigger
      if (!dialog.open) {
        lock = document.documentElement.style.overflow
        dialog.showModal()
        document.documentElement.style.overflow = 'hidden'
      }
      show()
      close.focus({preventScroll:true})
      return true
    },
    destroy() { dismiss();dialog.remove() }
  }
}

function card(item, collection, viewer, observer, i) {
  const tile = el('article','sc-card')
  tile.style.setProperty('--sc-delay',Math.min(i%6,5)*40+'ms')
  const available = !!item.src && !item.failed
  const media = available ? button('sc-image','Открыть «'+item.name+'»') : el('div','sc-image')
  const caption = el('div','sc-card-copy')
  if (item.category) caption.append(el('p','sc-kicker',item.category))
  caption.append(el('h3','sc-card-title',item.name))
  if (!item.works && item.description) caption.append(el('p','sc-description',item.description))
  const failed = () => {
    tile.classList.add('sc-queued')
    const box = el('div','sc-image')
    box.append(drawing(item.video,true))
    media.replaceWith(box)
  }
  media.append(loadedAsset(item,false,failed,observer,item.works && i<2))
  if (available) {
    if (item.album) {
      tile.classList.add('sc-series')
      const count = item.album.length+' фото'
      media.setAttribute('aria-label','Открыть «'+item.name+'», '+count)
      const badge=el('span','sc-series-count',count)
      badge.prepend(icon('camera'))
      media.append(badge)
    }
    const mark = el('span','sc-media-action'+(item.video?' sc-play':''))
    mark.append(icon(item.video?'play':'expand'))
    media.append(mark)
    media.addEventListener('click',()=>viewer.open(collection,item,media))
  } else tile.classList.add('sc-queued')
  tile.append(media,caption)
  return tile
}

function gallery(root,items,viewer,isWork,observer) {
  if (!root || !items.length) return
  const grid = el('div','sc-grid '+(isWork?'sc-works':'sc-media'))
  grid.id = root.id+'-grid'
  const live = el('span','sc-assistive')
  live.setAttribute('role','status')
  const more = button('sc-more','Показать ещё')
  more.setAttribute('aria-controls',grid.id)
  let selected = items
  const batchSize = isWork ? 6 : 4
  function append() {
    const from = grid.childElementCount
    selected.slice(from,from+batchSize).forEach((item,index)=>grid.append(card(item,selected,viewer,observer,from+index)))
    grid.dataset.size = grid.childElementCount
    // Close odd collections with a three-up row rather than stretching one photo.
    grid.classList.toggle('sc-odd',grid.childElementCount > 1 && grid.childElementCount % 2 === 1)
    const left = selected.length-grid.childElementCount
    more.hidden = !left
    if (left) {
      const n = Math.min(left,batchSize)
      const label = 'Показать ещё ' + n + (isWork?' '+noun[plural.select(n)]:'')
      more.replaceChildren(icon('more'),label)
      more.setAttribute('aria-label',label)
    }
    live.textContent = 'Показано '+grid.childElementCount+' из '+selected.length
  }
  more.addEventListener('click',()=>{
    const first = grid.childElementCount
    append()
    const tile = grid.children[first]
    if (!tile) return
    const focus = tile.querySelector('button') || tile
    if (focus === tile) focus.tabIndex = -1
    focus.focus({preventScroll:true})
    tile.scrollIntoView({block:'nearest'})
  })
  const categories = [...new Set(items.map(item=>item.category).filter(Boolean))]
  if (isWork && categories.length > 1) {
    const filters = el('div','sc-filters')
    filters.setAttribute('role','group')
    filters.setAttribute('aria-label','Категории работ')
    for (const category of ['',...categories]) {
      const action = button('sc-filter',category||'Все работы')
      const matches = category ? items.filter(x=>x.category===category) : items
      action.setAttribute('aria-pressed',String(!category))
      action.setAttribute('aria-controls',grid.id)
      action.append(category||'Все работы',el('span','sc-qty',pad(matches.length)))
      action.addEventListener('click',()=>{
        if (selected === matches) return
        selected = matches
        for (const child of filters.children) child.setAttribute('aria-pressed',String(child===action))
        grid.replaceChildren()
        append()
      })
      filters.append(action)
    }
    root.append(filters)
  }
  append()
  root.append(grid,more,live)
}

let active = null
export function openWorkPhoto(urlOrImage, trigger=document.activeElement) {
  if (!active || !urlOrImage) return false
  const url = source(urlOrImage)
  const item = active.works.find(entry=>entry.src===url || entry.url?.href===url)
  return !!item && active.viewer.open(active.works,item,trigger)
}
export function mountShowcase(content={}) {
  active?.dispose()
  const works = normalize(content.works,true)
  const media = normalize(content.media,false)
  const reviews = (content.reviews||[]).filter(row=>clean(row?.text))
  const entries = (content.faq||[]).filter(row=>clean(row?.question)&&clean(row?.answer))
  const viewer = makeViewer(content.contact?.telegram)
  const observer = typeof IntersectionObserver === 'function' ? new IntersectionObserver(records=>{
    for (const {target,isIntersecting} of records) if (isIntersecting) {
      if (target.isConnected && target.dataset.src) target.src = target.dataset.src
      observer.unobserve(target)
    }
  },{rootMargin:'280px'}) : null
  const section = (id,rows) => {
    const host = byId(id+'-body')
    if (byId(id)) byId(id).hidden = !rows.length
    host?.replaceChildren()
    return host
  }
  gallery(section('works',works),works,viewer,true,observer)
  gallery(section('media',media),media,viewer,false,observer)
  const reviewsHost = section('reviews',reviews)
  if (reviewsHost && reviews.length) {
    const grid = el('div','sc-review-grid')
    for (const review of reviews) {
      const block = el('figure','sc-review')
      block.append(el('blockquote','',review.text),el('figcaption','',review.name))
      grid.append(block)
    }
    reviewsHost.append(grid)
  }
  const faq = section('faq',entries)
  if (faq) {
    for (const item of entries) {
      const details = el('details','sc-faq')
      const summary = el('summary','',item.question)
      summary.append(icon('more'))
      details.append(summary,el('p','',item.answer))
      faq.append(details)
    }
  }
  function dispose() {
    if (active?.viewer !== viewer) return
    observer?.disconnect()
    viewer.destroy()
    for (const id of ['works','media','reviews','faq']) byId(id+'-body')?.replaceChildren()
    active=null
  }
  active = {viewer,works,dispose}
  return dispose
}
