import { addPolygon } from './model-polygon.mjs?v=81b8dfa321cd2d8c';

const MiB = 1024 ** 2;
export const MODEL_FORMATS = Object.freeze({
  stl: {maxBytes: 64 * MiB}, obj: {maxBytes: 64 * MiB},
  '3mf': {maxBytes: 16 * MiB}, step: {maxBytes: 16 * MiB}, stp: {maxBytes: 16 * MiB},
});
const MAX_TRIANGLES = 350_000;
export const MODEL_MAX_TRIANGLES = MAX_TRIANGLES;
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
  ranks = [];
  signs = [];
  faceVertices = [];
  minimum = [Infinity, Infinity, Infinity];
  maximum = [-Infinity, -Infinity, -Infinity];
  inputTriangles = 0;
  reviewReason = '';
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
    const parent = this.parents[face];
    if (parent !== face) {
      this.parents[face] = this.root(parent);
      this.signs[face] *= this.signs[parent];
    }
    return this.parents[face];
  }

  // Keep the relative winding along every shared edge. Union by rank bounds
  // recursion depth even for a long strip exported one triangle at a time.
  connect(first, second, relativeSign) {
    let a = this.root(first), b = this.root(second);
    const agreement = relativeSign * this.signs[first] * this.signs[second];
    if (a === b) {
      if (agreement < 0) this.reviewReason ||= 'У граней несовместимая ориентация. Объём нужно проверить.';
      return;
    }
    if (this.ranks[a] > this.ranks[b]) [a, b] = [b, a];
    this.parents[a] = b;
    this.signs[a] = agreement;
    if (this.ranks[a] === this.ranks[b]) this.ranks[b]++;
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
    if (previous === 0) {
      this.reviewReason ||= 'Одно ребро принадлежит нескольким поверхностям. Объём нужно проверить.';
      return;
    }
    this.connect(face, Math.abs(previous) - 1, -direction * Math.sign(previous));
    this.edges.set(key, 0);
  }

  triangle(aId, bId, cId) {
    const face = this.parents.length;
    if (++this.inputTriangles > MAX_TRIANGLES) fail('Слишком много граней. Экспортируйте упрощённую модель.');
    const a = this.points[aId], b = this.points[bId], c = this.points[cId];
    const normal = cross(subtract(b, a), subtract(c, a));
    const doubleArea = Math.hypot(...normal);
    if (!Number.isFinite(doubleArea)) fail('Координаты модели превышают диапазон расчёта.');
    if (doubleArea === 0) return;
    this.area += doubleArea / 2;
    this.parents.push(face);
    this.ranks.push(0);
    this.signs.push(1);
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
    addPolygon(this, ids);
  }

  closeSeams(dimensions) {
    // Exporters sometimes round the two copies of a seam differently. Only
    // match naked edges, and only if every edge finds exactly one partner.
    // The cap is 0.1 micrometres when the imported coordinates are mm.
    const tolerance = Math.min(1e-4, Math.max(...dimensions) * 1e-7);
    if (!(tolerance > 0)) return false;
    const boundary = [], vertices = new Set();
    for (const [key, owner] of this.edges) {
      if (owner === 0) continue;
      if (boundary.length >= 60_000) return false;
      const a = Math.floor(key / MAX_VERTICES), b = key - a * MAX_VERTICES;
      boundary.push([a, b]);
      vertices.add(a); vertices.add(b);
    }
    const cells = new Map(), replacement = new Map();
    for (const id of vertices) {
      const p = this.points[id];
      const grid = p.map((v, k) => Math.floor((v - this.minimum[k]) / tolerance));
      if (!grid.every(Number.isSafeInteger)) return false;
      let candidate;
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
        const bucket = cells.get([grid[0] + dx, grid[1] + dy, grid[2] + dz].join(','));
        if (!bucket) continue;
        for (const other of bucket) {
          if (Math.hypot(...subtract(p, this.points[other])) > tolerance) continue;
          if (candidate !== undefined) return false;
          candidate = other;
        }
      }
      if (candidate !== undefined) replacement.set(id, candidate);
      else {
        const key = grid.join(',');
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(id);
      }
    }
    if (!replacement.size) return false;
    const incidence = new Map();
    for (const [a, b] of boundary) {
      const u = replacement.get(a) ?? a, v = replacement.get(b) ?? b;
      const key = Math.min(u, v) * MAX_VERTICES + Math.max(u, v);
      if (u === v || this.edges.get(key) === 0) return false;
      incidence.set(key, (incidence.get(key) || 0) + 1);
    }
    for (const count of incidence.values()) if (count !== 2) return false;
    // Rebuild all incidence after welding: this also catches any collisions
    // between previously internal edges and the repaired seam.
    this.edges.clear();
    for (let f = 0; f < this.parents.length; f++) {
      this.parents[f] = f; this.signs[f] = 1; this.ranks[f] = 0;
    }
    for (let i = 0; i < this.faceVertices.length; i += 3) {
      const a = this.faceVertices[i] = replacement.get(this.faceVertices[i]) ?? this.faceVertices[i];
      const b = this.faceVertices[i + 1] = replacement.get(this.faceVertices[i + 1]) ?? this.faceVertices[i + 1];
      const c = this.faceVertices[i + 2] = replacement.get(this.faceVertices[i + 2]) ?? this.faceVertices[i + 2];
      if (a === b || b === c || a === c) this.reviewReason ||= 'На стыках сетки есть неоднозначные грани.';
      this.edge(a, b, i / 3); this.edge(b, c, i / 3); this.edge(c, a, i / 3);
    }
    for (const owner of this.edges.values()) if (owner !== 0) return false;
    return true;
  }

  finish() {
    const triangles = this.parents.length;
    if (!triangles) fail('В файле нет треугольных граней с ненулевой площадью.');
    this.pointIds.clear();
    const dimensions = this.maximum.map((v, k) => v - this.minimum[k]);
    if (dimensions.some(v => !Number.isFinite(Math.fround(v)))) fail('Габариты модели превышают диапазон предпросмотра.');
    if (!this.reviewReason) {
      for (const owner of this.edges.values()) {
        if (!owner) continue;
        if (!this.closeSeams(dimensions)) this.reviewReason ||= 'Сетка не замкнута. Объём и расход материала нужно проверить.';
        break;
      }
    }
    this.edges.clear();
    const result = () => ({
      dimensions, triangles, areaCm2: this.area / 100, reviewReason: this.reviewReason,
      volumeCm3: null, parts: [],
      preview: makePreview(this.faceVertices, this.points, this.minimum, dimensions.map(v => v || 1)),
    });
    if (this.reviewReason) return result();
    const shells = new Map();
    for (let i = 0; i < triangles; i++) {
      const component = this.root(i);
      const ids = this.faceVertices;
      const a = this.points[ids[i * 3]], b = this.points[ids[i * 3 + 1]], c = this.points[ids[i * 3 + 2]];
      if (!shells.has(component)) {
        if (shells.size >= 256) {
          this.reviewReason = 'В модели больше 256 отдельных частей. Мастер проверит расчёт сборки.';
          return result();
        }
        shells.set(component, { volume: 0, area: 0, origin: a, min: [...this.maximum], max: [...this.minimum] });
      }
      const shell = shells.get(component);
      const normal = cross(subtract(b, a), subtract(c, a));
      shell.volume += this.signs[i] * dot(subtract(a, shell.origin), normal) / 6;
      shell.area += Math.hypot(...normal) / 2;
      for (let k = 0; k < 3; k++) {
        shell.min[k] = Math.min(shell.min[k], a[k], b[k], c[k]);
        shell.max[k] = Math.max(shell.max[k], a[k], b[k], c[k]);
      }
    }
    const components = [...shells.values()];
    let volume = 0;
    for (let i = 0; i < components.length; i++) {
      const part = components[i];
      const boxVolume = part.max.reduce((value, x, k) => value * (x - part.min[k]), 1);
      if (!Number.isFinite(part.volume) || Math.abs(part.volume) <= boxVolume * Number.EPSILON * 32) {
        this.reviewReason = 'Не удалось надёжно определить объём детали.';
        return result();
      }
      for (let j = 0; j < i; j++) {
        const other = components[j];
        if (!part.min.some((v, k) => v >= other.max[k] || part.max[k] <= other.min[k])) {
          this.reviewReason = 'В модели несколько оболочек с пересекающимися габаритами. Уточните расчёт у мастера.';
          return result();
        }
      }
      volume += Math.abs(part.volume);
    }
    for (let i = 0; i < triangles; i++) {
      if (this.signs[i] * Math.sign(shells.get(this.parents[i]).volume) < 0) {
        const at = i * 3 + 1;
        [this.faceVertices[at], this.faceVertices[at + 1]] = [this.faceVertices[at + 1], this.faceVertices[at]];
      }
    }
    this.area = components.reduce((total, part) => total + part.area, 0);
    return {
      ...result(),
      volumeCm3: volume / 1000,
      parts: components.map(part => ({volumeCm3: Math.abs(part.volume) / 1000, areaCm2: part.area / 100})),
    };
  }
}

function parseObj(text, mesh) {
  const indices = [];
  let continued = '';
  for (const [source] of text.matchAll(/[^\r\n]+/g)) {
    const comment = source.indexOf('#');
    const line = (comment === -1 ? source : source.slice(0, comment)).trim();
    if (!line) continue;
    if (line.endsWith('\\')) {
      continued += line.slice(0, -1) + ' ';
      if (continued.length > 128 * 1024) fail('Слишком длинная грань OBJ. Включите триангуляцию при экспорте.');
      continue;
    }
    const record = continued + line;
    continued = '';
    if (!/^(?:v|f|surf|curv2?)(?:\s|$)/i.test(record)) continue;
    if (record.length > 128 * 1024) fail('Слишком длинная строка геометрии OBJ.');
    const fields = record.split(/\s+/);
    const kind = fields[0].toLowerCase();
    if (kind === 'v') {
      if (fields.length < 4) fail('Вершина OBJ должна содержать три координаты.');
      if (indices.length >= MAX_VERTICES) fail('Слишком много вершин. Экспортируйте упрощённую модель.');
      indices.push(mesh.vertex(fields.slice(1, 4).map(cadCoordinate)));
    } else if (kind === 'f') {
      if (fields.length < 4 || fields.length > 1025) fail('Экспортируйте OBJ с треугольными гранями.');
      const face = fields.slice(1).map(token => {
        const index = token.split('/', 1)[0];
        if (!/^[+-]?\d+$/.test(index)) fail('В OBJ обнаружен некорректный индекс вершины.');
        const n = Number(index);
        const id = indices[n < 0 ? indices.length + n : n - 1];
        if (id === undefined) fail('Грань OBJ ссылается на отсутствующую вершину.');
        return id;
      });
      // Some exporters explicitly repeat the first vertex to close a polygon.
      if (face.length > 3 && face[0] === face[face.length - 1]) face.pop();
      mesh.polygon(face);
    } else fail('Экспортируйте поверхности OBJ в виде треугольной сетки.');
  }
  if (continued) fail('Файл OBJ обрывается посреди строки.');
}

function cadCoordinate(value) {
  return coordinate(value.replace(/[dD](?=[+-]?\d+$)/, 'e'));
}

function parseTextStl(text, mesh) {
  const malformed = () => fail('Нарушена структура STL. Проверьте файл или экспортируйте его ещё раз.');
  let state = 'facet';
  let normalLeft = 0;
  let xyz = [];
  let vertices = [];
  for (const [source] of text.matchAll(/[^\r\n]+/g)) {
    let line = source.replace(/(?:#|;|\/\/).*$/, '').trim();
    if (!line) continue;
    if (state === 'facet' && /^solid\b/i.test(line)) {
      const firstFacet = line.search(/\bfacet\s+(?:normal|outer)\b/i);
      if (firstFacet === -1) continue;
      line = line.slice(firstFacet);
    }
    const tokens = line.matchAll(/\S+/g);
    let afterClosingTag = false;
    for (const [token] of tokens) {
      const word = token.toLowerCase();
      if (afterClosingTag && !/^(?:solid|endsolid|facet|endfacet|vertex|endloop|outer)$/.test(word)) continue;
      afterClosingTag = false;
      if (state === 'facet' && (word === 'solid' || word === 'endsolid')) {
        // Solid names occupy the rest of the line and may contain spaces.
        break;
      }
      if (state === 'facet' && word === 'facet') {
        vertices = [];
        state = 'normal-or-outer';
      } else if (state === 'normal-or-outer' && word === 'normal') {
        normalLeft = 3;
        state = 'normal';
      } else if (state === 'normal') {
        // Normals are advisory. Some exporters put placeholders here. All
        // actual vertex coordinates are strictly validated and normals rebuilt.
        if (/^(?:vertex|facet|endfacet|outer|loop|endloop)$/.test(word)) malformed();
        if (!--normalLeft) state = 'outer';
      } else if ((state === 'normal-or-outer' || state === 'outer') && word === 'outer') {
        state = 'loop';
      } else if (state === 'loop' && word === 'loop') {
        state = 'vertex';
      } else if (state === 'vertex' && word === 'vertex') {
        xyz = [];
        state = 'xyz';
      } else if (state === 'xyz') {
        xyz.push(cadCoordinate(word));
        if (xyz.length === 3) {
          vertices.push(mesh.vertex(xyz));
          state = vertices.length === 3 ? 'endloop' : 'vertex';
        }
      } else if (state === 'endloop' && word === 'endloop') {
        state = 'endfacet';
        afterClosingTag = true;
      }
      else if (state === 'endfacet' && word === 'endfacet') {
        mesh.triangle(...vertices);
        state = 'facet';
        afterClosingTag = true;
      } else malformed();
    }
  }
  if (state !== 'facet') fail('Файл STL обрывается до конца модели.');
}

function decodeMeshText(buffer) {
  const bytes = new Uint8Array(buffer);
  let encoding = 'utf-8';
  if (bytes[0] === 255 && bytes[1] === 254) encoding = 'utf-16le';
  if (bytes[0] === 254 && bytes[1] === 255) encoding = 'utf-16be';
  const text = new TextDecoder(encoding).decode(buffer);
  if (text.includes('\0')) fail('Файл повреждён или имеет неподдерживаемый формат.');
  return text;
}

function checkBinaryFooter(buffer, end) {
  // Accept word alignment, padding and printable exporter metadata. Refuse
  // extra undeclared geometry instead of quoting the declared prefix.
  const tail = new Uint8Array(buffer, end);
  if (tail.length <= 3) return;
  if (tail.length > 64 * 1024) fail('В конце STL есть необъявленные данные. Экспортируйте файл ещё раз.');
  let metadata = false;
  for (const byte of tail) {
    if (byte === 0 || byte === 9 || byte === 10 || byte === 13 || byte === 32) continue;
    if (byte < 33 || byte > 126) fail('После объявленных граней STL найдены дополнительные двоичные данные.');
    metadata = true;
  }
  if (metadata) {
    const text = new TextDecoder().decode(tail).replace(/^\0+|\0+$/g, '');
    if (text.includes('\0')) fail('После объявленных граней STL найдены дополнительные двоичные данные.');
    if (/\b(?:facet|vertex|endsolid|solid)\b/i.test(text)) {
      fail('После объявленных граней STL найдена другая модель. Сохраните модели отдельными файлами.');
    }
  }
}

function analyzeTriangleMesh(buffer, extension) {
  const mesh = new Mesh();
  const view = new DataView(buffer);
  const count = view.byteLength >= 84 ? view.getUint32(80, true) : 0;
  const end = 84 + 50 * count;
  if (extension === 'stl' && count && end <= view.byteLength) {
    checkBinaryFooter(buffer, end);
    if (count > MAX_TRIANGLES) {
      return import('./model-dense-stl.mjs?v=81b8dfa321cd2d8c').then(({analyzeDenseBinaryStl}) =>
        analyzeDenseBinaryStl(buffer, end));
    }
    for (let face = 0; face < count; face++) {
      const ids = [];
      for (let v = 0; v < 3; v++) {
        const at = 96 + face * 50 + v * 12;
        ids.push(mesh.vertex([view.getFloat32(at, true), view.getFloat32(at + 4, true), view.getFloat32(at + 8, true)]));
      }
      mesh.triangle(...ids);
    }
  } else {
    const text = decodeMeshText(buffer);
    if (extension === 'obj') parseObj(text, mesh);
    else parseTextStl(text, mesh);
  }
  return mesh.finish();
}

export function analyzeBuffer(buffer, extension, {signal} = {}) {
  signal?.throwIfAborted();
  const format = Object.hasOwn(MODEL_FORMATS, extension) && MODEL_FORMATS[extension];
  if (!format) fail('Выберите файл STL, OBJ, 3MF или STEP (STP).');
  if (!buffer.byteLength || buffer.byteLength > format.maxBytes) {
    fail('Выберите непустой файл ' + extension.toUpperCase() + ' размером до ' + format.maxBytes / MiB + ' МиБ.');
  }
  if (extension === 'stl' || extension === 'obj') return analyzeTriangleMesh(buffer, extension);
  return analyzeContainer(buffer, extension, signal);
}

async function analyzeContainer(buffer, extension, signal) {
  const mesh = new Mesh();
  if (extension === '3mf') {
    const {parse3mf} = await import('./model-3mf.mjs?v=81b8dfa321cd2d8c');
    await parse3mf(buffer, mesh);
  } else {
    const {parseStep} = await import('./model-step.mjs?v=81b8dfa321cd2d8c');
    await parseStep(buffer, mesh, {signal});
  }
  signal?.throwIfAborted();
  return mesh.finish();
}

class WorkerUnavailable extends Error {}

async function runWorker(buffer, extension, signal) {
  let worker;
  let onAbort;
  let timer;
  try {
    try {
      // Served beside this module, including under /<repository>/ on GitHub Pages.
      worker = new Worker(new URL('./model-worker.mjs?v=81b8dfa321cd2d8c', import.meta.url), {type:'module'});
    } catch { throw new WorkerUnavailable(); }
    return await new Promise((resolve, reject) => {
      onAbort = () => reject(signal.reason);
      signal?.addEventListener('abort', onAbort, {once:true});
      if (signal?.aborted) return onAbort();
      timer = setTimeout(() => reject(new Error('Обработка заняла слишком много времени. Упростите сетку или передайте файл мастеру.')), 120000);
      worker.onmessage = ({data}) => data.error ? reject(new Error(data.error)) : resolve(data.result);
      worker.onerror = event => {
        event.preventDefault?.();
        reject(new WorkerUnavailable());
      };
      worker.onmessageerror = () => reject(new WorkerUnavailable());
      try { worker.postMessage({buffer, extension}, [buffer]); }
      catch { reject(new WorkerUnavailable()); }
    });
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
    worker?.terminate();
  }
}

export async function analyzeModel(file, {signal} = {}) {
  signal?.throwIfAborted();
  const extension = /\.(obj|stl|3mf|step|stp)$/i.exec(file?.name)?.[1].toLowerCase();
  if (!extension) fail('Выберите файл STL, OBJ, 3MF или STEP (STP).');
  const limit = MODEL_FORMATS[extension].maxBytes;
  if (!file.size || file.size > limit) fail('Выберите непустой файл ' + extension.toUpperCase() + ' размером до ' + limit / MiB + ' МиБ.');
  let buffer = await file.arrayBuffer();
  signal?.throwIfAborted();
  const inNode = typeof window === 'undefined' && typeof process !== 'undefined' && process.versions?.node;
  const plainMesh = extension === 'stl' || extension === 'obj';
  if (inNode || (plainMesh && buffer.byteLength < 128 * 1024)) return analyzeBuffer(buffer, extension, {signal});
  if (typeof Worker === 'function') {
    try { return await runWorker(buffer, extension, signal); }
    catch (error) {
      if (!(error instanceof WorkerUnavailable)) throw error;
      signal?.throwIfAborted();
    }
  }
  // CAD, compressed 3MF and large text models can monopolize the main thread.
  if (!plainMesh || file.size > 512 * 1024) {
    fail('Браузер не смог запустить фоновую обработку. Откройте сайт напрямую в современном браузере или передайте модель мастеру.');
  }
  if (!buffer.byteLength) buffer = await file.arrayBuffer();
  signal?.throwIfAborted();
  return analyzeBuffer(buffer, extension, {signal});
}
