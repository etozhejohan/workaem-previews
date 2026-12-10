// Visual study of the photographed cover. The silhouette is traced in photo
// coordinates; the depth and the hidden surfaces are reconstructed in studio units.
const contourStart = [105.8, 273.8]
const contourCurves = [
  [[105.8, 260], [121.5, 246.4]],
  [[167, 205], [247, 157], [307, 122.8]],
  [[363, 90.5], [399.5, 64], [438.4, 61.3]],
  [[460.5, 58.2], [480.5, 63.8], [503.4, 70.7]],
  [[553, 84.9]],
  [[578.5, 92.4], [592.1, 101.9], [591.4, 115.3]],
  [[591.3, 132.4], [581.3, 147.3], [564, 161.5]],
  [[505, 207.8], [433.6, 260.5], [361.4, 310.5]],
  [[335.5, 329.2], [316.8, 338], [288.3, 340.6]],
  [[245.4, 345.1], [198, 331.6]],
  [[157.3, 321.5], [124.3, 311.9], [113.2, 298.2]],
  [[105.8, 287.8], contourStart],
]

const skinColor = [0.22, 0.225, 0.235]
const wellColor = [0.164, 0.167, 0.172]
const mountColor = [0.185, 0.189, 0.195]

function coverContour() {
  const loop = []
  let start = contourStart
  for (const curve of contourCurves) {
    const points = [start, ...curve]
    let length = 0
    for (let i = 1; i < points.length; i++) {
      length += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1])
    }
    const steps = Math.ceil(length / 11)
    for (let i = 0; i < steps; i++) {
      const t = i / steps
      let level = points
      while (level.length > 1) {
        level = level.slice(1).map((b, j) => [
          level[j][0] + (b[0] - level[j][0]) * t,
          level[j][1] + (b[1] - level[j][1]) * t,
        ])
      }
      const dx = level[0][0] - 348, dy = level[0][1] - 203
      loop.push([(0.844 * dx - 0.536 * dy) / 250, (-0.536 * dx - 0.844 * dy) / 250])
    }
    start = curve[curve.length - 1]
  }
  loop.reverse() // Counterclockwise viewed from the smooth exterior (+Z).
  return loop.map(([x, y], i) => {
    const prev = loop[(i + loop.length - 1) % loop.length], next = loop[(i + 1) % loop.length]
    const dx = next[0] - prev[0], dy = next[1] - prev[1], length = Math.hypot(dx, dy)
    return { x, y, nx: dy / length, ny: -dx / length }
  })
}

// Gentle compound curvature, slightly displaced toward the long upper edge.
function faceHeight(x, y) {
  return 0.118 - 0.074 * x * x - 0.43 * (y - 0.032) ** 2 + 0.028 * x * y
}

function geometry() {
  const points = [], paints = [], indices = []
  function vertex(x, y, z, color) {
    points.push([x, y, z])
    paints.push(color)
    return points.length - 1
  }
  function face(a, b, c) { indices.push(a, b, c) }
  function join(a, b, reverse = false) {
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length
      if (reverse) {
        face(a[i], b[j], b[i]); face(a[i], a[j], b[j])
      } else {
        face(a[i], b[i], b[j]); face(a[i], b[j], a[j])
      }
    }
  }
  function finish() {
    const averaged = points.map(() => [0, 0, 0])
    for (let i = 0; i < indices.length; i += 3) {
      const a = points[indices[i]], b = points[indices[i + 1]], c = points[indices[i + 2]]
      const u = b.map((v, k) => v - a[k]), v = c.map((w, k) => w - a[k])
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
      // Unit-weighted accumulation keeps the narrow rim normals independent
      // of the size of the adjacent triangles on the broad face.
      const size = Math.hypot(...n)
      if (!size) continue
      for (let j = 0; j < 3; j++) {
        const sum = averaged[indices[i + j]]
        for (let k = 0; k < 3; k++) sum[k] += n[k] / size
      }
    }
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity]
    for (const p of points) for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k], p[k]); max[k] = Math.max(max[k], p[k])
    }
    const center = min.map((v, k) => (v + max[k]) / 2)
    const positions = new Float32Array(indices.length * 3)
    const normals = new Float32Array(positions.length), colors = new Float32Array(positions.length)
    for (let i = 0; i < indices.length; i++) {
      const id = indices[i], n = averaged[id], size = Math.hypot(...n) || 1
      for (let k = 0; k < 3; k++) {
        positions[i * 3 + k] = points[id][k] - center[k]
        normals[i * 3 + k] = n[k] / size
        colors[i * 3 + k] = paints[id][k]
      }
    }
    return { positions, normals, colors }
  }
  return { vertex, face, join, finish, points }
}

function shell(g) {
  const loop = coverContour()
  function ring(radius, inset, height, color) {
    return loop.map(({ x, y, nx, ny }) => {
      const px = (x - nx * inset) * radius, py = (y - ny * inset) * radius
      return g.vertex(px, py, faceHeight(px, py) + height, color)
    })
  }
  const cap = g.vertex(0, 0, faceHeight(0, 0), skinColor)
  let previous = ring(1 / 12, 0.028, 0, skinColor)
  for (let i = 0; i < previous.length; i++) g.face(cap, previous[i], previous[(i + 1) % previous.length])
  function next(radius, inset, height, color) {
    const row = ring(radius, inset, height, color)
    g.join(previous, row)
    previous = row
  }
  for (let i = 2; i <= 12; i++) next(i / 12, 0.028, 0, skinColor)
  for (let i = 1; i <= 6; i++) {
    const angle = i * Math.PI / 12
    next(1, 0.028 * (1 - Math.sin(angle)), -0.028 * (1 - Math.cos(angle)), skinColor)
  }
  // Follow the section from the outside wall around the lip and back up the
  // inside wall. The underside is a shallow cavity, not a second flat disc.
  for (const [inset, depth] of [
    [0.002, 0.062], [0.006, 0.082], [0.009, 0.087], [0.014, 0.090],
    [0.029, 0.090], [0.034, 0.087], [0.036, 0.081], [0.037, 0.054],
    [0.041, 0.044], [0.047, 0.039], [0.055, 0.037],
  ]) next(1, inset, -depth, wellColor)
  for (let i = 9; i >= 1; i--) next(i / 10, 0.055, -0.037, wellColor)
  const bottom = g.vertex(0, 0, faceHeight(0, 0) - 0.037, wellColor)
  for (let i = 0; i < previous.length; i++) g.face(previous[i], bottom, previous[(i + 1) % previous.length])
}

function screwBoss(g, x, y) {
  // Blind recesses. Their bottoms stop above the exterior skin.
  const segments = 28, base = faceHeight(x, y) - 0.037
  let last
  for (const [radius, depth] of [
    [0.045, -0.004], [0.040, 0.002], [0.037, 0.005], [0.033, 0.017],
    [0.030, 0.020], [0.022, 0.020], [0.019, 0.017], [0.018, 0.004],
  ]) {
    const ring = Array.from({ length: segments }, (_, i) => {
      const a = i * 2 * Math.PI / segments
      const px = x + Math.cos(a) * radius, py = y + Math.sin(a) * radius
      return g.vertex(px, py, faceHeight(px, py) - 0.037 - depth, mountColor)
    })
    if (last) g.join(last, ring)
    last = ring
  }
  const floor = g.vertex(x, y, base - 0.004, wellColor)
  for (let i = 0; i < segments; i++) g.face(last[i], floor, last[(i + 1) % segments])
}

// Extrude a molded web along a polyline. Each station sets its own height so
// the two transverse fins taper down into short braces at the perimeter.
function web(g, stations, halfWidth, color = mountColor) {
  let previous
  for (let i = 0; i < stations.length; i++) {
    const [x, y, height] = stations[i]
    const a = stations[Math.max(0, i - 1)], b = stations[Math.min(stations.length - 1, i + 1)]
    const dx = b[0] - a[0], dy = b[1] - a[1], length = Math.hypot(dx, dy)
    const nx = -dy / length, ny = dx / length, base = faceHeight(x, y) - 0.037
    const bevel = Math.min(halfWidth * 0.38, 0.004)
    const section = [
      [-halfWidth - 0.005, -0.003], [-halfWidth, 0.010], [-halfWidth, height - bevel],
      [-halfWidth + bevel, height], [halfWidth - bevel, height], [halfWidth, height - bevel],
      [halfWidth, 0.010], [halfWidth + 0.005, -0.003],
    ]
    const row = section.map(([width, depth]) => g.vertex(x + nx * width, y + ny * width, base - depth, color))
    if (previous) g.join(previous, row, true)
    if (i === 0 || i === stations.length - 1) {
      // Separate normals on the cut ends of the ribs.
      const end = row.map(id => g.vertex(...g.points[id], color))
      for (const [j, k, l] of [[0, 1, 6], [0, 6, 7], [1, 2, 5], [1, 5, 6], [2, 3, 4], [2, 4, 5]]) {
        if (i === 0) g.face(end[j], end[l], end[k]); else g.face(end[j], end[k], end[l])
      }
    }
    previous = row
  }
}

function mounting(g) {
  for (const [x, y] of [[-0.835, 0.100], [-0.535, -0.161], [0.880, -0.112], [0.607, 0.178]]) {
    screwBoss(g, x, y)
  }
  for (const x of [-0.20, 0.475]) {
    web(g, [
      [x - 0.025, -0.245, 0.038], [x - 0.025, -0.224, 0.110],
      [x - 0.022, -0.193, 0.142], [x - 0.017, -0.156, 0.150],
      [x + 0.008, 0.052, 0.150], [x + 0.012, 0.084, 0.144],
      [x + 0.013, 0.111, 0.115], [x + 0.012, 0.126, 0.065],
      [x + 0.012, 0.205, 0.041], [x + 0.012, 0.238, 0.019],
    ], 0.011)
  }
  web(g, [[-0.19, 0.084, 0.139], [-0.13, 0.089, 0.139], [0.105, 0.100, 0.141]], 0.009)
  web(g, [[0.238, 0.087, 0.141], [0.310, 0.086, 0.140], [0.487, 0.084, 0.140]], 0.009)

  // The open saddle between the fins follows the U-shaped receiving pocket
  // visible in the reverse photograph. The gap remains open at negative Y.
  const saddle = [[0.124, -0.085, 0.117], [0.124, -0.066, 0.149], [0.124, 0.042, 0.149]]
  for (let i = 0; i <= 24; i++) {
    const a = Math.PI - (Math.PI * i) / 24
    saddle.push([0.179 + 0.055 * Math.cos(a), 0.084 + 0.070 * Math.sin(a), 0.146])
  }
  saddle.push([0.234, 0.036, 0.147], [0.235, -0.061, 0.149], [0.232, -0.083, 0.118])
  web(g, saddle, 0.011)
  web(g, [[0.112, -0.078, 0.126], [0.125, -0.081, 0.139], [0.144, -0.080, 0.136]], 0.009)
  web(g, [[0.161, -0.085, 0.126], [0.183, -0.085, 0.141], [0.226, -0.082, 0.140]], 0.009)
}

export function buildVenzaMesh() {
  const g = geometry()
  shell(g)
  mounting(g)
  return g.finish()
}
