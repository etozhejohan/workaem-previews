// Demo inventory ledger. Only product snapshots, prices and anonymous order IDs
// are persisted. Nothing is sent to the server or written back to the catalogue.
const storageKey = 'azbuka:orders:v1:' + new URL('./', import.meta.url).pathname
const statuses = new Set(['new', 'processing', 'ready', 'done', 'cancelled'])
const codePattern = /^[A-Za-zА-Яа-яЁё0-9_-]{0,32}$/
const productPattern = /^[a-zA-Z0-9_-]{1,60}$/
const tokenPattern = /^[a-zA-Z0-9_-]{1,96}$/
const maxAmount = Math.floor(Number.MAX_SAFE_INTEGER / 100)
const between = (value, min, max) => Number.isSafeInteger(value) && value >= min && value <= max
const text = (value, max) => typeof value === 'string' && value.trim() && value.length <= max
const matches = (value, pattern) => typeof value === 'string' && pattern.test(value)
const validTime = value => typeof value === 'string' && Number.isFinite(Date.parse(value))
const unavailable = () => new Error('Для тестового заказа разрешите этому сайту сохранять данные в браузере.')
const corrupt = () => new Error('Не удалось прочитать тестовые заказы. Очистите их в разделе «Заказы» панели управления.')

function validLine(item) {
  return matches(item?.id, productPattern) && text(item.sku, 60) && text(item.title, 160)
    && between(item.price, 1, 10000000) && between(item.qty, 1, 100000)
}

function validOrder(order) {
  return matches(order?.id, /^[A-Z0-9]{6}$/) && matches(order.token, tokenPattern)
    && validTime(order.createdAt) && validTime(order.updatedAt) && statuses.has(order.status)
    && Array.isArray(order.items) && between(order.items.length, 1, 1000)
    && order.items.every(validLine) && new Set(order.items.map(item => item.id)).size === order.items.length
    && order.quantity === order.items.reduce((sum, item) => sum + item.qty, 0)
    && between(order.subtotal, 1, maxAmount)
    && order.subtotal === order.items.reduce((sum, item) => sum + item.qty * item.price, 0)
    && matches(order.promoCode, codePattern) && between(order.discount, 0, order.subtotal)
    && ['pickup', 'delivery'].includes(order.method)
    && between(order.shipping, 0, order.method === 'pickup' ? 0 : 100000)
    && order.total === order.subtotal - order.discount + order.shipping
}

// Keep a single stock index even when a catalogue renders a thousand products.
let cached
let indexForCurrentTurn
function ledger() {
  let raw
  try { raw = localStorage.getItem(storageKey) } catch { throw unavailable() }
  if (cached?.raw === raw) return cached
  let orders
  try { orders = raw === null ? [] : JSON.parse(raw) } catch { throw corrupt() }
  if (!Array.isArray(orders) || !orders.every(validOrder)
      || new Set(orders.map(order => order.id)).size !== orders.length
      || new Set(orders.map(order => order.token)).size !== orders.length) throw corrupt()
  const taken = new Map()
  for (const order of orders) {
    if (order.status === 'cancelled') continue
    for (const {id, qty} of order.items) taken.set(id, (taken.get(id) || 0) + qty)
  }
  return cached = {raw, orders, taken}
}

function notify() {
  cached = undefined
  indexForCurrentTurn = undefined
  window.dispatchEvent(new Event('shop:orders'))
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', event => {
    if (event.key === storageKey || event.key === null) notify()
  })
  window.addEventListener('pageshow', event => { if (event.persisted) notify() })
}

async function exclusive(change) {
  // A second tab must re-read stock and idempotency keys *after* acquiring the lock.
  if (globalThis.navigator?.locks?.request) return navigator.locks.request(storageKey, change)
  return change()
}

function save(orders) {
  try {
    if (orders.length) localStorage.setItem(storageKey, JSON.stringify(orders))
    else localStorage.removeItem(storageKey)
  } catch (error) {
    if (error?.name === 'QuotaExceededError') {
      throw new Error('В браузере нет места. Очистите историю тестовых заказов или освободите место.')
    }
    throw unavailable()
  }
  notify()
}

function publicOrder({token, items, ...order}) {
  return {...order, items: items.map(item => ({...item}))}
}

export function getOrders() {
  return ledger().orders.map(publicOrder)
}

export function reserved(product) {
  if (!indexForCurrentTurn) {
    try { indexForCurrentTurn = ledger().taken }
    catch { indexForCurrentTurn = new Map() }
    queueMicrotask(() => { indexForCurrentTurn = undefined })
  }
  return indexForCurrentTurn.get(product.id) || 0
}

export function remaining(product) {
  if (!between(product?.stock, 0, 100000)) return 0
  return Math.max(0, product.stock - reserved(product))
}

function checkAvailability(product, qty, taken) {
  if (!product?.active || !between(product.stock, 0, 100000)) {
    throw new Error('Товар больше не доступен. Проверьте состав заказа.')
  }
  const left = Math.max(0, product.stock - (taken.get(product.id) || 0))
  if (qty > left) throw new Error('«' + product.title + '» — доступно ' + left + ' шт.')
}

export function quote({items, products, shop, method = 'pickup', promoCode = ''}) {
  if (!shop?.enabled || !Array.isArray(products)) throw new Error('Приём заказов отключён.')
  if (!Array.isArray(items) || !items.length) throw new Error('Корзина пуста.')
  if (items.length > 1000) throw new Error('В заказе может быть до 1000 позиций.')
  if (!['pickup', 'delivery'].includes(method)) throw new Error('Выберите способ получения.')
  if (!between(shop.deliveryPrice, 0, 100000) || !between(shop.freeFrom, 0, 10000000)) {
    throw new Error('Проверьте настройки доставки в панели управления.')
  }
  const code = String(promoCode).trim().toUpperCase()
  if (code && (!codePattern.test(code) || !matches(shop.promoCode, codePattern)
      || code !== shop.promoCode.toUpperCase() || !between(shop.promoPercent, 1, 90))) {
    throw new Error('Промокод недействителен.')
  }
  const {taken} = ledger()
  const catalogue = new Map(products.map(product => [product.id, product]))
  const quantities = new Map()
  for (const item of items) {
    if (!matches(item?.id, productPattern) || !between(item.qty, 1, 100000)) {
      throw new Error('Укажите целое количество от 1 до 100 000 шт.')
    }
    quantities.set(item.id, (quantities.get(item.id) || 0) + item.qty)
  }
  const lines = []
  let quantity = 0
  let subtotal = 0
  for (const [id, qty] of quantities) {
    const product = catalogue.get(id)
    checkAvailability(product, qty, taken)
    const line = {id, qty, title: product.title, sku: product.sku, price: product.price}
    if (!validLine(line)) throw new Error('Проверьте цену и артикул товара в каталоге.')
    quantity += qty
    subtotal += qty * line.price
    if (subtotal > maxAmount) throw new Error('Сумма слишком велика. Разделите заказ на несколько частей.')
    lines.push(line)
  }
  const discount = code ? Math.round(subtotal * shop.promoPercent / 100) : 0
  const free = shop.freeFrom > 0 && subtotal - discount >= shop.freeFrom
  const shipping = method === 'delivery' && !free ? shop.deliveryPrice : 0
  return {
    items: lines, quantity, subtotal, discount, promoCode: code ? shop.promoCode : '',
    method, shipping, total: subtotal - discount + shipping,
  }
}

function makeId(orders) {
  const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'
  let id
  do {
    const bytes = crypto.getRandomValues(new Uint8Array(6))
    id = Array.from(bytes, byte => alphabet[byte % alphabet.length]).join('')
  } while (orders.some(order => order.id === id))
  return id
}

export function createOrder({token, ...input}) {
  return exclusive(() => {
    if (!matches(token, tokenPattern)) throw new Error('Обновите страницу и повторите оформление.')
    const {orders} = ledger()
    const previous = orders.find(order => order.token === token)
    if (previous) return publicOrder(previous)
    const bill = quote(input)
    const now = new Date().toISOString()
    const order = {id: makeId(orders), token, createdAt: now, updatedAt: now, status: 'new', ...bill}
    save([order, ...orders])
    return publicOrder(order)
  })
}

export function setStatus(previous, status, products = []) {
  return exclusive(() => {
    if (!statuses.has(status)) throw new Error('Выберите статус заказа.')
    const {orders, taken} = ledger()
    const current = orders.find(order => order.id === previous.id)
    if (!current || current.updatedAt !== previous.updatedAt || current.status !== previous.status) {
      throw new Error('Заказ уже изменён в другой вкладке. Проверьте его ещё раз.')
    }
    if (current.status === status) return publicOrder(current)
    if (current.status === 'cancelled') {
      const byId = new Map(products.map(product => [product.id, product]))
      for (const item of current.items) checkAvailability(byId.get(item.id), item.qty, taken)
    }
    const next = {...current, status, updatedAt: new Date().toISOString()}
    save(orders.map(order => order === current ? next : order))
    return publicOrder(next)
  })
}

export function clearOrders(expected) {
  return exclusive(() => {
    if (expected) {
      const {orders} = ledger()
      if (orders.length !== expected.length || orders.some((order, i) =>
        order.id !== expected[i].id || order.updatedAt !== expected[i].updatedAt || order.status !== expected[i].status)) {
        throw new Error('Список заказов изменился. Проверьте его перед очисткой.')
      }
    }
    save([])
  })
}
