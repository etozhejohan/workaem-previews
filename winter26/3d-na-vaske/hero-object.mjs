// The same mesh and camera are used for the interactive model and its poster.
const POSTER = new URL('./assets/hero-spiral.webp', import.meta.url).href
const TAU = Math.PI * 2
const profile = [
  [0, .50], [.035, .56], [.16, .73], [.33, .85], [.49, .87],
  [.62, .83], [.73, .75], [.84, .64], [.92, .60], [1, .66],
]

function tangent(i) {
  const [x, y] = profile[i]
  if (i === 0) return (profile[1][1] - y) / (profile[1][0] - x)
  if (i === profile.length - 1) return (y - profile[i - 1][1]) / (x - profile[i - 1][0])
  const before = (y - profile[i - 1][1]) / (x - profile[i - 1][0])
  const after = (profile[i + 1][1] - y) / (profile[i + 1][0] - x)
  return before * after <= 0 ? 0 : 2 / (1 / before + 1 / after)
}
const slopes = profile.map((_, i) => tangent(i))

function radius(t) {
  let i = 0
  while (i < profile.length - 2 && t > profile[i + 1][0]) i++
  const [x, y] = profile[i]
  const [x1, y1] = profile[i + 1]
  const dx = x1 - x
  const v = (t - x) / dx
  const u = 1 - v
  return (1 + 2 * v) * u * u * y + v * u * u * dx * slopes[i]
    + v * v * (3 - 2 * v) * y1 - v * v * u * dx * slopes[i + 1]
}

function sample(t, a, part) {
  const h = part === 'rim' ? 1 : t
  const phase = a * 16 - 16 * (1.24 * h - .18 * Math.sin(TAU * h))
  const ridge = .5 + .5 * Math.cos(phase)
  const wave = ridge ** 2.8
  const base = radius(h)
  const depth = .060 + .14 * Math.sin(Math.PI * (.10 + .75 * h)) ** .65
  const wall = .044
  let r = base * (1 - depth * (1 - wave))
  let y = (h - .5) * 2.2 + .038 * Math.cos(phase) * h ** 12
  let inner = 0
  if (part === 'inner') {
    r -= wall
    inner = 1
  } else if (part === 'rim') {
    r -= wall * (.5 - .5 * Math.cos(t * Math.PI))
    y += wall * .5 * Math.sin(t * Math.PI)
    inner = .24 * t
  }
  return [r * Math.cos(a), y, r * Math.sin(a), h, wave, inner]
}

function makeSurface(part, rings) {
  const sides = 384
  const vertices = new Float32Array((rings + 1) * (sides + 1) * 9)
  const indices = new Uint16Array(rings * sides * 6)
  let at = 0
  let ix = 0
  for (let j = 0; j <= rings; j++) {
    const t = part === 'inner' ? .06 + .94 * j / rings : j / rings
    for (let i = 0; i <= sides; i++) {
      const a = i / sides * TAU
      const p = sample(t, a, part)
      const q = sample(t, a + .0002, part)
      const lo = sample(Math.max(0, t - .0001), a, part)
      const hi = sample(Math.min(1, t + .0001), a, part)
      const x = hi[0] - lo[0], y = hi[1] - lo[1], z = hi[2] - lo[2]
      const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2]
      const nx = y * dz - z * dy, ny = z * dx - x * dz, nz = x * dy - y * dx
      const length = Math.hypot(nx, ny, nz) * (part === 'inner' ? -1 : 1)
      vertices.set([p[0], p[1], p[2], nx / length, ny / length, nz / length, p[3], p[4], p[5]], at)
      at += 9
      if (j === rings || i === sides) continue
      const k = j * (sides + 1) + i
      indices.set([k, k + sides + 1, k + 1, k + 1, k + sides + 1, k + sides + 2], ix)
      ix += 6
    }
  }
  return { vertices, indices }
}

const vertex = `#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec3 surface;
uniform vec2 size;
uniform float yaw;
uniform float pitch;
out vec3 N;
out vec3 S;
out vec3 P;
vec3 orient(vec3 p) {
  float c=cos(yaw), s=sin(yaw);
  vec3 v=vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z);
  c=cos(pitch); s=sin(pitch);
  v=vec3(v.x,c*v.y-s*v.z,s*v.y+c*v.z);
  float roll=-0.16;
  return vec3(cos(roll)*v.x-sin(roll)*v.y,sin(roll)*v.x+cos(roll)*v.y,v.z);
}
void main() {
  vec3 v=orient(position);
  N=orient(normal); S=surface; P=position;
  float scale=min(size.x/2.22,size.y/2.82);
  vec2 xy=(v.xy*5.7/(5.7-v.z)+vec2(0.,0.055))*2.*scale/size;
  gl_Position=vec4(xy,-v.z*.24,1.);
}`

const fragment = `#version 300 es
precision highp float;
in vec3 N; in vec3 S; in vec3 P;
out vec4 color;
void main() {
  vec3 n=normalize(N);
  vec3 key=normalize(vec3(-.72,.70,.65));
  float diffuse=max(dot(n,key),0.);
  float side=max(dot(n,normalize(vec3(.85,.28,-.45))),0.);
  float soft=clamp(.5+.5*dot(n,normalize(vec3(.20,.75,.70))),0.,1.);
  float ribs=.82+.18*S.y;
  float occlusion=mix(ribs*(.90+.10*S.x), .22+.66*pow(S.x,7.), S.z);
  vec3 base=vec3(.95,.113,.011);
  vec3 illumination=vec3(.23,.218,.204)+vec3(1.02,.96,.85)*diffuse+
    vec3(.34,.30,.26)*side+vec3(.14,.14,.15)*soft;
  vec3 halfVector=normalize(key+vec3(0.,.0,1.));
  float sheen=.21*pow(max(dot(n,halfVector),0.),26.)+.036*pow(max(dot(n,halfVector),0.),5.);
  float grain=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5;
  float layer=P.y*82.;
  float visibility=1.-smoothstep(.20,.78,fwidth(layer));
  float thread=cos(6.283185*layer)*.5+.5;
  float line=1.-.093*visibility*pow(thread,3.);
  vec3 lit=(base*illumination*occlusion + vec3(1.,.72,.49)*sheen*occlusion)*line;
  color=vec4(pow(max(lit,vec3(0.)),vec3(.4545))+grain*.008,1.);
}`

function createRenderer(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' })
  if (!gl) return null
  const program = gl.createProgram()
  for (const [kind, code] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(kind)
    gl.shaderSource(shader, code)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program)
    return null
  }
  gl.useProgram(program)
  gl.enable(gl.DEPTH_TEST)
  gl.clearColor(0, 0, 0, 0)
  const yaw = gl.getUniformLocation(program, 'yaw'), pitch = gl.getUniformLocation(program, 'pitch')
  const size = gl.getUniformLocation(program, 'size')
  const parts = [['outer', 112], ['inner', 76], ['rim', 8]].map(([kind, rings]) => {
    const { vertices, indices } = makeSurface(kind, rings)
    const vao = gl.createVertexArray()
    gl.bindVertexArray(vao)
    const vbo = gl.createBuffer(), ebo = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo)
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW)
    for (let i = 0; i < 3; i++) {
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, i * 12)
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ebo)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW)
    return { vao, vbo, ebo, count: indices.length }
  })
  return {
    draw(angle, elevation) {
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      gl.uniform2f(size, canvas.width, canvas.height)
      gl.uniform1f(yaw, angle)
      gl.uniform1f(pitch, elevation)
      for (const { vao, count } of parts) {
        gl.bindVertexArray(vao)
        gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0)
      }
    },
    dispose() {
      for (const { vao, vbo, ebo } of parts) {
        gl.deleteVertexArray(vao); gl.deleteBuffer(vbo); gl.deleteBuffer(ebo)
      }
      gl.deleteProgram(program)
    },
  }
}

export function mountHeroObject(host) {
  if (!host) return
  const layer = document.createElement('div')
  layer.style.cssText = 'position:relative;width:100%;height:100%;isolation:isolate;'
  const shade = document.createElement('div')
  shade.setAttribute('aria-hidden', 'true')
  shade.style.cssText = 'position:absolute;left:15%;right:15%;bottom:3%;height:11%;border-radius:50%;background:radial-gradient(ellipse,rgba(60,40,28,.26) 0%,rgba(70,50,35,.12) 34%,transparent 71%);pointer-events:none;transform:rotate(-4deg);'
  const poster = new Image()
  poster.alt = 'Демонстрационная модель оранжевой вазы со спиральными рёбрами'
  poster.fetchPriority = 'high'
  poster.src = POSTER
  poster.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:contain;pointer-events:none;'
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;opacity:0;pointer-events:none;'
  layer.append(shade, poster, canvas)
  host.replaceChildren(layer)
  const events = new AbortController()
  const on = (el, event, fn) => el.addEventListener(event, fn, { signal: events.signal })
  let angle = .36, elevation = .40, drag = null, frame = 0
  let renderer = null, failed = false
  function draw() {
    frame = 0
    if (!renderer) return
    const box = layer.getBoundingClientRect()
    const ratio = Math.min(window.devicePixelRatio || 1, 2, 1350 / Math.max(box.width, box.height, 1))
    const w = Math.round(box.width * ratio), h = Math.round(box.height * ratio)
    if (w < 1 || h < 1) return
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
    renderer.draw(angle, elevation)
    canvas.style.opacity = '1'
    poster.style.opacity = '0'
  }
  function invalidate() { if (!frame) frame = requestAnimationFrame(draw) }
  function activate() {
    if (renderer || failed) return
    try { renderer = createRenderer(canvas) } catch { failed = true }
    if (!renderer) { unavailable(); return }
    draw()
  }
  function unavailable() {
    renderer = null; failed = true
    host.dataset.modelState = 'static'
    host.dispatchEvent(new CustomEvent('modelstatic', { bubbles: true }))
    poster.style.opacity = '1'; canvas.style.opacity = '0'
    layer.style.cursor = ''; layer.tabIndex = -1
    layer.removeAttribute('role'); layer.removeAttribute('aria-label')
    poster.removeAttribute('aria-hidden')
  }
  layer.style.cursor = 'grab'
  layer.style.touchAction = 'pan-y pinch-zoom'
  layer.tabIndex = 0
  layer.setAttribute('role', 'group')
  layer.setAttribute('aria-label', 'Оранжевая спиральная ваза. Поворот перетаскиванием или клавишами со стрелками. Home возвращает исходный вид.')
  poster.setAttribute('aria-hidden', 'true')
  // Keep the first render photographic and cheap. Build the actual mesh on interaction.
  on(layer, 'pointerdown', e => {
    if (!e.isPrimary || e.button !== 0 || failed) return
    activate()
    if (!renderer) return
    drag = { x: e.clientX, y: e.clientY, a: angle, h: elevation, id: e.pointerId }
    layer.setPointerCapture(e.pointerId)
    layer.style.cursor = 'grabbing'
  })
  on(layer, 'pointermove', e => {
    if (!drag || drag.id !== e.pointerId) return
    angle = drag.a + (e.clientX - drag.x) * .012
    elevation = Math.min(.60, Math.max(.12, drag.h + (e.clientY - drag.y) * .002))
    invalidate()
  })
  on(layer, 'lostpointercapture', () => { drag = null; layer.style.cursor = failed ? '' : 'grab' })
  on(layer, 'keydown', e => {
    if (failed || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home'].includes(e.key)) return
    e.preventDefault(); activate()
    if (e.key === 'Home') { angle = .36; elevation = .40 }
    if (e.key === 'ArrowLeft') angle -= .14
    if (e.key === 'ArrowRight') angle += .14
    if (e.key === 'ArrowUp') elevation = Math.min(.60, elevation + .06)
    if (e.key === 'ArrowDown') elevation = Math.max(.12, elevation - .06)
    invalidate()
  })
  on(canvas, 'webglcontextlost', unavailable)
  const observer = new ResizeObserver(() => { if (renderer) invalidate() })
  observer.observe(layer)
  return () => {
    events.abort(); observer.disconnect(); cancelAnimationFrame(frame); renderer?.dispose(); layer.remove()
  }
}
