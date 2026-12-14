import { remaining } from './orders.mjs'
import { mountProductReviews } from './rating-view.mjs'

const rubles = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 })
const shapes = {
  close: 'M6 6l12 12M6 18 18 6',
  heart: 'M20.5 5.7a5.6 5.6 0 0 0-7.9 0l-.6.7-.6-.7a5.6 5.6 0 0 0-7.9 7.9L12 21l8.5-7.4a5.6 5.6 0 0 0 0-7.9Z',
  left: 'm15 5-7 7 7 7', right: 'm9 5 7 7-7 7',
  expand: 'M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5',
  box: 'm12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5',
  cart: 'M2 3h3l3 13h11l3-9H6M10 20a1 1 0 1 1-2 0 1 1 0 0 1 2 0m9 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0',
  plus: 'M5 12h14M12 5v14', minus: 'M5 12h14',
  external: 'M6 18 18 6M7 6h11v11',
  pin: 'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  truck: 'M3 17H2V5h12v12H9m5-9h5l3 5v4h-1m-7 0h1M9 17a3 3 0 1 1-6 0 3 3 0 0 1 6 0m12 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
}
const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${shapes[name]}"/></svg>`
const roundButton = (name, label) => `<button class="pv-round pv-${name}" type="button" aria-label="${label}" title="${label}">${icon(name)}</button>`

function marketplace(link, value, domain) {
  link.hidden = true
  link.removeAttribute('href')
  if (!value) return
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' || url.username || url.password || url.port ||
        (url.hostname !== domain && !url.hostname.endsWith('.' + domain))) return
    link.href = url.href
    link.hidden = false
  } catch { /* Don't offer a broken marketplace link. */ }
}

function specifications(container, text) {
  container.replaceChildren()
  for (const raw of (text || '').split('\n')) {
    const line = raw.trim()
    if (!line) continue
    const split = line.indexOf(':')
    const term = document.createElement('dt')
    const value = document.createElement('dd')
    term.textContent = split > 0 ? line.slice(0, split).trim() : 'Параметр'
    value.textContent = split > 0 ? line.slice(split + 1).trim() : line
    container.append(term, value)
  }
  container.parentElement.hidden = !container.childElementCount
}

export function mountProductView(content, cart, onClose, favorites) {
  const dialog = document.createElement('dialog')
  dialog.className = 'product-view'
  dialog.setAttribute('aria-labelledby', 'pv-title')
  dialog.innerHTML = `
    <header class="pv-head">
      <div class="pv-reference"><span class="pv-category"></span><span class="pv-sku"></span></div>
      ${roundButton('heart', 'В избранное')}
      ${roundButton('close', 'Закрыть карточку')}
    </header>
    <div class="pv-body">
      <div class="pv-overview">
      <section class="pv-gallery" aria-label="Фотографии товара" aria-roledescription="Карусель">
        <div class="pv-stage">
          <img class="pv-wash" alt="" aria-hidden="true" draggable="false" decoding="async" hidden>
          <div class="pv-pan">
            <button type="button" class="pv-photo" aria-label="Увеличить фото">
              <img class="pv-main" alt="" draggable="false" decoding="async">
            </button>
          </div>
          <div class="pv-empty" hidden>${icon('box')}Фото пока нет</div>
          <div class="pv-navigate">
            ${roundButton('left', 'Предыдущее фото')}
            <span class="pv-counter" aria-live="polite" aria-atomic="true"></span>
            ${roundButton('right', 'Следующее фото')}
          </div>
          ${roundButton('expand', 'Увеличить фото')}
        </div>
        <div class="pv-thumbs" role="group" aria-label="Выбор фотографии"></div>
      </section>
      <article class="pv-info">
        <h2 id="pv-title" class="pv-title"></h2>
        <div class="pv-meta">
          <button type="button" class="pv-rating" aria-controls="pv-reviews"></button>
          <span class="pv-stock"></span>
        </div>
        <div class="pv-money">
          <strong class="pv-price"></strong><s class="pv-before"></s><span class="pv-saving"></span>
        </div>
        <div class="pv-buy">
          <button type="button" class="pv-action pv-add">${icon('cart')}<span></span></button>
          <div class="pv-in-cart" hidden>
            <div class="pv-stepper" role="group" aria-label="Количество в корзине">
              ${roundButton('minus', 'Уменьшить количество')}
              <input class="pv-qty" type="number" inputmode="numeric" min="0" step="1" aria-label="Количество в корзине">
              ${roundButton('plus', 'Увеличить количество')}
            </div>
            <button type="button" class="pv-action pv-cart">К корзине ${icon('right')}</button>
          </div>
        </div>
        <span class="pv-live" role="status" aria-atomic="true"></span>
        <p class="pv-note">Цена и наличие указаны для демонстрации.</p>
        <div class="pv-markets">
          <a class="pv-wb" target="_blank" rel="noopener noreferrer">Wildberries ${icon('external')}</a>
          <a class="pv-ozon" target="_blank" rel="noopener noreferrer">Ozon ${icon('external')}</a>
        </div>
        <p class="pv-description"></p>
        <section class="pv-specs"><h3>Характеристики</h3><dl class="pv-list"></dl></section>
        <div class="pv-shipping">
          <p class="pv-pickup">${icon('pin')}<span></span></p>
          <p class="pv-delivery">${icon('truck')}<span></span></p>
        </div>
      </article>
      </div>
      <div class="pv-reviews" id="pv-reviews"></div>
    </div>`
  document.body.append(dialog)
  const find = name => dialog.querySelector('.pv-' + name)
  const head = find('close'), favorite = find('heart'), body = find('body')
  const photo = find('photo'), image = find('main'), wash = find('wash'), pan = find('pan')
  const reviews = find('reviews'), summaryButton = find('rating')
  const thumbs = find('thumbs'), counter = find('counter'), expand = find('expand')
  const add = find('add'), qty = find('qty'), minus = find('minus'), plus = find('plus')
  const shop = content.shop || {}
  const shipping = [shop.delivery]
  if (shop.deliveryPrice) shipping.push(rubles.format(shop.deliveryPrice))
  if (shop.freeFrom) shipping.push('бесплатно от ' + rubles.format(shop.freeFrom))
  for (const [name, text] of [['pickup', shop.pickup], ['delivery', shipping.filter(Boolean).join(' · ')]]) {
    find(name).hidden = !text
    find(name).querySelector('span').textContent = text || ''
  }
  find('shipping').hidden = find('pickup').hidden && find('delivery').hidden
  head.autofocus = true
  favorite.hidden = !favorites
  let product, sources, index, mode = 0, returnFocus, savedTop = 0
  let gesture = null, suppressClick = false
  let releaseReviews

  function clearReviews() {
    releaseReviews?.()
    releaseReviews = null
    reviews.replaceChildren()
    summaryButton.replaceChildren()
    delete summaryButton.dataset.current
  }

  function setLabel(button, text) {
    button.title = text
    button.setAttribute('aria-label', text)
  }

  function refreshFavorite() {
    if (!product || !favorites) return
    const saved = Boolean(favorites.has(product.id))
    favorite.setAttribute('aria-pressed', String(saved))
    setLabel(favorite, saved ? 'Убрать из избранного' : 'В избранное')
  }

  function refreshCart() {
    if (!product) return
    const stock = remaining(product)
    const count = cart.count(product.id)
    const stockText = stock ? 'В наличии · ' + stock.toLocaleString('ru-RU') + ' шт.' : 'Нет в наличии'
    find('stock').textContent = stockText
    find('stock').classList.toggle('pv-out', !stock)
    add.disabled = !stock
    add.querySelector('span').textContent = stock ? 'В корзину' : 'Нет в наличии'
    add.hidden = count > 0
    find('in-cart').hidden = count === 0
    qty.max = String(stock)
    qty.value = String(count)
    plus.disabled = count >= stock
    setLabel(minus, count === 1 ? 'Убрать из корзины' : 'Уменьшить количество')
    find('live').textContent = stockText + '. В корзине ' + count + ' шт.'
  }

  function setQuantity(value) {
    const next = Math.max(0, Math.min(remaining(product), Math.trunc(value)))
    if (Number.isFinite(next)) cart.set(product.id, next)
    refreshCart()
    if (!add.hidden) add.focus({ preventScroll: true })
  }

  function setMode(next) {
    if (next && !mode) {
      returnFocus = document.activeElement
      savedTop = body.scrollTop
    }
    mode = next
    dialog.classList.toggle('pv-full', mode > 0)
    dialog.classList.toggle('pv-zoom', mode === 2)
    setLabel(head, mode ? 'Вернуться к товару' : 'Закрыть карточку')
    const label = ['Увеличить фото', 'Приблизить фото', 'Отдалить фото'][mode]
    setLabel(photo, label)
    setLabel(expand, label)
    expand.innerHTML = icon(['expand', 'plus', 'minus'][mode])
    pan.scrollLeft = (pan.scrollWidth - pan.clientWidth) / 2
    pan.scrollTop = (pan.scrollHeight - pan.clientHeight) / 2
    if (mode === 0 && returnFocus) {
      body.scrollTop = savedTop
      returnFocus.focus({ preventScroll: true })
      returnFocus = null
    } else if (mode && !dialog.contains(document.activeElement)) head.focus()
  }

  function showPhoto(next) {
    if (mode === 2) setMode(1)
    const multiple = sources.length > 1
    index = multiple ? (next + sources.length) % sources.length : 0
    find('navigate').hidden = thumbs.hidden = !multiple
    counter.textContent = multiple ? (index + 1) + ' / ' + sources.length : ''
    const src = sources[index]
    find('empty').hidden = Boolean(src)
    photo.hidden = expand.hidden = !src
    wash.hidden = true
    wash.removeAttribute('src')
    if (!src) {
      image.removeAttribute('src')
      return
    }
    image.alt = product.title + (multiple ? ', фото ' + (index + 1) + ' из ' + sources.length : '')
    image.src = src
    for (const [i, thumb] of Array.from(thumbs.children).entries()) {
      thumb.setAttribute('aria-pressed', String(i === index))
    }
    const current = thumbs.children[index]
    if (current) thumbs.scrollLeft = current.offsetLeft - (thumbs.clientWidth - current.offsetWidth) / 2
  }

  function prepareGallery() {
    sources = [...new Set([product.image, ...(product.images || [])].filter(Boolean))]
    thumbs.replaceChildren()
    if (sources.length > 1) sources.forEach((url, i) => {
      const thumb = document.createElement('button')
      thumb.type = 'button'
      thumb.setAttribute('aria-label', 'Фото ' + (i + 1) + ' из ' + sources.length)
      const small = new Image()
      small.alt = ''
      small.draggable = false
      small.onerror = () => { thumb.textContent = String(i + 1) }
      small.src = url
      thumb.append(small)
      thumb.addEventListener('click', () => showPhoto(i))
      thumbs.append(thumb)
    })
    showPhoto(0)
  }

  image.addEventListener('error', () => {
    if (!product || image.naturalWidth) return
    find('empty').hidden = false
    photo.hidden = expand.hidden = wash.hidden = true
  })
  image.addEventListener('load', () => {
    if (!product || !image.naturalWidth) return
    find('empty').hidden = true
    photo.hidden = expand.hidden = false
    // Reuse the decoded photograph behind its uncropped foreground.
    wash.src = image.currentSrc || image.src
    wash.hidden = false
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      image.animate([{ opacity: .35, transform: 'scale(.98)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 230, easing: 'ease-out' })
    }
  })

  function open(item) {
    if (!item || item.active === false) return
    if (mode) setMode(0)
    clearReviews()
    product = item
    find('title').textContent = item.title
    find('category').textContent = item.category
    find('sku').textContent = 'Арт. ' + item.sku
    find('price').textContent = rubles.format(item.price)
    const sale = item.oldPrice > item.price
    find('before').hidden = !sale
    find('before').textContent = sale ? rubles.format(item.oldPrice) : ''
    const saving = sale ? Math.floor(100 * (item.oldPrice - item.price) / item.oldPrice) : 0
    find('saving').hidden = !saving
    find('saving').textContent = '−' + saving + '%'
    find('description').textContent = item.description || ''
    find('description').hidden = !item.description
    specifications(find('list'), item.specs)
    marketplace(find('wb'), item.wb, 'wildberries.ru')
    marketplace(find('ozon'), item.ozon, 'ozon.ru')
    find('markets').hidden = find('wb').hidden && find('ozon').hidden
    refreshFavorite()
    refreshCart()
    prepareGallery()
    if (!dialog.open) dialog.showModal()
    releaseReviews = mountProductReviews(reviews, item, summaryButton)
    body.scrollTop = 0
    head.focus({ preventScroll: true })
  }

  function close() {
    if (!product) return
    if (mode) setMode(0)
    if (dialog.open) dialog.close()
    clearReviews()
    product = null
    gesture = null
    suppressClick = false
    onClose?.()
  }
  function back() { mode ? setMode(0) : close() }
  head.addEventListener('click', back)
  dialog.addEventListener('cancel', event => { event.preventDefault(); back() })
  dialog.addEventListener('close', () => { if (!dialog.open) close() })
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return
    const rect = dialog.getBoundingClientRect()
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) back()
  })
  dialog.addEventListener('keydown', event => {
    if (event.defaultPrevented || reviews.contains(event.target) || summaryButton.contains(event.target) ||
        event.target === qty || event.altKey || event.ctrlKey || event.metaKey || sources.length < 2) return
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    showPhoto(index + (event.key === 'ArrowRight' ? 1 : -1))
    if (thumbs.contains(event.target)) thumbs.children[index].focus({ preventScroll: true })
  })
  find('left').addEventListener('click', () => showPhoto(index - 1))
  find('right').addEventListener('click', () => showPhoto(index + 1))
  expand.addEventListener('click', () => setMode(mode === 2 ? 1 : mode + 1))
  photo.addEventListener('click', event => {
    if (event.detail && suppressClick) return
    setMode(mode === 2 ? 1 : mode + 1)
  })
  // Keep vertical scrolling native. At 2× touch pans the picture instead of changing photos.
  photo.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return
    suppressClick = false
    if (mode === 2 && event.pointerType !== 'mouse') return
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, left: pan.scrollLeft, top: pan.scrollTop }
    photo.setPointerCapture(event.pointerId)
  })
  photo.addEventListener('pointermove', event => {
    if (gesture?.id !== event.pointerId) return
    const dx = event.clientX - gesture.x, dy = event.clientY - gesture.y
    if (Math.max(Math.abs(dx), Math.abs(dy)) > 8) suppressClick = true
    if (mode === 2) {
      pan.scrollLeft = gesture.left - dx
      pan.scrollTop = gesture.top - dy
    }
  })
  photo.addEventListener('pointerup', event => {
    if (gesture?.id !== event.pointerId) return
    const dx = event.clientX - gesture.x, dy = event.clientY - gesture.y
    gesture = null
    if (mode !== 2 && sources.length > 1 && Math.abs(dx) > Math.max(36, 1.3 * Math.abs(dy))) {
      suppressClick = true
      showPhoto(index + (dx > 0 ? -1 : 1))
    }
  })
  photo.addEventListener('lostpointercapture', () => { gesture = null })

  favorite.addEventListener('click', () => { favorites?.toggle(product.id); refreshFavorite() })
  add.addEventListener('click', () => {
    if (remaining(product) > 0) cart.add(product.id)
    refreshCart()
    if (add.hidden) find('cart').focus({ preventScroll: true })
  })
  plus.addEventListener('click', () => setQuantity(cart.count(product.id) + 1))
  minus.addEventListener('click', () => setQuantity(cart.count(product.id) - 1))
  qty.addEventListener('change', () => setQuantity(qty.valueAsNumber))
  qty.addEventListener('keydown', event => { if (event.key === 'Enter') qty.blur() })
  find('cart').addEventListener('click', () => { close(); cart.open() })
  window.addEventListener('shop:cart', refreshCart)
  window.addEventListener('shop:orders', refreshCart)
  window.addEventListener('shop:favorites', refreshFavorite)
  return { open, close }
}
