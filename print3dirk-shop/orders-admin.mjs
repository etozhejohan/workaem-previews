import { getOrders, clearOrders, setStatus } from './orders.mjs'

const states = {
  new: ['Новый', 'Новые'],
  processing: ['В работе', 'В работе'],
  ready: ['Готов', 'Готовые'],
  done: ['Завершён', 'Завершённые'],
  cancelled: ['Отменён', 'Отменённые'],
}
const methods = {pickup: 'Самовывоз', delivery: 'Доставка'}
const moneyFormat = new Intl.NumberFormat('ru-RU')
const timeFormat = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'Asia/Irkutsk', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
})
const money = value => moneyFormat.format(value) + ' ₽'
const normalize = value => value.trim().toLowerCase().replaceAll('ё', 'е')

export async function loadOrders() { return getOrders() }
export async function resetOrders() { await clearOrders() }

function node(tag, className = '', label) {
  const el = document.createElement(tag)
  if (className) el.className = className
  if (label !== undefined) el.textContent = label
  return el
}

function button(className, label, action) {
  const el = node('button', className, label)
  el.type = 'button'
  el.addEventListener('click', action)
  return el
}

function options(label, entries) {
  const select = node('select')
  select.setAttribute('aria-label', label)
  for (const [value, text] of entries) select.add(new Option(text, value))
  return select
}

function icon(shape) {
  const forms = {
    search: 'M20 20l-5-5M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0',
    arrow: 'M6 9l6 6 6-6',
    bin: 'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
    pickup: 'M3 10V4h18v6M4 13v8h16v-8M9 21v-6h6v6M3 10q0 4 6 0 3 4 6 0 6 4 6 0',
    delivery: 'M3 17V5h12v12H9M15 10h4l3 4v3h-2M3 17h1M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M20 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
  }
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('aria-hidden', 'true')
  const path = document.createElementNS(svg.namespaceURI, 'path')
  path.setAttribute('d', forms[shape])
  svg.append(path)
  return svg
}

function emptyPanel(title, description, control) {
  const blank = node('div', 'ord-empty')
  // Own static illustration. Order data is always inserted as text nodes.
  blank.innerHTML = `<svg viewBox="0 0 144 114" aria-hidden="true">
    <path d="M22 96h101M8 96h8m109 0h9M23 52h10m-5-5v10M116 24h14m-7-7v14" fill="none" stroke="#dcbea7" stroke-width="2" stroke-linecap="round"/>
    <path d="M40 43 75 26l35 17-35 17Z" fill="#ffb483"/>
    <path d="m75 60 35-17v35L75 96Z" fill="#ef5e21"/>
    <path d="m40 43 35 17v36L40 78Z" fill="#ff8745"/>
    <path d="m56 35 8-4 35 17v14l-8 4V52Z" fill="#fff1df"/>
    <path d="m48 61 16 8m-16-2 9 4" stroke="#813317" stroke-width="3" stroke-linecap="round"/>
    <path d="M47 29 38 20m20 1-3-10m-16 24-11-3" stroke="#fa692a" stroke-width="3" fill="none" stroke-linecap="round"/>
  </svg>`
  blank.append(node('h2', '', title), node('p', '', description))
  if (control) blank.append(control)
  return blank
}

function receipt(order, change) {
  const card = node('div', 'ord-receipt')
  const lines = node('div', 'ord-lines')
  for (const item of order.items) {
    const row = node('div', 'ord-line')
    const title = node('div')
    title.append(node('strong', '', item.title), node('small', 'ord-sku', item.sku))
    row.append(title, node('span', '', item.qty + ' × ' + money(item.price)), node('b', '', money(item.qty * item.price)))
    lines.append(row)
  }
  const totals = node('dl', 'ord-totals')
  const pair = (text, value) => totals.append(node('dt', '', text), node('dd', '', value))
  pair('Товары', money(order.subtotal))
  if (order.promoCode) pair('Скидка · ' + order.promoCode, '−' + money(order.discount))
  pair(methods[order.method], order.shipping ? money(order.shipping) : 'Бесплатно')
  pair('Итого', money(order.total))
  lines.append(totals)
  const manage = node('div', 'ord-manage')
  const label = node('label', '', 'Статус заказа')
  const select = options('Статус заказа № ' + order.id, Object.entries(states).map(([key, names]) => [key, names[0]]))
  select.value = order.status
  select.addEventListener('change', () => change(order, select))
  label.append(select)
  const hint = order.status === 'cancelled' ? 'Товары возвращены на склад.'
    : order.status === 'done' ? 'Товары списаны со склада.' : 'Товары зарезервированы до отмены или выдачи.'
  manage.append(label, node('p', '', hint))
  if (order.updatedAt !== order.createdAt) manage.append(node('small', '', 'Обновлён ' + timeFormat.format(new Date(order.updatedAt))))
  card.append(lines, manage)
  return card
}

export function renderOrders(panel, api) {
  const root = node('section', 'ord')
  root.setAttribute('aria-label', 'Тестовые заказы')
  const filters = node('div', 'ord-filters')
  const field = node('label', 'ord-search')
  const search = node('input')
  search.type = 'search'
  search.placeholder = 'Номер, товар, артикул'
  search.setAttribute('aria-label', 'Поиск по номеру, названию товара или артикулу')
  field.append(icon('search'), search)
  const method = options('Способ получения', [['', 'Все способы получения'], ...Object.entries(methods)])
  const chips = node('div', 'ord-chips')
  const info = node('p', 'ord-info')
  info.setAttribute('role', 'status')
  const results = node('div', 'ord-results')
  const more = button('button subtle ord-more', 'Показать ещё', () => {
    const next = limit
    limit += pageSize
    draw()
    results.children[next]?.querySelector('summary')?.focus()
  })
  const clear = button('ord-clear', 'Очистить тестовые заказы', confirmClear)
  clear.prepend(icon('bin'))
  const foot = node('div', 'ord-foot')
  foot.append(node('span', '', 'Время указано по Иркутску.'), clear)
  filters.append(field, method, chips)
  root.append(filters, info, results, more, foot)
  panel.append(root)

  const pageSize = 25
  let orders = [], state = api.orderId ? '' : api.action === 'new' ? 'new' : ''
  let limit = pageSize, failure, expanded = new Set(api.orderId ? [api.orderId] : [])
  const chipsByStatus = new Map()
  for (const [key, text] of [['', 'Все'], ...Object.entries(states).map(([key, names]) => [key, names[1]])]) {
    const chip = button('ord-chip', text, () => {
      state = key
      filter()
    })
    chip.append(node('span'))
    chipsByStatus.set(key, chip)
    chips.append(chip)
  }

  function filter() {
    limit = pageSize
    draw()
  }

  function resetFilters() {
    search.value = method.value = state = ''
    filter()
    search.focus()
  }

  async function confirmClear() {
    const expected = failure ? undefined : orders
    if (!await api.ask('Очистить тестовые заказы?',
      'Вся история заказов в этом браузере удалится. На склад вернутся все товары, включая выданные. Отменить удаление нельзя.',
      'Очистить всё')) return
    try {
      await clearOrders(expected)
      api.note('Тестовые заказы удалены. Остатки восстановлены.')
      results.querySelector('a')?.focus()
    } catch (error) { api.note(error.message, true) }
  }

  async function change(order, select) {
    const value = select.value
    select.disabled = true
    try {
      if (value === 'cancelled' && !await api.ask('Отменить заказ № ' + order.id + '?',
        'Все товары заказа вернутся на склад.', 'Отменить заказ')) return
      if (order.status === 'cancelled' && !await api.ask('Восстановить заказ № ' + order.id + '?',
        'Количество доступных товаров уменьшится. Цены останутся такими же, как при оформлении.', 'Восстановить')) return
      await setStatus(order, value, api.content.products)
      api.note('Заказ № ' + order.id + ' · ' + states[value][0])
    } catch (error) { api.note(error.message, true) }
    finally {
      if (select.isConnected) {
        select.disabled = false
        select.value = order.status
      }
      const current = results.querySelector('[data-order="' + order.id + '"] select')
      if (root.isConnected) (current || chipsByStatus.get(state)).focus({preventScroll: true})
    }
  }

  function orderRow(order) {
    const row = node('details', 'ord-row')
    row.dataset.order = order.id
    const head = node('summary')
    const reference = node('span', 'ord-ref')
    const created = node('time', '', timeFormat.format(new Date(order.createdAt)))
    created.dateTime = order.createdAt
    reference.append(node('strong', '', '№ ' + order.id), created)
    const status = node('span', 'ord-status ord-' + order.status, states[order.status][0])
    const delivery = node('span', 'ord-method', methods[order.method])
    delivery.prepend(icon(order.method))
    const amount = node('span', 'ord-amount')
    amount.append(node('strong', '', money(order.total)), node('small', '', order.quantity + ' шт.'))
    head.append(reference, status, delivery, amount, icon('arrow'))
    row.append(head)
    function sync() {
      if (row.open) {
        expanded.add(order.id)
        if (row.childElementCount === 1) row.append(receipt(order, change))
      } else expanded.delete(order.id)
    }
    if (expanded.has(order.id)) {
      row.open = true
      sync()
    }
    row.addEventListener('toggle', () => { if (row.isConnected) sync() })
    return row
  }

  function draw() {
    filters.hidden = info.hidden = !orders.length
    more.hidden = true
    foot.hidden = !orders.length && !failure
    if (failure) {
      results.replaceChildren(emptyPanel('История недоступна', failure))
      return
    }
    if (!orders.length) {
      const link = node('a', 'button lime', 'Открыть каталог')
      link.href = api.demo ? './?demo=1#catalog' : './#catalog'
      link.target = '_blank'
      link.rel = 'noopener'
      results.replaceChildren(emptyPanel('Заказов пока нет', api.content.shop?.enabled
        ? 'Оформите тестовый заказ в каталоге в этом браузере. Здесь появятся товары, сумма и статус.'
        : 'Включите каталог в разделе «Магазин», чтобы попробовать оформление заказа.', api.content.shop?.enabled && link))
      return
    }
    const q = normalize(search.value).replace(/^[№#]\s*/, '')
    const found = orders.filter(order => (!method.value || method.value === order.method)
      && (!q || normalize(order.id).includes(q)
        || order.items.some(item => normalize(item.title).includes(q) || normalize(item.sku).includes(q))))
    for (const [key, chip] of chipsByStatus) {
      chip.setAttribute('aria-pressed', key === state)
      chip.lastElementChild.textContent = key ? found.filter(order => order.status === key).length : found.length
    }
    const visible = found.filter(order => !state || order.status === state)
    info.textContent = 'Найдено заказов: ' + visible.length
    if (!visible.length) {
      results.replaceChildren(emptyPanel('Заказы не найдены', 'Проверьте запрос или выберите другой статус.',
        button('button subtle', 'Сбросить фильтры', resetFilters)))
      return
    }
    const total = visible.reduce((sum, order) => order.status === 'cancelled' ? sum : sum + BigInt(order.total), 0n)
    if (state !== 'cancelled') info.textContent += ' · Сумма без отменённых — ' + money(total)
    results.replaceChildren(...visible.slice(0, limit).map(orderRow))
    more.hidden = visible.length <= limit
  }

  function reload() {
    try {
      orders = getOrders()
      failure = null
    } catch (error) {
      orders = []
      failure = error.message
    }
    if (!orders.length) {
      search.value = method.value = state = ''
      expanded.clear()
      limit = pageSize
    }
    draw()
  }

  search.addEventListener('input', filter)
  method.addEventListener('change', filter)
  window.addEventListener('shop:orders', reload)
  const observer = new MutationObserver(() => {
    if (root.isConnected) return
    observer.disconnect()
    window.removeEventListener('shop:orders', reload)
  })
  observer.observe(panel.closest('#panel') || panel, {childList:true})
  reload()
  if (api.orderId) {
    const index = orders.findIndex(order => order.id === api.orderId)
    if (index >= limit) {
      limit = index + 1
      draw()
    }
    if (index >= 0) requestAnimationFrame(() => results.children[index]?.querySelector('summary')?.focus())
  }
}
