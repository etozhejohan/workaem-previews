const storageKey = 'akrokindery:season:v1'
const controls = new WeakMap()
const snowIcon = '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.5v19M3.8 7.25l16.4 9.5M3.8 16.75l16.4-9.5M9.6 4.8 12 7.1l2.4-2.3M9.6 19.2l2.4-2.3 2.4 2.3M4.6 10.4l3.2-.9-.8-3.1m10 11.2-.8-3.1 3.2-.9M4.6 13.6l3.2.9-.8 3.1m10-11.2-.8 3.1 3.2.9"/></svg>'

function storedWinter() {
  try {
    return window.localStorage.getItem(storageKey) === 'winter'
  } catch {
    return false
  }
}

function addGarland() {
  const hero = document.querySelector('.hero')
  if (!hero) return null
  const garland = document.createElement('span')
  garland.setAttribute('aria-hidden', 'true')
  garland.className = 'ak-winter-garland'
  hero.append(garland)
  return garland
}

function addSnow() {
  const canvas = document.createElement('canvas')
  canvas.className = 'ak-winter-snow'
  canvas.setAttribute('aria-hidden', 'true')
  document.body.append(canvas)
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    canvas.remove()
    return () => {}
  }

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  let particles = []
  let frame = 0
  let lastFrame = 0
  let width = 0
  let height = 0
  let elapsed = 0

  function draw(delta) {
    elapsed += delta
    ctx.clearRect(0, 0, width, height)
    for (const p of particles) {
      p.y = (p.y + delta * p.speed) % (height + 12)
      const x = p.x + 14 * Math.sin(elapsed * 0.4 + p.phase)
      const y = p.y - 6
      ctx.fillStyle = 'rgba(255,255,255,' + p.alpha + ')'
      ctx.beginPath()
      ctx.arc(x, y, p.radius, 0, 2 * Math.PI)
      ctx.fill()
    }
  }

  function size() {
    width = Math.max(1, canvas.clientWidth)
    height = Math.max(1, canvas.clientHeight)
    const density = Math.min(window.devicePixelRatio || 1, 1.5)
    canvas.width = Math.round(width * density)
    canvas.height = Math.round(height * density)
    ctx.setTransform(density, 0, 0, density, 0, 0)
    const count = Math.max(12, Math.min(42, Math.round(width * height / 27500)))
    particles = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      speed: 13 + Math.random() * 22,
      radius: 0.8 + Math.random() * 1.7,
      alpha: 0.35 + Math.random() * 0.4,
      phase: Math.random() * 2 * Math.PI
    }))
    draw(0)
  }

  function animate(now) {
    if (!lastFrame) lastFrame = now
    const delta = now - lastFrame
    if (delta >= 1000 / 28) {
      draw(Math.min(delta / 1000, 0.12))
      lastFrame = now
    }
    frame = window.requestAnimationFrame(animate)
  }

  function syncMotion() {
    window.cancelAnimationFrame(frame)
    lastFrame = 0
    if (reduced.matches || document.hidden || document.documentElement.dataset.motion === 'paused') return
    frame = window.requestAnimationFrame(animate)
  }

  size()
  syncMotion()
  window.addEventListener('resize', size, { passive: true })
  document.addEventListener('visibilitychange', syncMotion)
  document.addEventListener('akro:motion', syncMotion)
  reduced.addEventListener('change', syncMotion)
  return () => {
    window.cancelAnimationFrame(frame)
    window.removeEventListener('resize', size)
    document.removeEventListener('visibilitychange', syncMotion)
    document.removeEventListener('akro:motion', syncMotion)
    reduced.removeEventListener('change', syncMotion)
    canvas.remove()
  }
}

export function initSeason(button) {
  if (!button) return
  if (controls.has(button)) return controls.get(button)
  const root = document.documentElement
  let active = false
  let garland = null
  let stopSnow = null
  button.type = 'button'
  button.classList.add('ak-season-control')
  button.innerHTML = snowIcon

  function render(next) {
    active = next
    const label = next ? 'Выключить новогодний стиль' : 'Включить новогодний стиль'
    button.setAttribute('aria-label', label)
    button.setAttribute('aria-pressed', String(next))
    button.dataset.seasonHint = label
    if (next) {
      root.dataset.season = 'winter'
      if (!garland) garland = addGarland()
      if (!stopSnow) stopSnow = addSnow()
    } else {
      if (root.dataset.season === 'winter') delete root.dataset.season
      garland?.remove()
      garland = null
      stopSnow?.()
      stopSnow = null
    }
  }

  function toggle() {
    render(!active)
    try {
      window.localStorage.setItem(storageKey, active ? 'winter' : 'standard')
    } catch {
      // The control still works when browser storage is unavailable.
    }
  }

  function handleStorage(event) {
    if (event.key === storageKey || event.key === null) render(storedWinter())
  }

  button.addEventListener('click', toggle)
  window.addEventListener('storage', handleStorage)
  render(storedWinter())
  const dispose = () => {
    button.removeEventListener('click', toggle)
    window.removeEventListener('storage', handleStorage)
    render(false)
    controls.delete(button)
  }
  controls.set(button, dispose)
  return dispose
}
