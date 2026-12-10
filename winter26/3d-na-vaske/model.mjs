const MAX_FILE_BYTES = 16 * 1024 * 1024;
const MAX_TRIANGLES = 350_000;
const MAX_VERTICES = MAX_TRIANGLES * 3;
const PREVIEW_TRIANGLES = 100_000;
const decimal = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;

function fail(message) {
  throw new Error(message);
}

function coordinate(text) {
  if (!decimal.test(text) || !Number.isFinite(Number(text))) {
    fail('В модели есть некорректная координата.');
  }
  return Number(text);
}

function cross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function dot(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function subtract(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function previewPoints(faces, points, origin) {
  const count = faces.length / 3;
  const displayed = Math.min(count, PREVIEW_TRIANGLES);
  const positions = new Float32Array(displayed * 9);
  for (let i = 0; i < displayed; i++) {
    const face = Math.floor(i * count / displayed);
    for (let v = 0; v < 3; v++) {
      const p = points[faces[face * 3 + v]];
      for (let k = 0; k < 3; k++) positions[i * 9 + v * 3 + k] = p[k] - origin[k];
    }
  }
  return positions;
}

// Collapse nearby vertices together, so adjacent facets still share their
// edges in a simplified preview. Pricing always uses the original facets.
function makePreview(faces, points, minimum, dimensions) {
  if (faces.length <= PREVIEW_TRIANGLES * 3) return previewPoints(faces, points, minimum);
  for (const cells of [72, 44, 28, 16, 8]) {
    const clusterByCell = new Map();
    const clusterByVertex = new Uint32Array(points.length);
    const centers = [];
    for (const id of faces) {
      if (clusterByVertex[id]) continue;
      const point = points[id];
      let key = 0;
      for (let k = 0; k < 3; k++) {
        const unit = (point[k] - minimum[k]) / dimensions[k];
        key = key * cells + Math.min(cells - 1, Math.max(0, Math.floor(unit * cells)));
      }
      let index = clusterByCell.get(key);
      if (index === undefined) {
        index = centers.length;
        clusterByCell.set(key, index);
        centers.push([0, 0, 0, 0]);
      }
      const center = centers[index];
      for (let k = 0; k < 3; k++) center[k] += point[k] - minimum[k];
      center[3]++;
      clusterByVertex[id] = index + 1;
    }
    const simplified = [];
    for (let i = 0; i < faces.length; i += 3) {
      const a = clusterByVertex[faces[i]], b = clusterByVertex[faces[i + 1]], c = clusterByVertex[faces[i + 2]];
      if (a !== b && b !== c && a !== c) simplified.push(a - 1, b - 1, c - 1);
      if (simplified.length > PREVIEW_TRIANGLES * 3) break;
    }
    if (simplified.length && simplified.length <= PREVIEW_TRIANGLES * 3) {
      for (const center of centers) for (let k = 0; k < 3; k++) center[k] /= center[3];
      return previewPoints(simplified, centers, [0, 0, 0]);
    }
  }
  return previewPoints(faces, points, minimum);
}

class Mesh {
  points = [];
  pointIds = new Map();
  edges = new Map();
  parents = [];
  signedVolumes = [];
  faceAreas = [];
  faceVertices = [];
  minimum = [Infinity, Infinity, Infinity];
  maximum = [-Infinity, -Infinity, -Infinity];
  origin = null;
  area = 0;

  vertex(point) {
    if (!point.every(Number.isFinite)) fail('В модели есть некорректная координата.');
    const key = point.join(',');
    let id = this.pointIds.get(key);
    if (id === undefined) {
      id = this.points.length;
      if (id >= MAX_VERTICES) fail('Слишком много вершин. Экспортируйте упрощённую модель.');
      this.points.push(point);
      this.pointIds.set(key, id);
    }
    return id;
  }

  root(face) {
    while (this.parents[face] !== face) {
      this.parents[face] = this.parents[this.parents[face]];
      face = this.parents[face];
    }
    return face;
  }

  edge(a, b, face) {
    // At most MAX_VERTICES distinct IDs. This numeric pair key fits in 53 bits.
    const direction = a < b ? 1 : -1;
    const key = Math.min(a, b) * MAX_VERTICES + Math.max(a, b);
    const previous = this.edges.get(key);
    if (previous === undefined) {
      this.edges.set(key, direction * (face + 1));
      return;
    }
    if (Math.sign(previous) !== -direction) {
      fail('Проверьте ориентацию граней и удалите дублирующиеся поверхности.');
    }
    this.parents[this.root(face)] = this.root(Math.abs(previous) - 1);
    this.edges.set(key, 0);
  }

  triangle(aId, bId, cId) {
    const face = this.parents.length;
    if (face >= MAX_TRIANGLES) fail('Слишком много граней. Экспортируйте упрощённую модель.');
    const a = this.points[aId], b = this.points[bId], c = this.points[cId];
    const normal = cross(subtract(b, a), subtract(c, a));
    const doubleArea = Math.hypot(...normal);
    if (!(doubleArea > 0) || !Number.isFinite(doubleArea)) {
      fail('В модели есть вырожденная грань. Исправьте сетку перед расчётом.');
    }
    this.origin ??= a;
    this.area += doubleArea / 2;
    this.faceAreas.push(doubleArea / 2);
    this.parents.push(face);
    this.signedVolumes.push(dot(subtract(a, this.origin), normal) / 6);
    this.faceVertices.push(aId, bId, cId);
    this.edge(aId, bId, face);
    this.edge(bId, cId, face);
    this.edge(cId, aId, face);
    for (let k = 0; k < 3; k++) {
      this.minimum[k] = Math.min(this.minimum[k], a[k], b[k], c[k]);
      this.maximum[k] = Math.max(this.maximum[k], a[k], b[k], c[k]);
    }
  }

  polygon(ids) {
    if (ids.length > 3) {
      // Fan triangulation is valid for convex, coplanar polygons. Ask for
      // explicit triangulation when only the modelling tool knows the fill.
      const points = ids.map(id => this.points[id]);
      const origin = points[0];
      const vector = points.map(p => subtract(p, origin));
      const normal = [0, 0, 0];
      let scale = 0;
      for (let i = 0; i < vector.length; i++) {
        const n = cross(vector[i], vector[(i + 1) % vector.length]);
        for (let axis = 0; axis < 3; axis++) normal[axis] += n[axis];
        scale = Math.max(scale, Math.hypot(...vector[i]));
      }
      const length = Math.hypot(...normal);
      for (let i = 0; i < points.length; i++) {
        const p = points[i];
        const q = points[(i + 1) % points.length];
        const r = points[(i + 2) % points.length];
        if (!length || Math.abs(dot(vector[i], normal)) > length * scale * 1e-8 ||
            dot(cross(subtract(q, p), subtract(r, q)), normal) <= 0) {
          fail('Для такой грани нужна триангуляция. Экспортируйте OBJ с треугольными гранями или STL.');
        }
      }
    }
    for (let i = 1; i < ids.length - 1; i++) this.triangle(ids[0], ids[i], ids[i + 1]);
  }

  finish() {
    if (!this.parents.length) fail('В файле нет треугольных граней.');
    for (const edge of this.edges.values()) {
      if (edge !== 0) fail('Сетка не замкнута. Закройте отверстия в редакторе и загрузите файл снова.');
    }
    this.edges.clear();
    this.pointIds.clear();
    const shells = new Map();
    for (let i = 0; i < this.parents.length; i++) {
      const component = this.root(i);
      if (!shells.has(component)) {
        if (shells.size >= 256) fail('Для расчёта этой сборки загрузите детали по отдельности.');
        shells.set(component, { volume: 0, area: 0, min: [...this.maximum], max: [...this.minimum] });
      }
      const shell = shells.get(component);
      shell.volume += this.signedVolumes[i];
      shell.area += this.faceAreas[i];
      for (let v = 0; v < 3; v++) {
        const point = this.points[this.faceVertices[i * 3 + v]];
        for (let axis = 0; axis < 3; axis++) {
          shell.min[axis] = Math.min(shell.min[axis], point[axis]);
          shell.max[axis] = Math.max(shell.max[axis], point[axis]);
        }
      }
    }
    const components = [...shells.values()];
    let volume = 0;
    for (let i = 0; i < components.length; i++) {
      const part = components[i];
      if (!part.volume || !Number.isFinite(part.volume)) fail('Не удалось определить объём детали.');
      for (let j = 0; j < i; j++) {
        const other = components[j];
        if (!part.min.some((v, k) => v >= other.max[k] || part.max[k] <= other.min[k])) {
          fail('В модели несколько оболочек с пересекающимися габаритами. Уточните расчёт у мастера.');
        }
      }
      volume += Math.abs(part.volume);
    }
    const dimensions = this.maximum.map((value, k) => value - this.minimum[k]);
    return {
      dimensions,
      volumeCm3: volume / 1000,
      areaCm2: this.area / 100,
      parts: components.map(part => ({volumeCm3: Math.abs(part.volume) / 1000, areaCm2: part.area / 100})),
      triangles: this.parents.length,
      preview: makePreview(this.faceVertices, this.points, this.minimum, dimensions),
    };
  }
}

function parseObj(text, mesh) {
  const indices = [];
  for (const [line] of text.matchAll(/[^\r\n]+/g)) {
    const fields = line.split('#', 1)[0].trim().split(/\s+/);
    if (fields[0] === 'v') {
      if (fields.length < 4) fail('Вершина OBJ должна содержать три координаты.');
      if (indices.length >= MAX_VERTICES) fail('Слишком много вершин. Экспортируйте упрощённую модель.');
      indices.push(mesh.vertex(fields.slice(1, 4).map(coordinate)));
    } else if (fields[0] === 'f') {
      if (fields.length < 4 || fields.length > 1025) fail('Экспортируйте OBJ с треугольными гранями.');
      const face = fields.slice(1).map(token => {
        const index = token.split('/', 1)[0];
        if (!/^[+-]?\d+$/.test(index)) fail('В OBJ обнаружен некорректный индекс вершины.');
        const n = Number(index);
        const id = indices[n < 0 ? indices.length + n : n - 1];
        if (id === undefined) fail('Грань OBJ ссылается на отсутствующую вершину.');
        return id;
      });
      mesh.polygon(face);
    } else if (/^(?:surf|curv|curv2)$/.test(fields[0])) {
      fail('Экспортируйте поверхности OBJ в виде треугольной сетки.');
    }
  }
}

function parseTextStl(text, mesh) {
  let state = 'solid';
  let vertices = [];
  for (const [line] of text.matchAll(/[^\r\n]+/g)) {
    const fields = line.trim().toLowerCase().split(/\s+/);
    const word = fields[0];
    if (!word) continue;
    if (state === 'solid' && word === 'solid') state = 'facet';
    else if (state === 'facet' && word === 'endsolid') state = 'solid';
    else if (state === 'facet' && word === 'facet' && fields[1] === 'normal' && fields.length === 5) {
      fields.slice(2).forEach(coordinate);
      state = 'outer';
    } else if (state === 'outer' && word === 'outer' && fields[1] === 'loop') {
      vertices = [];
      state = 'vertex';
    } else if (state === 'vertex' && word === 'vertex' && fields.length === 4) {
      vertices.push(mesh.vertex(fields.slice(1).map(coordinate)));
      if (vertices.length === 3) state = 'endloop';
    } else if (state === 'endloop' && word === 'endloop') state = 'endfacet';
    else if (state === 'endfacet' && word === 'endfacet') {
      mesh.triangle(...vertices);
      state = 'facet';
    } else fail('Нарушена структура STL. Проверьте файл или экспортируйте его ещё раз.');
  }
  if (state !== 'solid') fail('Файл STL обрывается до конца модели.');
}

export function analyzeBuffer(buffer, extension) {
  const mesh = new Mesh();
  const view = new DataView(buffer);
  const count = view.byteLength >= 84 ? view.getUint32(80, true) : 0;
  if (extension === 'stl' && view.byteLength === 84 + 50 * count) {
    for (let face = 0; face < count; face++) {
      const ids = [];
      for (let v = 0; v < 3; v++) {
        const at = 96 + face * 50 + v * 12;
        ids.push(mesh.vertex([view.getFloat32(at, true), view.getFloat32(at + 4, true), view.getFloat32(at + 8, true)]));
      }
      mesh.triangle(...ids);
    }
  } else {
    const text = new TextDecoder().decode(buffer);
    if (text.includes('\0')) fail('Файл повреждён или имеет неподдерживаемый формат.');
    if (extension === 'obj') parseObj(text, mesh);
    else parseTextStl(text, mesh);
  }
  return mesh.finish();
}

export async function analyzeModel(file, { signal } = {}) {
  signal?.throwIfAborted();
  const extension = /\.(obj|stl)$/i.exec(file?.name)?.[1].toLowerCase();
  if (!extension) fail('Выберите файл с расширением STL или OBJ.');
  if (!file.size || file.size > MAX_FILE_BYTES) fail('Выберите непустой файл размером до 16 МБ.');
  const buffer = await file.arrayBuffer();
  signal?.throwIfAborted();
  if (buffer.byteLength < 128 * 1024 || typeof Worker !== 'function') return analyzeBuffer(buffer, extension);
  const worker = new Worker(new URL('./model-worker.mjs?v=151fba9778bddca8', import.meta.url), { type: 'module' });
  let onAbort;
  try {
    return await new Promise((resolve, reject) => {
      onAbort = () => reject(signal.reason);
      signal?.addEventListener('abort', onAbort, { once: true });
      worker.onmessage = ({ data }) => data.error ? reject(new Error(data.error)) : resolve(data.result);
      worker.onerror = () => reject(new Error('Не удалось запустить обработку модели. Обновите страницу и повторите загрузку.'));
      worker.postMessage({ buffer, extension }, [buffer]);
    });
  } finally {
    signal?.removeEventListener('abort', onAbort);
    worker.terminate();
  }
}
