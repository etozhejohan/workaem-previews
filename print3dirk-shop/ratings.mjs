// The public site and the owner panel share a deployment, including on Pages.
// Demo reviews are private to the browser. The live client only talks to its
// own origin and never switches to local reviews if the server is unreachable.
const base = new URL('./', import.meta.url).pathname
const local = ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname)
export const demoRatings = new URLSearchParams(location.search).get('demo') === '1' ||
  /(^|\.)github\.io$/i.test(location.hostname) || location.protocol === 'file:' ||
  (!local && (base !== '/' || document.querySelector('meta[name="content-mode"]')?.content.trim() === 'static'))

const demoKey = 'azbuka:ratings:v1:' + base
const signalKey = 'azbuka:ratings:signal:' + base
const statuses = new Set(['pending', 'published', 'rejected'])
const validId = id => typeof id === 'string' && /^[a-zA-Z0-9_-]{1,60}$/.test(id)
const validScore = rating => Number.isInteger(rating) && rating >= 1 && rating <= 5
const changed = () => window.dispatchEvent(new CustomEvent('ratings:change'))
const storageError = () => new Error('Для демоотзывов разрешите сайту сохранять данные в браузере.')
const invalidData = () => new Error(demoRatings
  ? 'Не удалось прочитать демоотзывы. Можно сбросить демоверсию в панели управления.'
  : 'Не удалось прочитать ответ сервера с отзывами. Повторите попытку позже.')

function failure(message, status) {
  const error = new Error(message)
  error.status = status
  return error
}

window.addEventListener('storage', event => {
  if (event.key === (demoRatings ? demoKey : signalKey) || (demoRatings && event.key === null)) changed()
})

// Mirror server/ratings.mjs so the demo and the public form give the same feedback.
function normalizeText(text = '') {
  if (typeof text !== 'string') throw failure('Проверьте текст отзыва.', 422)
  const value = text.replace(/\r\n?/g, '\n').trim()
  if (value.length > 1000) throw failure('Сократите отзыв до 1000 символов.', 422)
  const check = value.normalize('NFKC')
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u200b\u202a-\u202e\u2066-\u2069]/u.test(check) ||
      /<[^>]*>|(.)\1{12}/u.test(check)) {
    throw failure('Уберите разметку и повторяющиеся символы из отзыва.', 422)
  }
  if (/@|(?:https?:\/\/|www\.)|(?:[\p{L}\d-]+\.)+(?:ru|рф|com|net|org|io|me|su|online|shop)(?![\p{L}\d-])|(?:\d[\s()+.-]*){6}\d/iu.test(check)) {
    throw failure('Уберите ссылки и контактные данные из отзыва.', 422)
  }
  return value
}

function cleanRows(items) {
  if (!Array.isArray(items)) throw invalidData()
  const rows = []
  const seen = new Set()
  for (const item of items) {
    if (!item || !validId(item.id) || !validId(item.productId) || seen.has(item.id)
        || !validScore(item.rating) || !statuses.has(item.status)
        || typeof item.createdAt !== 'string' || !Number.isFinite(Date.parse(item.createdAt))
        || typeof item.text !== 'string') continue
    let text
    try { text = normalizeText(item.text) } catch { continue }
    seen.add(item.id)
    rows.push({
      id: item.id, productId: item.productId, rating: item.rating, text,
      createdAt: new Date(item.createdAt).toISOString(), status: item.status,
    })
  }
  return rows
}

async function request(manage, data) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 10000)
  let response, body
  try {
    response = await fetch(manage ? '/api/ratings/manage' : '/api/ratings', {
      method: data ? 'POST' : 'GET',
      headers: data ? {'Content-Type': 'application/json', Accept: 'application/json'} : {Accept: 'application/json'},
      body: data ? JSON.stringify(data) : undefined,
      mode: 'same-origin', credentials: manage ? 'same-origin' : 'omit',
      cache: 'no-store', redirect: 'error', referrerPolicy: 'strict-origin', signal: controller.signal,
    })
    body = await response.json().catch(() => null)
  } catch {
    throw new Error('Нет связи с сервером отзывов. Проверьте подключение и повторите попытку.')
  } finally { clearTimeout(timer) }
  if (!response.ok) {
    const message = typeof body?.error === 'string' && /^[^<>]{1,400}$/.test(body.error)
      ? body.error : 'Не удалось выполнить операцию с отзывами. Повторите попытку позже.'
    throw failure(message, response.status)
  }
  if (!data) return cleanRows(body?.items)
  if (body?.ok !== true) throw invalidData()
  // Cross-tab notifications for the live site carry no review text or identifiers.
  try { localStorage.setItem(signalKey, String(Math.random())) } catch {}
  changed()
}

function readDemo() {
  let raw
  try { raw = localStorage.getItem(demoKey) } catch { throw storageError() }
  if (raw === null) return []
  try { return cleanRows(JSON.parse(raw)) } catch { throw invalidData() }
}

function editDemo(edit) {
  function commit() {
    const items = readDemo()
    edit(items)
    try { localStorage.setItem(demoKey, JSON.stringify(items)) }
    catch (error) {
      if (error?.name === 'QuotaExceededError') throw new Error('Недостаточно места в браузере для демоотзыва.')
      throw storageError()
    }
    changed()
  }
  return navigator.locks?.request ? navigator.locks.request(demoKey, commit) : commit()
}

export async function getRatings(manage = false) {
  const items = demoRatings ? readDemo() : await request(manage === true)
  return manage === true ? items : items.filter(item => item.status === 'published')
}

export async function addRating(input) {
  if (!validId(input?.productId)) throw failure('Выберите товар для оценки.', 422)
  if (!validScore(input.rating)) throw failure('Выберите оценку от 1 до 5 звёзд.', 422)
  if (input.consent !== true) throw failure('Подтвердите согласие на обработку и публикацию отзыва.', 422)
  const data = {productId: input.productId, rating: input.rating, text: normalizeText(input.text), consent: true}
  if (!demoRatings) return request(false, data)
  await editDemo(items => {
    const recent = items.filter(item => Date.parse(item.createdAt) > Date.now() - 15 * 60 * 1000)
    const compare = text => text.normalize('NFKC').toLowerCase().replace(/\s+/gu, ' ')
    if (recent.some(item => item.productId === data.productId && item.rating === data.rating
        && compare(item.text) === compare(data.text))) {
      throw failure('Такая оценка уже отправлена на проверку.', 409)
    }
    if (recent.length >= 5) throw failure('Слишком много отзывов. Повторите попытку через 15 минут.', 429)
    const id = crypto.randomUUID?.() || Array.from(crypto.getRandomValues(new Uint8Array(16)),
      byte => byte.toString(16).padStart(2, '0')).join('')
    items.unshift({
      id, productId: data.productId, rating: data.rating, text: data.text,
      createdAt: new Date().toISOString(), status: 'pending',
    })
  })
}

export async function moderateRating(id, status) {
  if (!validId(id) || !(statuses.has(status) || status === 'deleted')) {
    throw failure('Проверьте выбранный отзыв и его статус.', 422)
  }
  if (!demoRatings) return request(true, {id, status})
  await editDemo(items => {
    const index = items.findIndex(item => item.id === id)
    if (index < 0) throw failure('Отзыв уже удалён или не найден.', 404)
    if (status === 'deleted') items.splice(index, 1)
    else items[index].status = status
  })
}

export function resetDemoRatings() {
  if (!demoRatings) return
  try { localStorage.removeItem(demoKey) } catch { throw storageError() }
  changed()
}
