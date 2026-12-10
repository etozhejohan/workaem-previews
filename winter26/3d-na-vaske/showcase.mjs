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

function sourceLink(value) {
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' || url.username || url.password) return null
    const node = element('a', 'sc-source', url.hostname === 't.me' ? 'Публикация в Telegram' : 'Посмотреть публикацию')
    node.href = url.href
    node.target = '_blank'
    node.rel = 'noopener noreferrer'
    return node
  } catch {
    return null
  }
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
  media.addEventListener('error', () => {
    const failed = placeholder(item.kind, isVideo ? 'Видео недоступно' : 'Фото недоступно')
    const opener = media.closest('button.sc-image')
    if (opener) {
      const box = element('div', 'sc-image')
      box.append(failed)
      opener.replaceWith(box)
    } else {
      media.replaceWith(failed)
    }
  }, { once: true })
  media.src = item.src
  return media
}

function makeViewer() {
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
  dialog.append(head, visual, footer)
  document.body.append(dialog)
  let items = []
  let index = 0
  let trigger = null
  let overflow = ''

  function show() {
    const item = items[index]
    visual.querySelector('video')?.pause()
    visual.replaceChildren(displayAsset(item, true))
    position.textContent = (index + 1) + ' из ' + items.length
    live.textContent = position.textContent + '. ' + item.title
    badge.textContent = item.category || (item.kind === 'video' ? 'Видео' : 'Фотография')
    title.textContent = item.title
    detail.textContent = item.description
    const link = item.url && sourceLink(item.url)
    source.replaceChildren(...(link ? [link] : []))
    steps.hidden = items.length < 2
  }

  function move(delta) {
    if (items.length < 2) return
    index = (index + delta + items.length) % items.length
    show()
  }

  close.addEventListener('click', () => dialog.close())
  previous.addEventListener('click', () => move(-1))
  next.addEventListener('click', () => move(1))
  dialog.addEventListener('keydown', (event) => {
    if (event.target.closest('video') || event.altKey || event.ctrlKey || event.metaKey) return
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault()
      move(event.key === 'ArrowLeft' ? -1 : 1)
    }
  })
  dialog.addEventListener('click', (event) => {
    if (event.target !== dialog) return
    const rect = dialog.getBoundingClientRect()
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close()
  })

  function release() {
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
      show()
      overflow = document.documentElement.style.overflow
      dialog.showModal()
      document.documentElement.style.overflow = 'hidden'
      close.focus()
    },
    destroy() {
      if (dialog.open) {
        dialog.removeEventListener('close', release)
        dialog.close()
        release()
      }
      dialog.remove()
    },
  }
}

function card(item, items, viewer, isWork) {
  const node = element('article', 'sc-card' + (item.src ? '' : ' sc-card-queued'))
  const visual = item.src ? button('sc-image', 'Открыть «' + item.title + '»') : element('div', 'sc-image')
  visual.append(displayAsset(item))
  if (item.src) {
    const mark = element('span', item.kind === 'video' ? 'sc-media-action sc-play' : 'sc-media-action sc-zoom')
    mark.setAttribute('aria-hidden', 'true')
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

function gallery(root, items, viewer, isWork) {
  if (!root) return
  root.replaceChildren()
  if (!items.length) {
    root.append(element('p', 'sc-empty', isWork ? 'Здесь появятся работы мастерской.' : 'Здесь появятся фотографии и видео из мастерской.'))
    return
  }
  const grid = element('div', 'sc-grid' + (isWork ? ' sc-works' : ' sc-media'))
  function update(selection) {
    const available = selection.filter((item) => item.src)
    grid.replaceChildren(...selection.map((item) => card(item, available, viewer, isWork)))
    grid.dataset.size = selection.length
  }
  const categories = [...new Set(items.map((item) => item.category).filter(Boolean))]
  if (isWork && items.length > 3 && categories.length > 1 && categories.length < items.length) {
    const filters = element('div', 'sc-filters')
    filters.setAttribute('role', 'group')
    filters.setAttribute('aria-label', 'Категории работ')
    for (const [index, category] of ['', ...categories].entries()) {
      const filter = element('button', 'sc-filter', category || 'Все работы')
      filter.type = 'button'
      filter.setAttribute('aria-pressed', String(index === 0))
      filter.addEventListener('click', () => {
        for (const other of filters.children) other.setAttribute('aria-pressed', String(other === filter))
        update(category ? items.filter((item) => item.category === category) : items)
      })
      filters.append(filter)
    }
    root.append(filters)
  }
  update(items)
  root.append(grid)
}

let activeViewer

export function mountShowcase(content) {
  activeViewer?.destroy()
  const viewer = makeViewer()
  activeViewer = viewer
  const works = (content.works || []).map((item) => ({ ...item, src: item.image, kind: 'photo' }))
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
    }
  }
}
