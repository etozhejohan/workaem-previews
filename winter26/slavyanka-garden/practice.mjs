const areas = [
  ['architecture', 'Архитектурное портфолио', drawHouse],
  ['interior', 'Смотреть интерьер на Лесной', drawInterior],
  ['landscape', 'Проекты садов в канале', drawGarden],
]

function node(tag, className, value) {
  const element = document.createElement(tag)
  element.className = className
  if (value) element.textContent = value
  return element
}

function path(ctx, outline, weight = 1, fill = false) {
  const shape = new Path2D(outline)
  ctx.lineWidth = weight
  if (fill) ctx.fill(shape)
  ctx.stroke(shape)
}

function drawHouse(c) {
  c.strokeStyle = '#60674e'
  c.fillStyle = '#d5d9c3'
  path(c, 'M19 54 L54 36 L83 50 L49 68 Z M83 50 L128 28 L157 43 L112 65 Z', 1, true)
  c.fillStyle = '#e6e6d3'
  path(c, 'M49 68 L83 50 V67 L49 86 Z M83 50 L112 65 V83 L83 67 Z M112 65 L157 43 V60 L112 83 Z', 1, true)
  path(c, 'M19 54 L49 68 V86 L19 70 Z M25 66 L43 75 M27 63 L42 70 M123 60 V76 M131 56 V72 M140 52 V67 M148 48 V64')
  path(c, 'M18 77 L50 93 L83 76 L113 91 L167 64 M61 73 V64 L73 58 V68 M90 59 V68 L103 75 V66 Z')
  c.setLineDash([2, 3])
  path(c, 'M10 56 L64 29 M9 72 L53 94 M114 31 L156 52 M153 30 V81', .6)
  c.setLineDash([])
}

function drawInterior(c) {
  c.strokeStyle = '#836951'
  c.fillStyle = '#e4d7bf'
  path(c, 'M20 33 H157 V79 H20 Z M25 38 H67 V74 H25 Z', 1, true)
  c.fillStyle = '#efeadb'
  path(c, 'M29 40 H63 V71 H29 Z M87 42 H106 V56 H87 Z M110 42 H128 V56 H110 Z', .8, true)
  path(c, 'M46 40 V71 M29 57 H63 M21 79 L10 88 H168 L157 79 M147 38 V70 M140 70 H154 M143 38 L147 35 L151 38 Z')
  c.fillStyle = '#cebea6'
  path(c, 'M70 63 Q70 60 74 60 H126 Q130 60 130 63 V73 H70 Z M67 64 H72 V70 H128 V64 H133 V75 H67 Z', 1, true)
  path(c, 'M70 75 V78 M129 75 V78 M77 66 H99 M102 66 H124 M99 62 V69 M140 75 H155 M142 75 V78 M153 75 V78')
  c.setLineDash([2, 3])
  path(c, 'M14 30 H163 M17 26 V85 M161 26 V85 M8 83 H172', .6)
  c.setLineDash([])
}

function drawGarden(c) {
  c.strokeStyle = '#5c6e4b'
  c.fillStyle = '#dbe0c9'
  path(c, 'M24 33 L154 29 L160 76 L31 84 Z', 1, true)
  c.fillStyle = '#f1efdf'
  path(c, 'M72 34 C105 42 71 50 86 63 S117 66 124 78 L114 79 C106 72 92 76 80 66 C61 49 90 44 61 34 Z', .85, true)
  c.fillStyle = '#c9d2b8'
  for (const [x, y, r] of [[43,48,9],[51,63,10],[37,62,7],[114,45,11],[132,50,12],[141,65,8]]) {
    c.beginPath()
    c.ellipse(x,y,r,r*.75,-.4,0,Math.PI*2)
    c.fill()
    c.stroke()
    path(c,`M${x-4} ${y+2} l8 -4 M${x-2} ${y-3} l4 6`,.5)
  }
  path(c,'M57 71 L69 70 L70 77 L58 78 Z M59 73 L68 72 M60 75 L68 74 M137 35 L149 34 L150 40 L138 41 Z',.7)
  c.setLineDash([2, 3])
  path(c,'M17 29 L161 24 L167 81 L26 90 Z',.6)
  c.setLineDash([])
}

function diagram(draw) {
  const frame = node('span', 'practice-sheet')
  frame.setAttribute('aria-hidden', 'true')
  const canvas = node('canvas', 'practice-drawing')
  const scale = 3
  canvas.width = 180 * scale
  canvas.height = 110 * scale
  const context = canvas.getContext('2d')
  if (context) {
    context.scale(scale, scale)
    context.lineJoin = 'round'
    context.lineCap = 'round'
    draw(context)
  }
  frame.append(canvas)
  return frame
}

function externalURL(value) {
  try {
    const url = new URL(value)
    if (url.protocol === 'https:' && !url.username && !url.password) return url.href
  } catch {}
  return ''
}

export function mountPractice(root, data) {
  if (!root) return
  const profile = data?.profile || {}
  const inner = node('div', 'wrap practice-wrap')
  const intro = node('div', 'practice-intro')
  const title = node('h2', 'practice-heading', profile.aboutTitle)
  intro.append(title, node('p', 'practice-lead', profile.aboutText))
  const list = node('div', 'practice-list')
  for (const [key, linkLabel, draw] of areas) {
    const name = profile[key + 'Title']
    if (!name) continue
    const row = node('article', 'practice-row practice-' + key)
    const copy = node('div', 'practice-copy')
    copy.append(node('h3', 'practice-name', name), node('p', 'practice-description', profile[key + 'Text']))
    const href = externalURL(profile[key + 'Url'])
    if (href) {
      const link = node('a', 'practice-link', linkLabel)
      link.href = href
      link.target = '_blank'
      link.rel = 'noopener noreferrer'
      copy.append(link)
    }
    row.append(diagram(draw), copy)
    list.append(row)
  }
  root.classList.add('practice-section')
  root.hidden = !list.childElementCount && !profile.aboutTitle && !profile.aboutText
  inner.append(intro, list)
  root.replaceChildren(inner)
}
