// IDs and media belong to the catalogue, never to the spreadsheet. The SKU
// matches a row to a card even if the sheet has been sorted or filtered.
const FIELDS = [
  ['sku', 'Артикул', 'код товара', 'артикул товара', 'арт', 'код', 'артикул продавца'],
  ['title', 'Название', 'наименование', 'название товара', 'наименование товара', 'name'],
  ['category', 'Категория', 'категория товара', 'группа', 'раздел'],
  ['price', 'Цена', 'цена руб', 'цена ₽', 'цена в рублях', 'стоимость', 'цена продажи', 'цена со скидкой'],
  ['oldPrice', 'Старая цена', 'старая цена руб', 'старая цена ₽', 'цена до скидки', 'цена без скидки', 'прежняя цена'],
  ['stock', 'Остаток', 'количество', 'кол-во', 'остаток шт', 'количество шт', 'остаток на складе', 'на складе', 'qty'],
  ['active', 'Опубликован', 'публикация', 'опубликовано', 'активен', 'активный', 'показывать', 'видимость', 'published'],
  ['featured', 'На главной', 'хит', 'рекомендуем', 'избранное', 'избранный', 'популярный', 'в подборке'],
  ['description', 'Описание', 'описание товара', 'текст'],
  ['specs', 'Характеристики', 'параметры', 'свойства', 'specifications'],
  ['wb', 'Wildberries', 'ссылка Wildberries', 'ссылка на Wildberries', 'ссылка WB', 'Вайлдберриз', 'ВБ'],
  ['ozon', 'Ozon', 'ссылка Ozon', 'ссылка на Ozon', 'Озон', 'ссылка на Озон'],
]

const LIMIT = 10 * 1024 * 1024
const TOO_LARGE = 'Размер CSV превышает 10 МБ. Разделите таблицу на несколько файлов.'
const COLUMNS = new Map()
const LABELS = Object.fromEntries(FIELDS.map(([field, label]) => [field, label]))
const lengths = {sku:60, title:160, category:70, description:2500, specs:1200, wb:1500, ozon:1500}
const cleanHeader = s => s.toLowerCase().replaceAll('ё', 'е').replace(/[\s._,()\[\]\/\-]+/g, '')
for (const field of FIELDS) for (const label of field) COLUMNS.set(cleanHeader(label), field[0])

// Prefix executable cells with an apostrophe. Doubling a literal leading
// apostrophe makes the conversion reversible, including SKUs with leading zeros.
const needsEscape = (s, key) => /^[\s\u200B-\u200F\uFEFF]*[=+@\-＝＋＠－]/u.test(s) ||
  (key === 'sku' && /^(?:0\d+|\d{15,}|\d+[eE][+-]?\d+)$/.test(s))
function cell(value, key) {
  let s = typeof value === 'boolean' ? (value ? 'Да' : 'Нет') : String(value ?? '')
  if (s.startsWith("'") || needsEscape(s, key)) s = "'" + s
  return '"' + s.replaceAll('"', '""') + '"'
}

export function exportCsv(products) {
  const lines = [FIELDS.map(([, label]) => cell(label)).join(';')]
  for (const product of products) {
    lines.push(FIELDS.map(([key]) => cell(key === 'oldPrice' && !product[key] ? '' : product[key], key)).join(';'))
  }
  return '\uFEFF' + lines.join('\r\n') + '\r\n'
}

export function templateCsv() {
  return exportCsv([{
    sku:'ПРИМЕР-001', title:'Шестерня', category:'Детали', price:790, oldPrice:0, stock:0,
    active:false, featured:false, description:'Пример заполнения. Замените эту строку своими данными.',
    specs:'Материал: PETG\nДиаметр: 70 мм', wb:'', ozon:''
  }])
}

export async function readCsvFile(file) {
  if (!file || !file.size) throw new Error('Файл пуст. Выберите заполненную таблицу CSV.')
  if (file.size > LIMIT) throw new Error(TOO_LARGE)
  let bytes
  try { bytes = new Uint8Array(await file.arrayBuffer()) }
  catch { throw new Error('Не удалось прочитать файл. Сохраните его на устройстве и выберите снова.') }
  if (bytes.length > LIMIT) throw new Error(TOO_LARGE)
  const [a,b,c] = bytes
  if ((a === 0x50 && b === 0x4b && c === 3) || (a === 0xd0 && b === 0xcf && c === 0x11)) {
    throw new Error('В Excel выберите «Сохранить как» → «CSV UTF-8». Файлы XLS и XLSX нужно сначала преобразовать.')
  }
  const decode = label => new TextDecoder(label, {fatal:true}).decode(bytes)
  let text
  try {
    if (a === 255 && b === 254) text = decode('utf-16le')
    else if (a === 254 && b === 255) text = decode('utf-16be')
    else {
      try { text = decode('utf-8') }
      catch (error) {
        if (a === 239 && b === 187 && c === 191) throw error
        text = decode('windows-1251')
      }
    }
  } catch { throw new Error('Проверьте кодировку файла. Подойдёт CSV UTF-8, Windows-1251 или UTF-16 с меткой порядка байтов.') }
  if (!text.trim()) throw new Error('В файле нет данных. Сохраните заполненную таблицу CSV.')
  if (text.includes('\0')) throw new Error('Файл не похож на текстовую таблицу. Сохраните его в формате CSV UTF-8.')
  return text
}

function separator(header) {
  const counts = new Map([[';',0],[',',0],['\t',0],['|',0]])
  let quoted = false
  for (const ch of header) {
    if (ch === '"') quoted = !quoted
    else if (!quoted && counts.has(ch)) counts.set(ch, counts.get(ch) + 1)
  }
  return [...counts].sort((a,b) => b[1]-a[1])[0][0]
}

// Quoted line breaks belong to a value. Keep the physical starting line of each
// logical record so that diagnostics still point to the source of the problem.
function records(text) {
  if (typeof text !== 'string' || !text.trim()) throw new Error('Нет данных для импорта.')
  if (text.length > LIMIT) throw new Error(TOO_LARGE)
  text = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  const directive = /^sep=([;,\t|]) *\n/i.exec(text)
  if (directive) text = text.slice(directive[0].length)
  const delimiter = directive?.[1] || separator(text.match(/^[ \t]*[^ \t\n][^\n]*/m)?.[0] || '')
  const rows = []
  let line = directive ? 2 : 1, start = line, row = [], value = '', quoted = false, closed = false
  for (let i=0; i<=text.length; i++) {
    const ch = text[i] ?? '\n'
    if (value.length > 20000) throw new Error('Строка ' + start + '. Слишком длинная ячейка. Проверьте разделители и кавычки.')
    if (quoted) {
      if (ch === '"') {
        if (text[i+1] === '"') { value += '"'; i++ }
        else { quoted = false; closed = true }
      } else {
        if (ch === '\n') line++
        value += ch
      }
    } else if (ch === delimiter || ch === '\n') {
      row.push(value.trim())
      value = ''
      closed = false
      if (row.length > 64) throw new Error('Строка ' + start + '. Слишком много столбцов. Проверьте разделитель.')
      if (ch === '\n') {
        if (row.some(Boolean)) rows.push({line:start, values:row})
        if (rows.length > 1001) throw new Error('В файле больше 1 000 товаров. Уменьшите число строк.')
        row = []
        start = ++line
      }
    } else if (closed) {
      if (ch !== ' ' && ch !== '\t') throw new Error('Строка ' + line + '. После кавычек должен идти разделитель.')
    } else if (ch === '"') {
      if (value.trim()) throw new Error('Строка ' + line + '. Удвойте кавычки внутри текста и заключите ячейку в кавычки.')
      value = ''
      quoted = true
    } else value += ch
  }
  if (quoted) throw new Error('Строка ' + start + '. Нет закрывающей кавычки.')
  if (rows.length < 2) throw new Error('Нужны заголовки и хотя бы одна строка товара.')
  return rows
}

function columns(header) {
  const result = []
  for (const [i,label] of header.values.entries()) {
    const key = COLUMNS.get(cleanHeader(label))
    if (!key) throw new Error('Заголовок столбца ' + (i+1) + ' не распознан. Сверьте его с шаблоном CSV.')
    if (result.includes(key)) throw new Error('Столбец «' + LABELS[key] + '» указан дважды.')
    result.push(key)
  }
  if (!result.includes('sku')) throw new Error('Добавьте столбец «Артикул». По нему обновляются существующие товары.')
  if (result.length === 1) throw new Error('Добавьте хотя бы один столбец помимо артикула, например «Остаток».')
  return result
}

function parseValue(key, value) {
  const error = reason => { throw new Error('«' + LABELS[key] + '» — ' + reason + '.') }
  if (value.startsWith("'") && (value.startsWith("''") || needsEscape(value.slice(1),key))) value = value.slice(1)
  if (/[\u0000-\u0008\u000B-\u001F\u007F\u202A-\u202E\u2066-\u2069]/.test(value)) error('удалите управляющие символы')
  if (key !== 'description' && key !== 'specs' && /[\n\t]/.test(value)) error('значение должно быть в одну строку')
  if (!value && ['sku','title','category'].includes(key)) error('заполните обязательное поле')
  if (lengths[key] && value.length > lengths[key]) error('максимум ' + lengths[key] + ' знаков')
  if (key === 'stock' || key === 'price' || key === 'oldPrice') {
    if (!value && key === 'oldPrice') return 0
    const min = key === 'price' ? 1 : 0, max = key === 'stock' ? 100000 : 10000000
    const raw = value.replace(key === 'stock' ? /\s*шт\.?$/i : /\s*(₽|руб\.?|RUB)$/i, '')
    if (!/^(?:\d+|\d{1,3}(?:[ \u00a0\u202f]\d{3})+)(?:[.,]0{1,2})?$/.test(raw)) error('укажите целое число от ' + min + ' до ' + max)
    const number = Number(raw.replace(/\s/g,'').replace(',','.'))
    if (!Number.isSafeInteger(number) || number < min || number > max) error('допустимы значения от ' + min + ' до ' + max)
    return number
  }
  if (key === 'active' || key === 'featured') {
    if (/^(?:да|истина|true|yes|1|вкл|опубликован|активен)$/i.test(value)) return true
    if (/^(?:нет|ложь|false|no|0|выкл|скрыт|черновик)$/i.test(value)) return false
    error('укажите «Да» или «Нет»')
  }
  if (key === 'specs') {
    for (const line of value.split('\n')) {
      if (!line.trim()) continue
      const i = line.indexOf(':')
      if (i <= 0 || !line.slice(0,i).trim() || !line.slice(i+1).trim()) error('для каждой характеристики нужна строка «Название: значение»')
    }
  }
  if (value && (key === 'wb' || key === 'ozon')) {
    const host = key === 'wb' ? 'wildberries.ru' : 'ozon.ru'
    let url
    try { url = new URL(value) } catch { error('нужна полная ссылка на товар https://' + host + '/…') }
    if (!/^https:\/\/[^/\\?\s#@:\x00-\x1f]+\//i.test(value) || /[\s\\]/.test(value) ||
        url.username || url.password || url.port || url.pathname === '/' ||
        !(url.hostname === host || url.hostname.endsWith('.'+host))) {
      error('разрешена только ссылка HTTPS на товар с сайта ' + host)
    }
  }
  return value
}

function makeId(ids) {
  let id
  do {
    id = 'p-' + (globalThis.crypto?.randomUUID?.() || Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,12))
  } while (ids.has(id))
  ids.add(id)
  return id
}

export function importCsv(text, existingProducts = []) {
  const fail = errors => ({products:existingProducts, errors, created:0, updated:0})
  try {
    const [header,...rows] = records(text)
    const keys = columns(header)
    const skuIndex = keys.indexOf('sku')
    const result = existingProducts.slice()
    const ids = new Set(result.map(p => p.id))
    const bySku = new Map(), seen = new Map(), errors = []
    for (const [i,product] of result.entries()) {
      const key = product.sku.trim().toLowerCase()
      if (bySku.has(key)) return fail(['В каталоге совпадают артикулы. Исправьте дубликаты перед импортом.'])
      bySku.set(key,i)
    }
    let created = 0, updated = 0
    for (const {line,values} of rows) {
      try {
        if (values.length !== keys.length) throw new Error('В строке ' + values.length + ' ячеек, а в заголовке ' + keys.length + '. Проверьте разделители.')
        const key = parseValue('sku', values[skuIndex]).toLowerCase()
        if (seen.has(key)) throw new Error('Этот артикул уже встречался в строке ' + seen.get(key) + '.')
        seen.set(key,line)
        const index = bySku.get(key)
        const product = index === undefined ? {
          title:'', category:'', price:0, oldPrice:0, stock:0, active:false, featured:false,
          description:'', specs:'', wb:'', ozon:'', image:'', images:[]
        } : {...result[index], images:result[index].images.slice()}
        for (const [i,field] of keys.entries()) product[field] = parseValue(field,values[i])
        if (index === undefined) {
          const missing = ['title','category','price'].filter(key => !keys.includes(key))
          if (missing.length) throw new Error('Для нового товара добавьте столбцы «' + missing.map(k => LABELS[k]).join('», «') + '».')
        }
        if (product.oldPrice && product.oldPrice <= product.price) throw new Error('Старая цена должна быть выше текущей. Чтобы её убрать, укажите 0.')
        if (index === undefined) {
          if (result.length >= 1000) throw new Error('В каталоге может быть не более 1 000 товаров.')
          product.id = makeId(ids)
          result.push(product)
          created++
        } else {
          result[index] = product
          updated++
        }
      } catch (error) {
        errors.push('Строка ' + line + '. ' + error.message)
        if (errors.length === 20) break
      }
    }
    return errors.length ? fail(errors) : {products:result, errors:[], created, updated}
  } catch (error) { return fail([error.message]) }
}
