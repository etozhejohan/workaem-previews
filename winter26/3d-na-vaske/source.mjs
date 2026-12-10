const bundle = new URL('./content.json', import.meta.url)
const page = new URL(window.location.href)
const setting = name => document.querySelector('meta[name="' + name + '"]')?.content.trim() || ''

function configuredOrigin() {
  const value = setting('content-origin')
  if (!value) return null
  const url = new URL(value)
  if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('В настройке источника нужен HTTPS-адрес сервера мастерской.')
  }
  return url.origin
}

let configError = false
let configured = null
try { configured = configuredOrigin() } catch { configError = true }
export const sourceOrigin = configured || page.origin

// The Node/Worker server mounts its API at the origin root. A subdirectory
// deployment normally contains just the static bundle, e.g. GitHub Pages.
const bundledOnly = !configured && (
  setting('content-mode') === 'static' ||
  /(^|\.)github\.io$/i.test(page.hostname) ||
  new URL('.', bundle).pathname !== '/'
)

async function getJSON(url) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 6500)
  try {
    const response = await fetch(url, {
      credentials: 'omit',
      signal: controller.signal,
      referrerPolicy: 'no-referrer',
      headers: {Accept: 'application/json'},
      cache: 'no-cache',
    })
    if (!response.ok) throw new Error('Не удалось получить материалы мастерской.')
    return await response.json()
  } finally { clearTimeout(timeout) }
}

function prepare(content, origin) {
  if (!content?.hero || !content.contact || typeof content.brand !== 'string' ||
      !Array.isArray(content.works) || !Array.isArray(content.media)) {
    throw new Error('Не удалось прочитать материалы мастерской.')
  }
  const mediaURL = src => {
    if (typeof src !== 'string' || !src) return ''
    if (/^\/uploads\/[\w.-]+$/.test(src)) return new URL(src, origin).href
    // Both /assets and ./assets may be saved by the owner. The root of Pages
    // belongs to the account, so bundled assets resolve beside this module.
    const asset = /^(?:\.\/|\/)?assets\/([\w.-]+)$/.exec(src)
    if (asset) return new URL('./assets/' + asset[1], bundle).href
    return ''
  }
  return {
    ...content,
    hero: {...content.hero, image: mediaURL(content.hero.image)},
    works: content.works.map(item => ({...item, image: mediaURL(item.image)})),
    media: content.media.map(item => ({...item, src: mediaURL(item.src)})),
  }
}

export async function loadPublicContent() {
  if (bundledOnly && !configError) return prepare(await getJSON(bundle), page.origin)
  try {
    if (configError) throw new Error('Неверный адрес источника.')
    const saved = await getJSON(new URL('/api/content', sourceOrigin))
    return prepare(saved.content, sourceOrigin)
  } catch {
    const content = prepare(await getJSON(bundle), page.origin)
    window.dispatchEvent(new CustomEvent('vaske:content-fallback', {
      detail: {message: 'Обновления временно недоступны. Показана сохранённая версия сайта.'},
    }))
    return content
  }
}
