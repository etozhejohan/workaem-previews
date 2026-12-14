export const DENSE_STL_MAX_BYTES = 64 * 1024 * 1024
const GRID = 40
const PREVIEW_LIMIT = 48_000
const FLOAT32_MAX = 3.4028234663852886e38

// Equal STL vertices must hash alike, including coordinates written as -0.
function bits(view, offset) {
  const word = view.getUint32(offset, true)
  return word === 0x80000000 ? 0 : word
}

function vertexHash(view, at) {
  let h = Math.imul(bits(view, at), 0x85ebca6b)
  h = Math.imul(h ^ bits(view, at + 4), 0xc2b2ae35)
  h = Math.imul(h ^ bits(view, at + 8), 0x27d4eb2d)
  return (h ^ h >>> 16) >>> 0
}

function sameVertex(view, a, b) {
  return view.getFloat32(a, true) === view.getFloat32(b, true) &&
    view.getFloat32(a + 4, true) === view.getFloat32(b + 4, true) &&
    view.getFloat32(a + 8, true) === view.getFloat32(b + 8, true)
}

function root(parents, face) {
  while (parents[face] > 0) {
    const next = parents[face] - 1
    if (parents[next] > 0) parents[face] = parents[next]
    face = next
  }
  return face
}

// Each hash slot stores just one original (triangle, corner) encoded in an
// Int32. A negative slot is already paired. Hashes only choose candidate
// slots: both endpoints are compared against the original float coordinates.
function topology(view, faceCount, parents) {
  const capacity = 2 ** Math.ceil(Math.log2(Math.max(8, faceCount * 2.2)))
  const slots = new Int32Array(capacity)
  const mask = capacity - 1
  let used = 0, pending = 0, components = 0, reason = ''

  function edge(face, corner, a, b, ha, hb) {
    let h = Math.imul(Math.min(ha, hb), 0x9e3779b1) ^ Math.imul(Math.max(ha, hb), 0x85ebca6b)
    h = Math.imul(h ^ h >>> 16, 0x27d4eb2d)
    let slot = (h ^ h >>> 15) & mask
    for (let probe = 0; probe < 96; probe++, slot = (slot + 1) & mask) {
      const saved = slots[slot]
      if (!saved) {
        if (++used > capacity * .8) break
        slots[slot] = 3 * face + corner + 1
        pending++
        return
      }
      const old = Math.abs(saved) - 1
      const previousFace = Math.floor(old / 3), previousCorner = old % 3
      const start = 96 + previousFace * 50
      const x = start + previousCorner * 12, y = start + (previousCorner + 1) % 3 * 12
      const reverse = sameVertex(view, a, y) && sameVertex(view, b, x)
      if (!reverse && !(sameVertex(view, a, x) && sameVertex(view, b, y))) continue
      if (saved < 0 || !reverse) {
        reason = saved < 0
          ? 'У некоторых рёбер больше двух граней. Мастеру нужно проверить оболочку.'
          : 'Соседние грани имеют несогласованное направление. Мастеру нужно проверить оболочку.'
        return
      }
      slots[slot] = -saved
      pending--
      let r = root(parents, face), s = root(parents, previousFace)
      if (r !== s) {
        if (parents[r] > parents[s]) [r,s] = [s,r]
        parents[r] += parents[s]
        parents[s] = r + 1
        components--
      }
      return
    }
    // Keep an irregular export from triggering an expensive resize or scan.
    reason = 'Для этой сетки нужна дополнительная проверка связности. Мастер уточнит объём и стоимость.'
  }

  return {
    add(face, a) {
      if (reason) return
      components++
      const b = a + 12, c = b + 12
      const ha = vertexHash(view, a), hb = vertexHash(view, b), hc = vertexHash(view, c)
      edge(face, 0, a, b, ha, hb)
      if (!reason) edge(face, 1, b, c, hb, hc)
      if (!reason) edge(face, 2, c, a, hc, ha)
    },
    finish() {
      if (reason) return reason
      if (pending) return 'В сетке есть открытые края. Мастеру нужно проверить модель перед расчётом.'
      if (components !== 1) return 'Файл содержит несколько оболочек. Мастеру нужно проверить сборку перед расчётом.'
      return ''
    },
  }
}

function rawPreview(view, parents, minimum, validCount) {
  const count = Math.min(validCount, PREVIEW_LIMIT)
  const points = new Float32Array(count * 9)
  let used = 0, seen = 0
  for (let i = 0; i < parents.length && used < count; i++) {
    if (!parents[i]) continue
    if (seen++ !== Math.floor(used * validCount / count)) continue
    const at = 96 + i * 50
    for (let k = 0; k < 9; k++) points[used * 9 + k] = view.getFloat32(at + k * 4, true) - minimum[k % 3]
    used++
  }
  return points
}

function simplifiedPreview(view, parents, minimum, dimensions, validCount) {
  if (validCount <= PREVIEW_LIMIT) return rawPreview(view, parents, minimum, validCount)
  const cells = GRID ** 3
  const sums = new Float64Array(cells * 3)
  const counts = new Uint32Array(cells)
  const faces = new Uint32Array(PREVIEW_LIMIT * 3)
  const factor = dimensions.map(n => n ? GRID / n : 0)
  let kept = 0, seed = 0xc3b47a2f
  function cell(at) {
    const x = view.getFloat32(at, true) - minimum[0]
    const y = view.getFloat32(at + 4, true) - minimum[1]
    const z = view.getFloat32(at + 8, true) - minimum[2]
    const ix = Math.min(GRID - 1, Math.floor(x * factor[0]))
    const iy = Math.min(GRID - 1, Math.floor(y * factor[1]))
    const iz = Math.min(GRID - 1, Math.floor(z * factor[2]))
    const id = (ix * GRID + iy) * GRID + iz
    sums[id * 3] += x; sums[id * 3 + 1] += y; sums[id * 3 + 2] += z
    counts[id]++
    return id
  }
  for (let i = 0; i < parents.length; i++) {
    if (!parents[i]) continue
    const at = 96 + i * 50
    const a = cell(at), b = cell(at + 12), c = cell(at + 24)
    if (a === b || b === c || a === c) continue
    let index = kept++
    if (index >= PREVIEW_LIMIT) {
      // Uniform deterministic reservoir for densely interleaved surfaces.
      seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5
      index = Math.floor((seed >>> 0) / 4294967296 * kept)
      if (index >= PREVIEW_LIMIT) continue
    }
    faces[index * 3] = a; faces[index * 3 + 1] = b; faces[index * 3 + 2] = c
  }
  if (!kept) return rawPreview(view, parents, minimum, validCount)
  const points = new Float32Array(Math.min(kept, PREVIEW_LIMIT) * 9)
  for (let i = 0; i < points.length / 3; i++) {
    const id = faces[i]
    for (let axis = 0; axis < 3; axis++) points[i * 3 + axis] = sums[id * 3 + axis] / counts[id]
  }
  return points
}

export function analyzeDenseBinaryStl(buffer, validatedMeshBytes) {
  if (!(buffer instanceof ArrayBuffer) || buffer.byteLength < 84 || buffer.byteLength > DENSE_STL_MAX_BYTES) {
    throw new Error('Для двоичного STL допустим размер до 64 МиБ.')
  }
  // The format dispatcher may already have verified a trailing exporter note.
  // Restrict the view to the geometry without copying the entire upload.
  const end = validatedMeshBytes ?? buffer.byteLength
  if (!Number.isSafeInteger(end) || end < 84 || end > buffer.byteLength) {
    throw new Error('Граница данных двоичного STL выходит за пределы файла.')
  }
  const view = new DataView(buffer, 0, end)
  const n = view.getUint32(80, true)
  if (!n || view.byteLength !== 84 + 50 * n) throw new Error('Количество граней не соответствует длине двоичного STL.')
  const parents = new Int32Array(n)
  const check = topology(view, n, parents)
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity]
  let ox = 0, oy = 0, oz = 0, valid = 0, area = 0, volume6 = 0, compensation = 0, absVolume6 = 0
  for (let face = 0, p = 96; face < n; face++, p += 50) {
    const ax = view.getFloat32(p, true), ay = view.getFloat32(p+4, true), az = view.getFloat32(p+8, true)
    const bx = view.getFloat32(p+12, true), by = view.getFloat32(p+16, true), bz = view.getFloat32(p+20, true)
    const cx = view.getFloat32(p+24, true), cy = view.getFloat32(p+28, true), cz = view.getFloat32(p+32, true)
    const nx = (by-ay)*(cz-az) - (bz-az)*(cy-ay)
    const ny = (bz-az)*(cx-ax) - (bx-ax)*(cz-az)
    const nz = (bx-ax)*(cy-ay) - (by-ay)*(cx-ax)
    const twiceArea = Math.hypot(nx, ny, nz)
    if (!Number.isFinite(twiceArea)) throw new Error('В STL обнаружены некорректные координаты.')
    if (!twiceArea) continue
    if (!valid) { ox=ax; oy=ay; oz=az }
    valid++
    min[0]=Math.min(min[0],ax,bx,cx); min[1]=Math.min(min[1],ay,by,cy); min[2]=Math.min(min[2],az,bz,cz)
    max[0]=Math.max(max[0],ax,bx,cx); max[1]=Math.max(max[1],ay,by,cy); max[2]=Math.max(max[2],az,bz,cz)
    area += twiceArea * .5
    const term = (ax-ox)*nx + (ay-oy)*ny + (az-oz)*nz
    const delta = term - compensation, sum = volume6 + delta
    compensation = (sum - volume6) - delta
    volume6 = sum
    absVolume6 += Math.abs(term)
    parents[face] = -1
    check.add(face, p)
  }
  if (!valid) throw new Error('В STL нет граней с ненулевой площадью.')
  const dimensions = max.map((value, k) => value - min[k])
  if (dimensions.some(d => d > FLOAT32_MAX)) throw new Error('Габариты модели превышают допустимый диапазон координат.')
  let reviewReason = check.finish()
  if (!reviewReason && Math.abs(volume6) <= absVolume6 * Number.EPSILON * 32) {
    reviewReason = 'Объём модели не определяется надёжно. Нужна проверка мастера.'
  }
  const areaCm2 = area / 100
  const volumeCm3 = reviewReason ? null : Math.abs(volume6) / 6000
  return {
    dimensions, triangles: valid, areaCm2, volumeCm3, reviewReason,
    parts: reviewReason ? [] : [{areaCm2, volumeCm3}],
    preview: simplifiedPreview(view, parents, min, dimensions, valid),
  }
}
