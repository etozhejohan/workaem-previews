import { exportCsv, templateCsv, readCsvFile, importCsv } from './products-csv.mjs'
import { remaining } from './orders.mjs'

const limit = 1000
const pageSize = 20
const persistedSkus = new WeakMap()
if (typeof window !== 'undefined') {
  window.addEventListener('shop:orders',()=>{
    document.querySelectorAll('.pa-products').forEach(root=>root.dispatchEvent(new Event('pa-stock')))
  })
}
const rub = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 })
const compare = new Intl.Collator('ru', { numeric: true, sensitivity: 'base' }).compare
const fold = value => String(value ?? '').trim().toLowerCase()
const localImage = /^(?:(?:\.\/|\/)?assets\/[\w-]+\.(?:webp|png|jpe?g|avif)|\/uploads\/[\da-f]{64}\.(?:webp|png|jpg)|\.\/demo-media\/[\da-f]{32}\.(?:webp|png|jpg))$/i
const fields = ['id','sku','title','category','description','price','oldPrice','stock','active','featured','image','images','wb','ozon','specs']
const integer = (n, min, max) => Number.isInteger(n) && n >= min && n <= max
const text = (value, max, required = false) => typeof value === 'string' && value.length <= max &&
  !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/u.test(value) && (!required || !!value.trim())

function marketplace(value, domain) {
  if (!text(value,1500)) return false
  if (!value) return true
  if (!/^https:\/\//i.test(value) || /[\s\\]/u.test(value)) return false
  try {
    const url = new URL(value)
    return !url.username && !url.password && !url.port && /[^/]/.test(url.pathname) &&
      url.hostname.split('.').every(part=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(part)) &&
      (url.hostname === domain || url.hostname.endsWith('.' + domain))
  } catch { return false }
}

function checkItem(p, skus, ids, persisted) {
  if (!p || typeof p !== 'object' || Object.keys(p).some(key => !fields.includes(key)))
    return ['id', 'Неизвестный формат карточки товара.']
  if (typeof p.id !== 'string' || !/^[a-zA-Z0-9_-]{1,60}$/.test(p.id) || ids.has(p.id))
    return ['id', 'Проверьте уникальность и формат идентификатора.']
  if (!text(p.title,160,true)) return ['title', 'Введите название товара до 160 символов.']
  if (!text(p.sku,60,true)) return ['sku', 'Введите артикул до 60 символов.']
  if (skus.has(fold(p.sku))) return ['sku', 'Артикул «' + p.sku + '» уже занят. Укажите другой.']
  if (persisted?.has(fold(p.sku)) && persisted.get(fold(p.sku))!==p.id)
    return ['sku', 'Артикул «' + p.sku + '» принадлежит другой сохранённой карточке. Сначала сохраните удаление или смену артикула.']
  if (!text(p.category,70,true)) return ['category', 'Выберите категорию или впишите новую до 70 символов.']
  if (!integer(p.price,1,10000000)) return ['price', 'Укажите цену в целых рублях от 1 до 10 000 000.']
  if (!integer(p.oldPrice,0,10000000) || (p.oldPrice && p.oldPrice <= p.price))
    return ['oldPrice', 'Старая цена должна быть выше текущей и не больше 10 000 000 ₽. Без скидки оставьте поле пустым.']
  if (!integer(p.stock,0,100000)) return ['stock', 'Укажите целый остаток от 0 до 100 000 штук.']
  if (!text(p.description,2500)) return ['description', 'Сократите описание до 2500 символов.']
  if (!text(p.specs,1200)) return ['specs', 'Сократите характеристики до 1200 символов.']
  const badLine = p.specs.split(/\r\n?|\n/).findIndex(line => {
    if (!line.trim()) return false
    const i = line.indexOf(':')
    return i < 1 || !line.slice(0,i).trim() || !line.slice(i+1).trim()
  })
  if (badLine >= 0) return ['specs', 'В строке ' + (badLine+1) + ' нужна пара «Название: значение».']
  if (!marketplace(p.wb,'wildberries.ru')) return ['wb', 'Укажите HTTPS-ссылку на товар на wildberries.ru.']
  if (!marketplace(p.ozon,'ozon.ru')) return ['ozon', 'Укажите HTTPS-ссылку на товар на ozon.ru.']
  if (typeof p.active !== 'boolean' || typeof p.featured !== 'boolean') return ['active', 'Проверьте настройки видимости.']
  if (!text(p.image,250) || (p.image && !localImage.test(p.image)) || !Array.isArray(p.images) ||
      p.images.length > 5 || p.images.some(src => !text(src,250,true) || !localImage.test(src)))
    return ['image', 'Загрузите основное фото и до пяти дополнительных изображений через карточку.']
  return null
}

export function validateProducts(content) {
  const list = content?.products
  if (!Array.isArray(list) || list.length > limit) return { error:'В каталоге может быть до 1000 товаров.', id:null }
  const skus = new Set(), ids = new Set()
  for (const p of list) {
    const issue = checkItem(p,skus,ids,persistedSkus.get(content))
    if (issue) return { error:issue[1], id:p?.id ?? null }
    skus.add(fold(p.sku))
    ids.add(p.id)
  }
  return null
}

const icons = {
  add:'M12 5v14M5 12h14', close:'M6 6l12 12M6 18 18 6',
  left:'M20 12H4m7-7-7 7 7 7', right:'M4 12h16m-7-7 7 7-7 7',
  star:'m12 2 3.1 6.4 7 1-5.1 5 1.2 7-6.2-3.3-6.2 3.3 1.2-7-5.1-5 7-1z',
  copy:'M9 8h11v13H9zM5 16H3V3h11v2',
  trash:'M3 6h18M9 6V3h6v3m-10 0 1 15h12l1-15m-9 4v7m4-7v7',
  up:'M12 20V4m-7 7 7-7 7 7', down:'M12 4v16m-7-7 7 7 7-7',
  search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0Zm-2.1 5.4 5.1 5.1',
  photo:'M3 4h18v16H3zM3 16l5-5 5 5 3-3 5 5M16 8h.1',
  upload:'M4 16v4h16v-4M7 8l5-5 5 5m-5-5v12',
  download:'M4 16v4h16v-4M7 10l5 5 5-5M12 3v12',
  menu:'M5 12h.2M12 12h.2M19 12h.2', edit:'m4 16 13-13 4 4L8 20l-5 1zM14 6l4 4',
  check:'m4 12 5 5L20 6', file:'M6 2h8l5 5v15H6zM14 2v6h5M9 12h7M9 16h7',
}
function el(tag, cls, label) {
  const node = document.createElement(tag)
  if (cls) node.className = cls
  if (label != null) node.textContent = label
  return node
}
function icon(key) {
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns,'svg'), path = document.createElementNS(ns,'path')
  svg.setAttribute('viewBox','0 0 24 24')
  svg.setAttribute('aria-hidden','true')
  path.setAttribute('d',icons[key])
  svg.append(path)
  return svg
}
function button(label, cls, handler, symbol, compact = false) {
  const node = el('button',cls)
  node.type = 'button'
  if (symbol) node.append(icon(symbol))
  if (compact) {
    node.title = label
    node.setAttribute('aria-label',label)
  } else node.append(label)
  node.addEventListener('click',handler)
  return node
}
function select(label, options) {
  const node = el('select')
  node.setAttribute('aria-label',label)
  node.append(...options.map(([value,name])=>new Option(name,value)))
  return node
}
function checkbox(label, checked, onChange) {
  const input = el('input')
  input.type = 'checkbox'
  input.setAttribute('aria-label',label)
  input.checked = checked
  input.addEventListener('change',()=>onChange(input.checked))
  return input
}
function notice() {
  const node = el('div','pa-notice')
  node.setAttribute('role','alert')
  node.hidden = true
  return node
}
function categories(list) {
  return [...new Set(list.map(p=>p.category.trim()).filter(Boolean))].sort(compare)
}
function categoryList(list) {
  const options = el('datalist')
  options.id = 'pa-categories'
  for (const value of categories(list)) options.append(new Option(value,value))
  return options
}
function thumbnail(src, api, alt = '') {
  const box = el('span','pa-photo')
  box.append(icon('photo'))
  if (src && localImage.test(src)) {
    const img = el('img')
    img.alt = alt
    img.loading = 'lazy'
    img.decoding = 'async'
    img.addEventListener('error',()=>img.remove(),{ once:true })
    box.append(img)
    Promise.resolve(api.resolveMedia(src)).then(url=>{
      if (url && box.contains(img)) img.src = url
      else img.remove()
    }).catch(()=>img.remove())
  }
  return box
}
const issued = new WeakMap()
function uniqueSku(list, used, base = 'AZ') {
  for (const p of list) used.add(fold(p.sku))
  for (let i=1; ;i++) {
    const suffix = '-' + String(i).padStart(3,'0')
    const result = base.trim().slice(0,60-suffix.length) + suffix
    if (!used.has(fold(result))) {
      used.add(fold(result))
      return result
    }
  }
}
function draft(list, used, category, clone) {
  const id = 'p-' + Array.from(crypto.getRandomValues(new Uint8Array(12)),b=>b.toString(16).padStart(2,'0')).join('')
  if (clone) return {
    ...clone,id,sku:uniqueSku(list,used,clone.sku),title:(clone.title.slice(0,149)+' (копия)').trim(),
    images:[...clone.images],active:false,featured:false,stock:0,wb:'',ozon:''
  }
  return { id,sku:uniqueSku(list,used),title:'',category,description:'',price:null,oldPrice:0,stock:0,active:false,
    featured:false,image:'',images:[],wb:'',ozon:'',specs:'' }
}

const filters = [
  ['','Все',()=>true],
  ['active','Опубликованы',p=>p.active],
  ['hidden','Скрыты',p=>!p.active],
  ['stock','Заканчиваются',(p,n)=>p.active && n>0 && n<=3],
  ['out','Нет в наличии',(p,n)=>p.active && n===0],
  ['sale','Со скидкой',p=>p.oldPrice>p.price],
  ['featured','На витрине',p=>p.featured],
]
const sorting = [
  ['','По порядку'],['title','По названию',(a,b)=>compare(a.title,b.title)],
  ['stock','Сначала мало'],['asc','Сначала дешевле',(a,b)=>a.price-b.price],
  ['desc','Сначала дороже',(a,b)=>b.price-a.price]
]
const bulkOptions = [
  ['show','Опубликовать'],['hide','Скрыть'],['star','На витрину'],['unstar','Убрать с витрины'],
  ['category','Сменить категорию'],['stock','Установить остаток'],['delete','Удалить товары']
]

function downloadCsv(name, text) {
  const link = el('a')
  link.download = name + '.csv'
  link.href = URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'}))
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}

function csvTools(api, refresh) {
  const box = el('details','pa-csv'), summary = el('summary','button subtle','Файлы CSV')
  summary.prepend(icon('file'))
  const content = el('div','pa-csv-content')
  const controls = el('div','pa-row'), input = el('input'), error = notice()
  input.type = 'file'
  input.accept = '.csv,text/csv'
  input.hidden = true
  input.setAttribute('aria-label','Выберите CSV для импорта')
  const load = button('Импорт CSV','button',()=>input.click(),'upload')
  const download = button('Экспорт CSV','button',()=>{
    const bad = validateProducts(api.content)
    if (bad) return showErrors([bad.error])
    downloadCsv('products',exportCsv(api.content.products))
  },'download')
  function showErrors(errors) {
    error.replaceChildren(...errors.slice(0,10).map(msg=>el('div','',msg)))
    if (errors.length>10) error.append(el('div','','Других ошибок — '+(errors.length-10)))
    error.hidden = false
  }
  input.addEventListener('change',async ()=>{
    const file = input.files[0]
    input.value = ''
    if (!file) return
    error.hidden = true
    load.disabled = true
    try {
      const csv = await readCsvFile(file)
      if (!box.isConnected) return
      const result = importCsv(csv,api.content.products)
      if (result.errors.length) return showErrors(result.errors)
      const bad = validateProducts({products:result.products})
      if (bad) return showErrors([bad.error])
      const details = 'Новых товаров — ' + result.created + '. Обновлений по артикулу — ' + result.updated +
        '. Фотографии сохранятся. После импорта проверьте цены и остатки перед сохранением каталога.'
      if (!await api.ask('Применить импорт CSV?',details,'Импортировать') || !box.isConnected) return
      api.content.products = result.products
      api.dirty()
      refresh()
      api.note('Импорт завершён. Добавлено ' + result.created + ', обновлено ' + result.updated + '.')
    } catch (e) { showErrors([e.message || 'Не удалось прочитать файл CSV.']) }
    finally { load.disabled = false }
  })
  controls.append(load,download,button('Скачать шаблон','pa-link',()=>downloadCsv('products-template',templateCsv())),input)
  content.append(controls,el('p','','Для добавления нужны артикул, название, категория и цена. Для обновления оставьте артикул и столбцы, которые хотите изменить. Пустая ячейка очищает необязательное поле. Фото в CSV не передаются.'),error)
  box.append(summary,content)
  return box
}

export function renderProducts(panel, api) {
  const root = el('div','pa-products')
  root.inert = !!api.disabled
  panel.append(root)
  const list = () => api.content.products
  if (!issued.has(api.content)) issued.set(api.content,new Set(list().map(p=>fold(p.sku))))
  if (!persistedSkus.has(api.content)) persistedSkus.set(api.content,new Map(list().map(p=>[fold(p.sku),p.id])))
  const selection = new Set()
  let page = 0, status = filters.some(f=>f[0]===api.action) ? api.action : ''
  let category = '', query = '', sort = '', pageRows = [], matches = [], counts = new Map()
  let tabs, search, folder, order, table, range, bulk, pager, grid
  root.addEventListener('pa-stock',()=>{
    const editor=root.querySelector('.pa-editor')
    if (editor) editor.dispatchEvent(new Event('pa-stock'))
    else {
      selection.clear()
      updateCounts()
      draw()
    }
  })

  function reset() {
    selection.clear()
    page = 0
    category = query = sort = status = ''
  }
  function applyChange() {
    api.dirty()
    selection.clear()
    renderList()
  }
  function closeMenus(except) {
    for (const menu of root.querySelectorAll('.pa-menu[open]')) if (menu !== except) menu.open = false
  }
  root.addEventListener('keydown',event=>{
    const menu = event.target.closest('.pa-menu')
    if (event.key === 'Escape' && menu?.open) {
      menu.open = false
      menu.querySelector('summary').focus()
    }
  })
  root.addEventListener('click',event=>closeMenus(event.target.closest('.pa-menu')))
  root.addEventListener('focusin',event=>closeMenus(event.target.closest('.pa-menu')))
  function jumpTo(node) {
    node.focus({preventScroll:true})
    node.scrollIntoView({block:'start',behavior:'instant'})
  }
  function openCard(p, fresh = false, invalid) {
    const original = fresh && !p.title ? JSON.stringify(p) : null
    const card = productCard(api,p,{
      fresh,invalid,
      duplicate:()=>create(p),
      remove:()=>remove([p]),
      back:()=>{
        const origin = list().indexOf(p)
        if (original && origin>=0 && original===JSON.stringify(p)) {
          list().splice(origin,1)
          api.dirty()
        }
        if (fresh && origin>=0) {
          reset()
          page = Math.floor(origin/pageSize)
        }
        renderList()
        const i = pageRows.indexOf(p)
        const node = i===-1 ? search : table.querySelectorAll('.pa-product')[i]
        node.focus({preventScroll:true})
        node.scrollIntoView({block:'center',behavior:'instant'})
      }
    })
    root.replaceChildren(card)
    if (invalid) {
      requestAnimationFrame(()=>{
        if (!card.isConnected) return
        const field = card.querySelector('[aria-invalid="true"]') || card.querySelector('.pa-notice')
        field?.focus({preventScroll:true})
        field?.scrollIntoView({block:'center',behavior:'instant'})
      })
    } else {
      window.scrollTo({top:0,behavior:'instant'})
      card.querySelector(fresh ? '[name="title"]' : '.pa-back')?.focus({preventScroll:true})
    }
  }
  function create(base) {
    if (list().length >= limit) return api.note('В каталоге уже 1000 товаров.',true)
    const p = draft(list(),issued.get(api.content),category,base)
    list().splice(base ? list().indexOf(base)+1 : 0,0,p)
    api.dirty()
    openCard(p,true)
    if (base) api.note('Копия скрыта. Проверьте артикул, остаток и ссылки.')
  }
  async function remove(rows) {
    const one = rows.length===1
    const label = one ? '«' + (rows[0].title || rows[0].sku || 'Новый товар') + '»' : 'Выбрано товаров — ' + rows.length
    const yes = await api.ask(one ? 'Удалить товар?' : 'Удалить выбранные товары?',
      label + '. После сохранения вернуть ' + (one?'карточку':'карточки') + ' не получится.', 'Удалить')
    if (!yes || !root.isConnected) return
    const targets = new Set(rows)
    api.content.products = list().filter(p=>!targets.has(p))
    applyChange()
    api.note(one ? 'Товар удалён из списка.' : 'Удалено товаров — ' + targets.size + '.')
  }
  function updateOrder(p, delta) {
    const from = list().indexOf(p), to = from+delta
    if (to<0 || to>=list().length) return
    list().splice(to,0,list().splice(from,1)[0])
    reset()
    page = Math.floor(to/pageSize)
    applyChange()
    table.querySelectorAll('.pa-product')[to % pageSize]?.focus()
  }
  function renderList() {
    const bar = el('div','pa-actions')
    const add = button('Добавить товар','button lime',()=>create(),'add')
    add.disabled = list().length>=limit
    bar.append(add,csvTools(api,()=>{reset(); renderList()}))
    grid = el('section','pa-grid')
    grid.setAttribute('aria-label','Список товаров')
    tabs = el('div','pa-tabs')
    const controls = el('div','pa-controls'), box = el('div','pa-search')
    search = el('input')
    search.type = 'search'
    search.placeholder = 'Название или артикул'
    search.setAttribute('aria-label','Поиск по названию или артикулу')
    search.value = query
    box.append(icon('search'),search)
    const options = categories(list())
    if (!options.includes(category)) category = ''
    folder = select('Категория',[['','Категории'],...options.map(c=>[c,c])])
    folder.value = category
    order = select('Сортировка товаров',sorting)
    order.value = sort
    controls.append(box,folder,order)
    range = el('div','pa-range')
    range.setAttribute('role','status')
    bulk = el('div','pa-bulk')
    table = el('table','pa-table')
    table.setAttribute('aria-label','Товары каталога')
    pager = el('div','pa-pager')
    grid.append(tabs,controls,range,bulk,table,pager)
    root.replaceChildren(bar,grid,categoryList(list()))
    search.addEventListener('input',()=>{query=search.value; filterChanged()})
    folder.addEventListener('change',()=>{category=folder.value; filterChanged()})
    order.addEventListener('change',()=>{sort=order.value; page=0; draw()})
    for (const [value,name] of filters) {
      const tab = button(name,'pa-tab',()=>{
        status = value
        tab.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'})
        filterChanged()
      })
      tab.dataset.status = value
      tab.append(el('span'))
      tabs.append(tab)
    }
    updateCounts()
    draw()
    const selectedTab = tabs.querySelector('[aria-pressed=true]')
    tabs.scrollLeft = Math.max(0,selectedTab.offsetLeft-tabs.offsetLeft-16)
  }
  function updateCounts() {
    counts = new Map(list().map(p=>[p,remaining(p)]))
    for (const [index,[,,test]] of filters.entries()) {
      tabs.children[index].lastElementChild.textContent = list().filter(p=>test(p,counts.get(p))).length
    }
  }
  function filterChanged() {
    selection.clear()
    page = 0
    draw()
  }
  function draw() {
    for (const tab of tabs.children) tab.setAttribute('aria-pressed',String(tab.dataset.status===status))
    const test = filters.find(f=>f[0]===status)[2], term = fold(query)
    matches = list().filter(p=>test(p,counts.get(p)) && (!category || p.category.trim()===category) &&
      (!term || fold(p.title+' '+p.sku+' '+p.category).includes(term)))
    if (sort) matches.sort(sort==='stock' ? (a,b)=>counts.get(a)-counts.get(b) : sorting.find(s=>s[0]===sort)[2])
    const pages = Math.ceil(matches.length/pageSize)
    page = Math.max(0,Math.min(page,pages-1))
    const start = page*pageSize
    pageRows = matches.slice(start,start+pageSize)
    const result = 'Найдено ' + matches.length + ' из ' + list().length
    range.replaceChildren(el('span','',result))
    if (query || category || sort || status) range.append(button('Сбросить','pa-link',()=>{reset();renderList();search.focus()},'close'))
    table.hidden = matches.length===0
    table.replaceChildren()
    pager.replaceChildren()
    pager.hidden = pages===1
    if (!matches.length) {
      bulk.hidden = true
      pager.append(el('p','',list().length ? 'По этим условиям товаров нет.' : 'В каталоге пока нет товаров. Добавьте первый или импортируйте CSV.'))
      return
    }
    const head = el('thead'), line = el('tr'), body = el('tbody'), first = el('th')
    first.append(checkbox('Выбрать страницу',false,checked=>{
      for (const p of pageRows) checked ? selection.add(p.id) : selection.delete(p.id)
      updateSelection()
    }))
    line.append(first)
    for (const label of ['Товар','Цена','Свободно','Статус','Действия']) line.append(el('th','',label))
    head.append(line)
    for (const p of pageRows) body.append(productRow(p))
    table.append(head,body)
    updateSelection()
    if (pages>1) {
      const turn = step=>{page+=step;draw();jumpTo(search)}
      const prev = button('Назад','button',()=>turn(-1),'left',true)
      const next = button('Дальше','button',()=>turn(1),'right',true)
      prev.disabled = page===0
      next.disabled = page===pages-1
      pager.append(prev,el('span','', (start+1)+'–'+(start+pageRows.length)+' из '+matches.length),next)
    }
  }
  function productRow(p) {
    const row = el('tr'), pick = el('td','pa-pick'), item = el('td','pa-item')
    row.dataset.id = p.id
    const name = p.title || 'Без названия'
    pick.append(checkbox('Выбрать «'+name+'»',selection.has(p.id),checked=>{
      checked ? selection.add(p.id) : selection.delete(p.id)
      updateSelection()
    }))
    const edit = button('','pa-product',()=>openCard(p))
    const details = el('span','pa-name')
    details.append(el('strong','',name),el('span','',p.sku + (p.category ? ' · ' + p.category : '')))
    edit.append(thumbnail(p.image,api),details)
    edit.title = 'Редактировать «' + name + '»'
    item.append(edit)
    const price = el('td','pa-price')
    price.append(el('strong','',p.price ? rub.format(p.price) : '—'))
    if (p.oldPrice>p.price && p.price) price.append(el('del','',rub.format(p.oldPrice)))
    const n = counts.get(p)
    const stock = el('td','pa-stock'+(n<=3?' pa-low':''),n+' шт.')
    if (n!==p.stock) stock.append(el('small','','из '+p.stock))
    const state = el('td','pa-state')
    const toggle = button(p.active?'Опубликован':'Скрыт','pa-status',()=>{
      p.active=!p.active
      applyChange()
    })
    toggle.setAttribute('aria-pressed',String(p.active))
    toggle.title = (p.active?'Скрыть':'Опубликовать') + ' «'+name+'»'
    state.append(toggle)
    const actions = el('td','pa-cell-actions'), group = el('div','pa-row')
    const star = button((p.featured?'Убрать с витрины':'На витрину')+' «'+name+'»','pa-icon pa-star',()=>{
      p.featured=!p.featured
      applyChange()
    },'star',true)
    star.setAttribute('aria-pressed',String(p.featured))
    const menu = el('details','pa-menu'), trigger = el('summary','pa-icon'), pop = el('div','pa-pop')
    trigger.append(icon('menu'))
    trigger.title = 'Действия с товаром «'+name+'»'
    trigger.setAttribute('aria-label',trigger.title)
    const copy = button('Дублировать','',()=>create(p),'copy')
    copy.disabled = list().length>=limit
    const i = list().indexOf(p)
    const up = button('Выше','',()=>updateOrder(p,-1),'up')
    const down = button('Ниже','',()=>updateOrder(p,1),'down')
    up.disabled = i===0
    down.disabled = i===list().length-1
    pop.append(button('Редактировать','',()=>openCard(p),'edit'),copy,up,down,
      button('Удалить','pa-danger',()=>remove([p]),'trash'))
    menu.append(trigger,pop)
    menu.addEventListener('toggle',()=>{
      if (!menu.open) return
      const rect = trigger.getBoundingClientRect()
      menu.classList.toggle('pa-above',rect.bottom+pop.offsetHeight+110>innerHeight && rect.top>pop.offsetHeight+60)
    })
    group.append(star,menu)
    actions.append(group)
    row.append(pick,item,price,stock,state,actions)
    return row
  }
  function updateSelection() {
    const all = table.querySelector('thead input')
    const boxes = table.querySelectorAll('tbody input')
    let selectedHere=0
    for (const [i,p] of pageRows.entries()) {
      const selected = selection.has(p.id)
      if (selected) selectedHere++
      boxes[i].checked = selected
      boxes[i].closest('tr').classList.toggle('pa-picked',selected)
    }
    all.checked = selectedHere===boxes.length
    all.indeterminate = selectedHere>0 && !all.checked
    bulk.hidden = !selection.size
    if (!selection.size) return
    bulk.replaceChildren(el('strong','','Выбрано ' + selection.size))
    if (matches.length>pageSize && selection.size<matches.length) {
      bulk.append(button('Выбрать все ' + matches.length,'pa-link',()=>{
        for (const p of matches) selection.add(p.id)
        updateSelection()
      }))
    }
    const change = select('Действие с выбранными товарами',bulkOptions), value = el('input')
    value.hidden = true
    change.addEventListener('change',()=>{
      value.hidden = !['stock','category'].includes(change.value)
      value.value = ''
      value.type = change.value==='stock' ? 'number' : 'text'
      value.placeholder = change.value==='stock' ? 'Запас, шт.' : 'Категория'
      value.setAttribute('aria-label',value.placeholder)
      if (change.value==='stock') { value.min=0;value.max=100000;value.removeAttribute('list') }
      if (change.value==='category') { value.maxLength=70;value.setAttribute('list','pa-categories') }
    })
    bulk.append(change,value,button('Применить','button',async ()=>{
      const rows = list().filter(p=>selection.has(p.id))
      const action = change.value
      if (action==='delete') return remove(rows)
      if (action==='stock' && !integer(value.valueAsNumber,0,100000)) {
        value.focus();return api.note('Укажите целый запас от 0 до 100 000 штук.',true)
      }
      if (action==='category' && !value.value.trim()) {
        value.focus();return api.note('Выберите категорию или впишите новую.',true)
      }
      if (action==='stock' && !await api.ask('Заменить запас на '+value.valueAsNumber+' шт.?','Товаров — '+rows.length+'. Запас включает уже занятые заказами единицы.','Заменить')) return
      for (const p of rows) {
        if (action==='show' || action==='hide') p.active = action==='show'
        if (action==='star' || action==='unstar') p.featured = action==='star'
        if (action==='category') p.category = value.value.trim()
        if (action==='stock') p.stock = value.valueAsNumber
      }
      applyChange()
      api.note('Изменено товаров — ' + rows.length + '.')
    }),button('Снять выделение','pa-icon',()=>{selection.clear();updateSelection()},'close',true))
  }

  const invalid = api.invalid
  const selected = list().find(p=>p.id===(invalid?.id || api.productId))
  if (selected) openCard(selected,false,invalid)
  else if (api.action==='add' && !api.disabled && list().length<limit) create()
  else renderList()
}

function productCard(api,p,options) {
  const card = el('div','pa-editor')
  const list = api.content.products
  const controls = new Map(), alert = notice()
  alert.tabIndex = -1
  const others = list.filter(entry=>entry!==p)
  const skus = new Set(others.map(entry=>fold(entry.sku))), ids = new Set(others.map(entry=>entry.id))
  const validate = ()=>checkItem(p,skus,ids,persistedSkus.get(api.content))
  const title = el('h2','pa-title'), bar = el('div','pa-card-bar')
  const position = el('input')
  position.type='number'
  position.inputMode='numeric'
  position.min=1
  position.max=list.length
  position.value=list.indexOf(p)+1
  function move() {
    const index = list.indexOf(p), n = position.valueAsNumber
    if (!integer(n,1,list.length)) {
      position.value=index+1
      api.note('Укажите место от 1 до '+list.length+'.',true)
    } else if (index!==n-1) {
      list.splice(n-1,0,list.splice(index,1)[0])
      api.dirty()
    }
  }
  position.addEventListener('change',move)
  position.addEventListener('keydown',e=>{if(e.key==='Enter')position.blur()})

  function error(issue) {
    for (const input of controls.values()) input.removeAttribute('aria-invalid')
    alert.hidden = !issue
    if (!issue) return
    const [key,message] = issue
    alert.textContent = message
    const input = controls.get(key)
    if (input) input.setAttribute('aria-invalid','true')
    return input || alert
  }
  function done() {
    const invalid = error(validate())
    if (invalid) {
      invalid.focus()
      invalid.scrollIntoView({block:'center',behavior:'instant'})
      api.note(alert.textContent,true)
      return
    }
    options.back()
  }
  const copy = button('Дублировать','button subtle',options.duplicate,'copy')
  copy.disabled = list.length>=limit
  const remove = button('Удалить','button danger',options.remove,'trash')
  bar.append(button('К товарам','button pa-back',options.back,'left'),copy,remove)
  const layout = el('div','pa-card-layout'), form = el('div','pa-sections'), side = el('aside','pa-sections pa-side')
  function section(caption) {
    const group = el('section','pa-group')
    group.append(el('h3','',caption))
    return group
  }
  function field(key,label,max,opts={}) {
    const node = el('label','field'+(opts.wide?' field-wide':''))
    const input = el(opts.rows?'textarea':'input')
    input.name = key
    input.required = !!opts.required
    if (opts.rows) input.rows=opts.rows
    if (opts.type) input.type = opts.type
    if (opts.type==='number') {
      input.min = key==='price' ? 1 : 0
      input.max = max
      input.inputMode = 'numeric'
    } else input.maxLength = max
    if (opts.placeholder) input.placeholder=opts.placeholder
    if (key==='category') input.setAttribute('list','pa-categories')
    input.value = key==='oldPrice' && !p[key] ? '' : p[key] ?? ''
    input.addEventListener('input',()=>{
      if (opts.type==='number') {
        p[key] = input.value==='' ? (key==='oldPrice' && !input.validity.badInput ? 0 : null) : input.valueAsNumber
      } else p[key] = input.value.trim()
      changed()
    })
    input.addEventListener('change',()=>{
      if (opts.type!=='number') input.value = p[key]
    })
    controls.set(key,input)
    node.append(el('span','field-label',label),input)
    if (opts.hint) node.append(el('small','field-hint',opts.hint))
    return node
  }
  function flag(key,label) {
    const row = el('label','pa-switch',label)
    const input = checkbox(label,p[key],checked=>{p[key]=checked; changed()})
    input.name=key
    controls.set(key,input)
    row.append(input)
    return row
  }
  const details = section('О товаре'), names = el('div','fields')
  names.append(field('title','Название',160,{wide:true,required:true,placeholder:'Название на сайте'}),
    field('sku','Артикул',60,{required:true}),field('category','Категория',70,{required:true,placeholder:'Выберите или впишите новую'}))
  details.append(names)
  const price = section('Цена и наличие'), amounts = el('div','fields pa-numbers'), balance = el('p','pa-balance')
  amounts.append(field('price','Цена, ₽',10000000,{type:'number',required:true,placeholder:'0'}),
    field('oldPrice','Старая цена, ₽',10000000,{type:'number',placeholder:'Без скидки'}),
    field('stock','Запас, шт.',100000,{type:'number',required:true}))
  price.append(amounts,balance,el('p','field-hint','В запас входят единицы, занятые или выданные по тестовым заказам.'))
  const description = section('Описание и характеристики'), about = el('div','fields')
  about.append(field('description','Описание',2500,{wide:true,rows:5,placeholder:'Для чего подходит изделие и что входит в комплект'}),
    field('specs','Характеристики',1200,{wide:true,rows:4,placeholder:'Материал: PETG\nЦвет: чёрный',hint:'Каждая характеристика с новой строки. Название и значение разделите двоеточием.'}))
  description.append(about)
  const marketplaces = section('Маркетплейсы'), links = el('div','fields')
  links.append(field('wb','Wildberries',1500,{type:'url',placeholder:'https://www.wildberries.ru/…',wide:true}),
    field('ozon','Ozon',1500,{type:'url',placeholder:'https://www.ozon.ru/…',wide:true}))
  marketplaces.append(links)
  const settings = section('Показ в каталоге'), rank = el('label','pa-rank','Позиция в списке')
  rank.append(position)
  settings.append(flag('active','Опубликован'),flag('featured','На витрине'),
    el('p','field-hint','На витрине отмеченные товары идут первыми при сортировке «Рекомендуем».'),rank)
  if (!options.fresh && p.active) {
    const visit = el('a','pa-link','Открыть сохранённую версию ↗')
    visit.href = (api.demo?'./?demo=1':'./')+'#product/'+encodeURIComponent(p.id)
    visit.target = '_blank'
    visit.rel = 'noopener noreferrer'
    settings.append(visit)
  }
  const photos = section('Фотографии')
  const add = photoControls(photos,api,p)
  controls.set('image',add)
  side.append(photos,settings)
  form.append(details,price,description,marketplaces)
  const end = el('div','pa-end')
  end.append(button('Готово','button lime',done,'check'),el('span','field-hint','К списку товаров. Сохраните изменения в нижней панели.'))
  form.append(end)
  layout.append(form,side)
  card.append(bar,title,alert,layout,categoryList(list))
  function paint() {
    title.textContent = p.title || (options.fresh?'Новый товар':'Карточка товара')
    const free = remaining(p)
    const discount = p.oldPrice>p.price && p.price ? Math.round((1-p.price/p.oldPrice)*100) : 0
    balance.textContent = (discount ? 'Скидка '+discount+' % · ' : '') +
      (integer(p.stock,0,100000) ? 'Свободно '+free+' шт.' : 'Укажите запас')
  }
  function changed() {
    api.dirty()
    if (!alert.hidden) error(validate())
    paint()
  }
  paint()
  card.addEventListener('pa-stock',paint)
  if (options.invalid) error(validate() || ['id',options.invalid.error])
  return card
}

function photoControls(section,api,p) {
  const gallery = el('div','pa-gallery')
  const input = el('input')
  input.type = 'file'
  input.multiple = true
  input.accept = 'image/jpeg,image/png,image/webp'
  input.setAttribute('aria-label','Загрузить фото товара')
  input.hidden = true
  const feedback = notice(), status = el('div','pa-photo-status')
  status.setAttribute('role','status')
  const all = ()=>[p.image,...p.images].filter(Boolean)
  let replace = -1, loading = false
  const add = button('Добавить фото','button pa-add-photo',()=>choose(-1),'upload')
  section.append(gallery,add,input,status,el('p','field-hint','До 6 фото JPG, PNG или WebP, каждое до 12 МБ. Первое — обложка.'),feedback)
  function set(items) {
    p.image = items[0] || ''
    p.images = items.slice(1)
    api.dirty()
    paint()
  }
  function choose(index) {
    replace = index
    input.multiple = index===-1
    input.click()
  }
  function paint() {
    const items = all()
    gallery.replaceChildren()
    if (!items.length) gallery.append(button('Перенесите фото сюда','pa-drop',()=>choose(-1),'photo'))
    for (const [i,url] of items.entries()) {
      const box = el('div','pa-shot'), actions = el('div','pa-row')
      const label = i===0 ? 'Обложка' : 'Фото '+(i+1)
      const image = button('Заменить '+label.toLowerCase(),'pa-replace',()=>choose(i),null,true)
      image.append(thumbnail(url,api,label))
      const move = target=>{
        const photos = all()
        photos.splice(target,0,photos.splice(i,1)[0])
        set(photos)
      }
      if (i) actions.append(button('Сделать обложкой','pa-icon',()=>move(0),'star',true))
      if (i>1) actions.append(button('Переместить левее','pa-icon',()=>move(i-1),'left',true))
      actions.append(button('Заменить фото '+(i+1),'pa-icon',()=>choose(i),'edit',true),
        button('Удалить фото '+(i+1),'pa-icon pa-danger',()=>set(items.filter((_,n)=>n!==i)),'trash',true))
      box.append(image,actions)
      gallery.append(box)
    }
    add.disabled = items.length>=6
  }
  async function upload(files,idx) {
    if (loading || !files.length) return
    feedback.hidden = true
    status.textContent = ''
    const items = all()
    const fail = msg=>{feedback.hidden=false;feedback.textContent=msg}
    if ((idx===-1 && items.length+files.length>6) || (idx>=0 && files.length!==1)) return fail('В карточке помещается до шести фото. Сократите выбор.')
    if (files.some(file=>!['image/jpeg','image/webp','image/png'].includes(file.type) || !file.size || file.size>12*1024*1024))
      return fail('Выберите непустые фото JPG, PNG или WebP размером до 12 МБ.')
    loading = true
    section.inert = true
    api.busy?.(true)
    try {
      for (const [i,file] of files.entries()) {
        status.textContent = 'Загрузка '+(i+1)+' из '+files.length+'…'
        const url = await api.upload(file)
        if (!section.isConnected) return
        if (!url || !localImage.test(url)) throw new Error('Не удалось получить адрес файла. Загрузите фото ещё раз.')
        if (idx===-1) items.push(url)
        else items[idx]=url
        set(items)
      }
      status.textContent=''
    } catch (e) {
      status.textContent=''
      fail(e.message || 'Не удалось загрузить фото.')
    } finally {
      loading=false
      section.inert=false
      api.busy?.(false)
    }
  }
  input.addEventListener('change',()=>{
    const files=[...input.files]
    input.value=''
    upload(files,replace)
  })
  section.addEventListener('dragover',event=>{
    event.preventDefault()
    section.classList.add('pa-drag')
  })
  section.addEventListener('dragleave',event=>{
    if (!section.contains(event.relatedTarget)) section.classList.remove('pa-drag')
  })
  section.addEventListener('drop',event=>{
    event.preventDefault()
    section.classList.remove('pa-drag')
    upload([...event.dataTransfer.files],-1)
  })
  paint()
  return add
}
