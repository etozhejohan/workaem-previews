// The published showcase and an explicitly requested demo never change server data.
const site = new URL('./', import.meta.url)
const databaseName = 'irk-shop-demo/' + site.pathname
const mediaPrefix = './demo-media/'
const mediaTypes = new Map([
  ['image/jpeg', 'jpg'], ['image/png', 'png'], ['image/webp', 'webp'],
  ['video/mp4', 'mp4'], ['video/webm', 'webm'],
])
const mib = 1024 * 1024
const objectUrls = new Map()
let connection

class DemoError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

function openDatabase() {
  if (!connection) {
    connection = new Promise((resolve, reject) => {
      const request = indexedDB.open(databaseName, 1)
      request.onupgradeneeded = () => {
        request.result.createObjectStore('content')
        request.result.createObjectStore('media')
      }
      request.onsuccess = () => {
        const db = request.result
        db.onversionchange = () => {
          db.close()
          connection = undefined
        }
        resolve(db)
      }
      request.onerror = () => reject(request.error)
      request.onblocked = () => reject(new DemoError(503, 'Закройте другие вкладки демоверсии и повторите попытку.'))
    }).catch(error => {
      connection = undefined
      throw error
    })
  }
  return connection
}

async function getRecord(store, key) {
  const db = await openDatabase()
  return new Promise((resolve, reject) => {
    const request = db.transaction(store).objectStore(store).get(key)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function currentContent() {
  const saved = await getRecord('content', 'published')
  if (saved?.content) return saved
  const response = await fetch(new URL('content.json', site), {cache: 'no-cache'})
  if (!response.ok) throw new DemoError(503, 'Не удалось загрузить исходный сайт. Обновите страницу.')
  return {content: await response.json(), revision: saved?.revision ?? 1}
}

function validateDraft(content) {
  if (!content || typeof content.brand !== 'string' || !content.brand.trim() ||
      !content.hero?.title?.trim() || !content.contact || !content.legal ||
      !['services', 'works', 'media', 'reviews', 'faq'].every(key => Array.isArray(content[key]))) {
    throw new DemoError(422, 'Проверьте название мастерской, главный заголовок и разделы.')
  }
  const p = content.pricing
  const between = (v, min, max) => Number.isFinite(v) && v >= min && v <= max
  if (!p || !between(p.setup, 0, 1000000) || !between(p.minimum, 0, 1000000) ||
      !between(p.hourly, 0, 100000) || !between(p.flow, 0.1, 1000) || !between(p.wall, 0.05, 10) ||
      !Array.isArray(p.materials) || !p.materials.length || p.materials.some(m =>
        !m.name?.trim() || !between(m.density, 0.1, 10) || !between(m.perGram, 0, 1000))) {
    throw new DemoError(422, 'Проверьте тарифы и укажите хотя бы один материал с плотностью и ценой.')
  }
  const materialNames = p.materials.map(m => m.name.trim().toLowerCase())
  if (new Set(materialNames).size !== materialNames.length) throw new DemoError(422, 'Названия материалов должны различаться.')
}

async function saveDraft({content, revision}) {
  validateDraft(content)
  const db = await openDatabase()
  return new Promise((resolve, reject) => {
    // Both operations must use one transaction so simultaneous tabs cannot overwrite each other.
    const tx = db.transaction('content', 'readwrite')
    const store = tx.objectStore('content')
    const read = store.get('published')
    let updated
    let conflict
    read.onsuccess = () => {
      const previousRevision = read.result?.revision ?? 1
      if (revision !== previousRevision) {
        conflict = new DemoError(409, 'Другая вкладка уже сохранила изменения. Обновите страницу перед повторным редактированием.')
        tx.abort()
        return
      }
      updated = {content, revision: previousRevision + 1}
      store.put(updated, 'published')
    }
    tx.oncomplete = () => resolve(updated)
    tx.onabort = () => reject(conflict || tx.error)
  })
}

function matchesFormat(bytes, format) {
  const text = new TextDecoder('latin1').decode(bytes)
  if (format === 'jpg') return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
  if (format === 'png') return bytes[0] === 137 && text.slice(1, 8) === 'PNG\r\n\x1a\n'
  if (format === 'webp') return text.startsWith('RIFF') && text.slice(8, 12) === 'WEBP'
  if (format === 'mp4') return text.slice(4, 8) === 'ftyp'
  return bytes[0] === 26 && bytes[1] === 69 && bytes[2] === 223 && bytes[3] === 163
}

async function upload(body, headers) {
  const type = (new Headers(headers).get('Content-Type') || body?.type || '').split(';')[0].trim().toLowerCase()
  const format = mediaTypes.get(type)
  if (!format) throw new DemoError(415, 'Выберите изображение JPG, PNG, WebP или видео MP4, WebM.')
  const blob = body instanceof Blob && body.type === type ? body : new Blob([body], {type})
  const limit = type.startsWith('video/') ? 64 : 12
  if (!blob.size || blob.size > limit * mib) throw new DemoError(413, 'Размер файла должен быть от 1 байта до ' + limit + ' МБ.')
  const signature = new Uint8Array(await blob.slice(0, 16).arrayBuffer())
  if (!matchesFormat(signature, format)) throw new DemoError(415, 'Содержимое файла не соответствует выбранному формату.')
  const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('')
  const url = mediaPrefix + id + '.' + format
  const db = await openDatabase()
  await new Promise((resolve, reject) => {
    const tx = db.transaction('media', 'readwrite')
    tx.oncomplete = resolve
    tx.onabort = () => reject(tx.error)
    tx.objectStore('media').add(blob, url)
  })
  return {url}
}

function json(value, status = 200) {
  return new Response(JSON.stringify(value), {status, headers: {'Content-Type': 'application/json; charset=utf-8'}})
}

export async function api(path, options = {}) {
  try {
    const route = (options.method || 'GET').toUpperCase() + ' ' + new URL(path, site).pathname
    switch (route) {
      case 'GET /api/session':
      case 'POST /api/login':
      case 'POST /api/logout':
        return json({authenticated: true, demo: true})
      case 'GET /api/content':
        return json(await currentContent())
      case 'PUT /api/content': {
        if (typeof options.body !== 'string' || options.body.length > 2000000) throw new DemoError(422, 'Проверьте размер и формат разделов.')
        let draft
        try { draft = JSON.parse(options.body) } catch { throw new DemoError(400, 'Не удалось прочитать изменения.') }
        return json(await saveDraft(draft))
      }
      case 'POST /api/upload':
        return json(await upload(options.body, options.headers), 201)
      default:
        throw new DemoError(404, 'Раздел демоверсии не найден.')
    }
  } catch (error) {
    const quota = error?.name === 'QuotaExceededError'
    const message = error instanceof DemoError ? error.message : quota
      ? 'В хранилище браузера закончилось место. Освободите место или выберите меньший файл.'
      : 'Не удалось открыть хранилище демоверсии. Проверьте разрешение на сохранение данных сайта в браузере.'
    return json({error: message, message}, error?.status || (quota ? 507 : 503))
  }
}

export async function resolveMedia(src) {
  if (!src || !src.startsWith(mediaPrefix)) return src || ''
  if (objectUrls.has(src)) return objectUrls.get(src)
  const blob = await getRecord('media', src)
  if (!blob) return ''
  // Parallel components might have requested the same media before the read completed.
  if (!objectUrls.has(src)) objectUrls.set(src, URL.createObjectURL(blob))
  return objectUrls.get(src)
}

export async function loadDemoContent() {
  const {content} = await currentContent()
  const fields = [[content.hero, 'image'], ...content.works.map(item => [item, 'image']),
    ...content.media.map(item => [item, 'src'])]
  for (const product of content.products || []) {
    fields.push([product, 'image'])
    product.images?.forEach((_, index) => fields.push([product.images, index]))
  }
  await Promise.all(fields.map(async ([item, key]) => { item[key] = await resolveMedia(item[key]) }))
  return content
}

// Keep a fresh revision so an old open tab cannot re-publish deleted local files.
export async function resetDemo() {
  const response = await fetch(new URL('content.json', site), {cache:'no-store'})
  if (!response.ok) throw new DemoError(503, 'Не удалось получить исходную версию магазина.')
  const content = await response.json()
  validateDraft(content)
  const db = await openDatabase()
  await new Promise((resolve, reject) => {
    const tx = db.transaction(['content', 'media'], 'readwrite')
    tx.oncomplete = resolve
    tx.onabort = () => reject(tx.error)
    const store = tx.objectStore('content')
    const previous = store.get('published')
    previous.onsuccess = () => {
      store.put({revision:(previous.result?.revision ?? 1) + 1}, 'published')
      tx.objectStore('media').clear()
    }
  })
  for (const url of objectUrls.values()) URL.revokeObjectURL(url)
  objectUrls.clear()
}
