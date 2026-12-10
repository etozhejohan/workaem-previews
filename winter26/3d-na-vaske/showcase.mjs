import { makePhotoMotion, thumbnailFor } from './showcase-transition.mjs?v=fc21fce8149a3b03'

function element(tag, className, value) {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (value) node.textContent = value
  return node
}

function button(className, label) {
  const node = element('button', className)
  node.type = 'button'
  node.setAttribute('aria-label', label)
  return node
}

function publicUrl(value) {
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' || url.username || url.password) return null
    return url
  } catch {
    return null
  }
}

function sourceLink(value) {
  const url = publicUrl(value)
  if (!url) return null
  const node = element('a', 'sc-source', url.hostname === 't.me' ? 'Публикация в Telegram' : 'Посмотреть публикацию')
  node.href = url.href
  node.target = '_blank'
  node.rel = 'noopener noreferrer'
  return node
}

const asset = name => new URL('./assets/' + name + '.webp', import.meta.url).href
const albumCovers = [
  ['studio-a2','studio-a2'], ['wheelchair','wheelchair'],
  ...['architecture','keyring','instrument-case','giraffe','map','hairclip','relief','statuette']
    .map(name => ['work-' + name,name]),
]
const workPreviews = new Map([
  [asset('panther'), {style:'panther', src:asset('panther-cutout')}],
  [asset('venza'), {style:'venza', src:asset('venza-cutout')}],
  ...albumCovers.map(([original,cover]) => [asset(original), {style:cover, src:asset('product-cover-' + cover)}]),
])
const additionalViews = new Map([
  ['studio-a2', {label:'Надпись крупно', src:asset('a2-presentation'), background:'sand'}],
  ['wheelchair', {label:'В использовании', src:asset('product-cover-wheelchair')}],
  ['keyring', {label:'Другой ракурс', src:asset('product-cover-keyring')}],
  ['relief', {label:'До покраски', src:asset('product-cover-relief')}],
])

function builtInPreview(src) {
  try { return workPreviews.get(new URL(src, document.baseURI).href) }
  catch { return undefined }
}

function discussionLink(contact, item) {
  if (!item.portfolioWork || !contact) return null
  const url = publicUrl(contact)
  if (!url || url.hostname !== 't.me' || url.port || url.search || url.hash ||
      !/^\/[A-Za-z0-9_]+\/?$/.test(url.pathname)) return null
  if (new URLSearchParams(location.search).get('demo') !== '1') {
    url.searchParams.set('text', 'Здравствуйте! Хочу обсудить похожий заказ: «' + item.title + '».')
  }
  const node = element('a','sc-discuss','Обсудить похожий заказ')
  node.href = url.href
  node.target = '_blank'
  node.rel = 'noopener noreferrer'
  node.setAttribute('aria-label','Обсудить похожий заказ в Telegram, в новой вкладке')
  return node
}

function placeholder(kind, message) {
  const node = element('div', 'sc-placeholder sc-placeholder--' + kind)
  const drawing = element('span', 'sc-blueprint')
  drawing.setAttribute('aria-hidden', 'true')
  for (let i = 0; i < 3; i++) drawing.append(element('i'))
  node.append(drawing, element('span', 'sc-placeholder-text', message))
  return node
}

function displayAsset(item, full = false) {
  const isVideo = item.kind === 'video'
  if (!item.src) return placeholder(item.kind, isVideo ? 'Видео готовится' : 'Фото готовится')
  const media = element(isVideo ? 'video' : 'img', 'sc-asset')
  let previewSrc = !full && item.preview?.src
  if (isVideo) {
    media.preload = 'metadata'
    media.playsInline = true
    media.muted = !full
    media.controls = full
    media.setAttribute('aria-label', item.title)
    if (!full) media.tabIndex = -1
  } else {
    media.alt = full ? item.title : ''
    media.loading = full ? 'eager' : 'lazy'
    media.decoding = 'async'
  }
  function onError() {
    if (previewSrc) {
      previewSrc = ''
      media.closest('.sc-image')?.removeAttribute('data-frame')
      media.src = item.src
      return
    }
    media.removeEventListener('error', onError)
    const failed = placeholder(item.kind, isVideo ? 'Видео недоступно' : 'Фото недоступно')
    const opener = media.closest('button.sc-image')
    if (opener) {
      const box = element('div', 'sc-image')
      box.append(failed)
      opener.replaceWith(box)
    } else {
      media.replaceWith(failed)
    }
  }
  media.addEventListener('error', onError)
  media.src = previewSrc || item.src
  return media
}

function makeViewer(contact) {
  const dialog = element('dialog', 'sc-dialog')
  dialog.setAttribute('aria-labelledby', 'sc-viewer-title')
  const head = element('div', 'sc-viewer-head')
  const position = element('span', 'sc-viewer-position')
  const live = element('span', 'sc-assistive')
  live.setAttribute('role', 'status')
  live.setAttribute('aria-live', 'polite')
  live.setAttribute('aria-atomic', 'true')
  const close = button('sc-viewer-close', 'Закрыть просмотр')
  close.textContent = 'Закрыть'
  const visual = element('div', 'sc-viewer-stage')
  const motion = makePhotoMotion(dialog,visual)
  visual.id = 'sc-viewer-image'
  const views = element('div', 'sc-frame-controls')
  views.hidden = true
  views.setAttribute('role','group')
  views.setAttribute('aria-label','Снимки работы')
  const original = element('button','sc-frame-option','Исходное фото')
  const alternate = element('button','sc-frame-option')
  for (const option of [original,alternate]) {
    option.type = 'button'
    option.setAttribute('aria-controls',visual.id)
    views.append(option)
  }
  const footer = element('div', 'sc-viewer-footer')
  const copy = element('div', 'sc-viewer-copy')
  const badge = element('p', 'sc-kicker')
  const title = element('h3')
  title.id = 'sc-viewer-title'
  const detail = element('p', 'sc-viewer-detail')
  const source = element('div', 'sc-viewer-source')
  const steps = element('div', 'sc-steps')
  const previous = button('sc-step sc-previous', 'Предыдущая работа')
  const next = button('sc-step sc-next', 'Следующая работа')
  head.append(position, live, close)
  steps.append(previous, next)
  copy.append(badge, title, detail, source)
  footer.append(copy, steps)
  dialog.append(head, visual, views, footer)
  document.body.append(dialog)
  let items = []
  let index = 0
  let trigger = null
  let overflow = ''
  let locked = false
  let extra = null

  function showFrame(alternateSelected, direction = 0, thumb = null) {
    const item = items[index]
    const frame = alternateSelected ? extra : null
    const image = frame ? {...item, src:frame.src, title:item.title + ' — ' + frame.label} : item
    motion.replace(displayAsset(image, true),direction,thumb)
    if (frame?.background) visual.dataset.presentation = frame.background
    else delete visual.dataset.presentation
    original.setAttribute('aria-pressed',String(!frame))
    alternate.setAttribute('aria-pressed',String(Boolean(frame)))
    if (direction) live.textContent = item.title + '. ' + (frame?.label || original.textContent) + '.'
  }

  function selectFrame(option) {
    if (views.hidden || option.getAttribute('aria-pressed') === 'true') return
    showFrame(option === alternate, option === alternate ? 1 : -1)
  }
  original.addEventListener('click', () => selectFrame(original))
  alternate.addEventListener('click', () => selectFrame(alternate))

  function show(direction = 0, thumb = null) {
    const item = items[index]
    extra = item.portfolioWork && item.kind === 'photo' ? additionalViews.get(item.preview?.style) : null
    views.hidden = !extra
    visual.toggleAttribute('data-has-views',Boolean(extra))
    alternate.textContent = extra?.label || ''
    showFrame(false,direction,thumb)
    position.textContent = (index + 1) + ' из ' + items.length
    live.textContent = position.textContent + '. ' + item.title
    badge.textContent = item.category || (item.kind === 'video' ? 'Видео' : 'Фотография')
    title.textContent = item.title
    detail.textContent = item.description
    const link = item.url && sourceLink(item.url)
    const discuss = discussionLink(contact, item)
    source.replaceChildren(...[discuss,link].filter(Boolean))
    steps.hidden = items.length < 2
  }

  function move(delta) {
    if (items.length < 2) return
    index = (index + delta + items.length) % items.length
    show(delta)
  }

  function closeViewer() {
    if (!dialog.open) return
    const finish = motion.prepareReturn(trigger)
    dialog.close()
    release()
    finish?.()
  }
  close.addEventListener('click',closeViewer)
  dialog.addEventListener('cancel',event => { event.preventDefault(); closeViewer() })
  previous.addEventListener('click', () => move(-1))
  next.addEventListener('click', () => move(1))
  dialog.addEventListener('keydown', (event) => {
    if (event.target.closest('video') || event.altKey || event.ctrlKey || event.metaKey) return
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault()
      if (views.contains(event.target) && !views.hidden) {
        const option = event.target === original ? alternate : original
        selectFrame(option)
        option.focus()
        return
      }
      move(event.key === 'ArrowLeft' ? -1 : 1)
    }
  })
  dialog.addEventListener('click', (event) => {
    if (event.target !== dialog) return
    const rect = dialog.getBoundingClientRect()
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) closeViewer()
  })

  function release() {
    if (dialog.open || !locked) return
    locked = false
    motion.reset()
    visual.querySelector('video')?.pause()
    visual.replaceChildren()
    document.documentElement.style.overflow = overflow
    if (trigger?.isConnected) trigger.focus({ preventScroll: true })
    trigger = null
  }
  dialog.addEventListener('close', release)
  return {
    open(collection, item, opener) {
      items = collection
      index = items.indexOf(item)
      trigger = opener
      const thumb = thumbnailFor(opener)
      show(0,thumb)
      if (!dialog.open) {
        if (!locked) overflow = document.documentElement.style.overflow
        dialog.showModal()
        locked = true
        document.documentElement.style.overflow = 'hidden'
      }
      close.focus()
      motion.open(thumb)
    },
    destroy() {
      dialog.removeEventListener('close', release)
      if (dialog.open) dialog.close()
      release()
      motion.destroy()
      dialog.remove()
    },
  }
}

function card(item, items, viewer, isWork) {
  const node = element('article', 'sc-card' + (item.src ? '' : ' sc-card-queued'))
  if (['giraffe','map','statuette'].includes(item.preview?.style)) node.classList.add('sc-portrait')
  const visual = item.src ? button('sc-image', 'Открыть «' + item.title + '»') : element('div', 'sc-image')
  if (item.preview) visual.dataset.frame = item.preview.style
  visual.append(displayAsset(item))
  if (item.src) {
    const mark = element('span', item.kind === 'video' ? 'sc-media-action sc-play' : 'sc-media-action sc-zoom')
    mark.setAttribute('aria-hidden', 'true')
    if (isWork) mark.append(element('span','sc-photo-label','Смотреть фото'))
    visual.append(mark)
    visual.addEventListener('click', () => viewer.open(items, item, visual))
  }
  const copy = element('div', 'sc-card-copy')
  const label = isWork ? item.category : (item.kind === 'video' ? 'Видео' : 'Фотография')
  if (label) copy.append(element('p', 'sc-kicker', label))
  copy.append(element('h3', 'sc-card-title', item.title))
  if (item.description) copy.append(element('p', 'sc-description', item.description))
  const link = item.url && sourceLink(item.url)
  if (link) copy.append(link)
  node.append(visual, copy)
  return node
}

const firstWorks = 4
const plural = new Intl.PluralRules('ru')
const workNoun = {one:'работу', few:'работы', many:'работ', other:'работы'}

function categoryFilter(categories, onSelect) {
  if (categories.length > 3) {
    const label = element('label', 'sc-category-select', 'Категория')
    const select = element('select')
    for (const category of ['', ...categories]) select.add(new Option(category || 'Все работы', category))
    select.addEventListener('change', () => onSelect(select.value))
    label.append(select)
    return label
  }
  const group = element('div', 'sc-filters')
  group.setAttribute('role', 'group')
  group.setAttribute('aria-label', 'Категории работ')
  for (const [index, category] of ['', ...categories].entries()) {
    const filter = element('button', 'sc-filter', category || 'Все работы')
    filter.type = 'button'
    filter.setAttribute('aria-pressed', String(index === 0))
    filter.addEventListener('click', () => {
      if (filter.getAttribute('aria-pressed') === 'true') return
      for (const other of group.children) other.setAttribute('aria-pressed', String(other === filter))
      onSelect(category)
    })
    group.append(filter)
  }
  return group
}

function gallery(root, items, viewer, isWork) {
  if (!root) return
  root.replaceChildren()
  if (!items.length) {
    root.append(element('p', 'sc-empty', isWork ? 'Здесь появятся работы мастерской.' : 'Здесь появятся фотографии и видео из мастерской.'))
    return
  }
  const grid = element('div', 'sc-grid' + (isWork ? ' sc-works' : ' sc-media'))
  grid.id = root.id + '-grid'
  const status = element('span', 'sc-assistive')
  status.setAttribute('role', 'status')
  const more = element('button', 'sc-more')
  more.type = 'button'
  more.setAttribute('aria-controls', grid.id)
  let selection = items
  let available = []
  function appendCards(batch) {
    const fragment = document.createDocumentFragment()
    for (const item of batch) fragment.append(card(item, available, viewer, isWork))
    grid.append(fragment)
    grid.dataset.size = grid.children.length
  }
  function update(category, announce) {
    selection = category ? items.filter(item => item.category === category) : items
    if (isWork) grid.dataset.layout = category || items.length < firstWorks ? 'collection' : 'catalog'
    available = selection.filter(item => item.src)
    grid.replaceChildren()
    delete grid.dataset.expanded
    appendCards(isWork ? selection.slice(0, firstWorks) : selection)
    const remaining = selection.length - grid.children.length
    more.hidden = remaining === 0
    more.setAttribute('aria-expanded', String(remaining === 0))
    if (remaining) more.textContent = 'Показать ещё ' + remaining + ' ' + workNoun[plural.select(remaining)]
    if (announce) status.textContent = 'Показано ' + grid.children.length + ' из ' + selection.length + '.'
  }
  more.addEventListener('click', () => {
    const start = grid.children.length
    if (start >= selection.length) return
    appendCards(selection.slice(start))
    grid.dataset.expanded = 'true'
    more.hidden = true
    more.setAttribute('aria-expanded', 'true')
    status.textContent = 'Показаны все работы. Всего ' + selection.length + '.'
    const first = grid.children[start]
    const target = first.querySelector('button, a') || first.querySelector('h3')
    if (target.tagName === 'H3') target.tabIndex = -1
    target.focus()
  })
  const categories = [...new Set(items.map((item) => item.category).filter(Boolean))]
  if (isWork && categories.length > 1 && (items.length > firstWorks || categories.length < items.length)) {
    root.append(categoryFilter(categories, category => update(category, true)))
  }
  update('', false)
  root.append(grid)
  if (isWork) root.append(more, status)
}

let activeViewer
let workPhotos = []

export function openWorkPhoto(url, trigger = document.activeElement) {
  const link = publicUrl(url)
  if (!activeViewer || !link) return false
  const work = workPhotos.find(item => publicUrl(item.url)?.href === link.href)
  if (!work) return false
  activeViewer.open(workPhotos, work, trigger)
  return true
}

export function mountShowcase(content) {
  activeViewer?.destroy()
  const viewer = makeViewer(content.contact?.telegram)
  activeViewer = viewer
  const works = (content.works || []).map(item => ({
    ...item, src:item.image, kind:'photo', preview:builtInPreview(item.image), portfolioWork:true,
  }))
  workPhotos = works.filter(item => item.src)
  gallery(document.querySelector('#works-body'), works, viewer, true)
  gallery(document.querySelector('#media-body'), content.media || [], viewer, false)

  const reviews = content.reviews || []
  const reviewsRoot = document.querySelector('#reviews-body')
  const reviewsSection = document.querySelector('#reviews')
  if (reviewsSection) reviewsSection.hidden = !reviews.length
  if (reviewsRoot) {
    const grid = element('div', 'sc-review-grid')
    for (const review of reviews) {
      const figure = element('figure', 'sc-review')
      figure.append(element('blockquote', '', review.text), element('figcaption', '', review.name))
      grid.append(figure)
    }
    reviewsRoot.replaceChildren(grid)
  }
  const faq = document.querySelector('#faq-body')
  if (faq) {
    const entries = content.faq || []
    const section = faq.closest('section')
    if (section) section.hidden = !entries.length
    faq.replaceChildren(...entries.map((item) => {
      const details = element('details', 'sc-faq')
      const question = element('summary', '', item.question)
      const indicator = element('span', 'sc-faq-icon')
      indicator.setAttribute('aria-hidden', 'true')
      question.append(indicator)
      details.append(question, element('p', '', item.answer))
      return details
    }))
  }
  return () => {
    if (activeViewer === viewer) {
      viewer.destroy()
      activeViewer = undefined
      workPhotos = []
    }
  }
}
