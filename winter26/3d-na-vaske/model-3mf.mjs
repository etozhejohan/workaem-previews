import sax from './model-xml.mjs?v=fc21fce8149a3b03'
import { modelArchive } from './model-zip.mjs?v=fc21fce8149a3b03'

const core = 'http://schemas.microsoft.com/3dmanufacturing/core/2015/02'
const production = 'http://schemas.microsoft.com/3dmanufacturing/production/2015/06'
const materials = 'http://schemas.microsoft.com/3dmanufacturing/material/2015/02'
const rels = 'http://schemas.openxmlformats.org/package/2006/relationships'
const modelRelationship = 'http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel'
const millimeters = {micron:.001, millimeter:1, centimeter:10, inch:25.4, foot:304.8, meter:1000}
const identity = [1,0,0, 0,1,0, 0,0,1, 0,0,0]
const invalid = message => { throw new Error(message || 'Некорректная структура модели 3MF.') }
const tooComplex = () => invalid('Слишком сложная сборка 3MF. Упростите её или экспортируйте детали по отдельности.')
const attribute = (node, key) => node.attributes[key]?.value

function readXml(text, open, close = () => {}) {
  const parser = sax.parser(true,{xmlns:true, strictEntities:true, position:false})
  const stack = []
  parser.onerror = () => invalid('В файле 3MF повреждён XML. Экспортируйте модель заново.')
  parser.ondoctype = parser.onsgmldeclaration = () => invalid('Не поддерживается объявление DTD внутри 3MF.')
  parser.onopentag = node => {
    if (stack.length > 64) tooComplex()
    stack.push(open(node,stack.at(-1),stack.length) || '')
  }
  parser.onclosetag = () => close(stack.pop())
  for (let i=0; i<text.length; i+=32768) parser.write(text.slice(i,i+32768))
  parser.close()
}

function partName(base, target) {
  if (!target || /[?#:\\\u0000-\u001f]/.test(target)) invalid('Ссылка на часть 3MF должна вести внутрь архива.')
  const stack = target.startsWith('/') ? [] : base.split('/').slice(0,-1)
  for (const piece of target.split('/')) {
    if (!piece || piece === '.') continue
    if (piece === '..') {
      if (!stack.length) invalid('Некорректный путь к части 3MF.')
      stack.pop()
    } else stack.push(piece)
  }
  const name = stack.join('/').toLowerCase()
  if (!name.endsWith('.model')) invalid('Ссылка 3MF указывает на неподдерживаемый тип модели.')
  return name
}

async function rootPart(zip) {
  if (!zip.has('_rels/.rels')) {
    if (zip.has('3d/3dmodel.model')) return '3d/3dmodel.model'
    invalid('Не найден основной файл сетки 3MF. Экспортируйте проект вместе с моделями.')
  }
  let name
  readXml(await zip.read('_rels/.rels'),(node,parent,depth) => {
    if (node.uri !== rels && node.uri) return
    if (depth === 0 && node.local === 'Relationships') return 'relationships'
    if (parent === 'relationships' && node.local === 'Relationship' && attribute(node,'Type') === modelRelationship) {
      if (name || (attribute(node,'TargetMode') || 'Internal') !== 'Internal') invalid('Некорректная ссылка на основную модель 3MF.')
      name = partName('',attribute(node,'Target'))
    }
  })
  if (!name) invalid('В пакете 3MF нет основной модели для печати.')
  return name
}

function numeric(value) {
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(value) || !Number.isFinite(Number(value))) {
    invalid('В 3MF встретилась некорректная координата или трансформация.')
  }
  return Number(value)
}

function index(value, minimum = 0) {
  if (!/^\d+$/.test(value) || Number(value) < minimum || Number(value) > 2147483647) invalid('В 3MF некорректный индекс объекта или вершины.')
  return Number(value)
}

function reference(node, unit) {
  const path = Object.values(node.attributes).find(a => a.uri === production && a.local === 'path')?.value
  const transform = attribute(node,'transform')
  let matrix = identity
  if (transform !== undefined) {
    matrix = transform.trim().split(/\s+/).map(numeric)
    if (matrix.length !== 12) invalid('Преобразование 3MF должно содержать 12 чисел.')
    for (let k=9; k<12; k++) matrix[k] *= unit
  }
  return {id:index(attribute(node,'objectid'),1), path, matrix}
}

function parsePart(text, limits) {
  const part = {objects:new Map(), items:[], unit:1}
  let object
  let model = false
  readXml(text,(node,parent,depth) => {
    if (node.uri && node.uri !== core) {
      if (parent === 'mesh' && ['beamlattice','volumetric','displacement2d'].includes(node.local)) {
        invalid('Для этого типа 3MF экспортируйте итоговую треугольную сетку в STL.')
      }
      return
    }
    const tag = node.local
    if (depth === 0) {
      if (tag !== 'model') invalid()
      const unit = attribute(node,'unit') || 'millimeter'
      if (!Object.hasOwn(millimeters,unit)) invalid('Неизвестная единица измерения 3MF.')
      part.unit = millimeters[unit]
      for (const prefix of (attribute(node,'requiredextensions') || '').trim().split(/\s+/).filter(Boolean)) {
        if (![production,materials,core].includes(node.ns[prefix])) invalid('Проект 3MF использует обязательное расширение. Экспортируйте итоговую сетку в STL.')
      }
      model = true
      return 'model'
    }
    if (parent === 'model' && (tag === 'resources' || tag === 'build')) return tag
    if (parent === 'resources' && tag === 'object') {
      const id = index(attribute(node,'id'),1)
      if (part.objects.has(id)) invalid('В модели 3MF повторяется номер объекта.')
      if (++limits.objects > 10000) tooComplex()
      object = {vertices:[], triangles:[], components:[], type:attribute(node,'type') || 'model', shape:null}
      part.objects.set(id,object)
      return tag
    }
    if (parent === 'object' && (tag === 'mesh' || tag === 'components')) {
      if (object.shape) invalid('У объекта 3MF несколько несовместимых описаний геометрии.')
      object.shape = tag
      return tag
    }
    if (parent === 'mesh' && (tag === 'vertices' || tag === 'triangles')) return tag
    if (parent === 'vertices' && tag === 'vertex') {
      if (++limits.vertices > 1050000) tooComplex()
      for (const axis of ['x','y','z']) object.vertices.push(numeric(attribute(node,axis)) * part.unit)
    } else if (parent === 'triangles' && tag === 'triangle') {
      if (++limits.triangles > 350000) tooComplex()
      for (const key of ['v1','v2','v3']) object.triangles.push(index(attribute(node,key)))
    } else if (parent === 'components' && tag === 'component') {
      if (++limits.refs > 10000) tooComplex()
      object.components.push(reference(node, part.unit))
    } else if (parent === 'build' && tag === 'item') {
      if (++limits.refs > 10000) tooComplex()
      if (!['false','0'].includes(attribute(node,'printable'))) part.items.push(reference(node,part.unit))
    }
  }, role => { if (role === 'object') object = undefined })
  if (!model) invalid('Не удалось найти геометрию модели 3MF.')
  return part
}

// 3MF stores a row-vector 4×3 affine matrix, with translation in row four.
// The component transform acts in its parent's coordinate frame.
function compose(local,parent) {
  if (local === identity) return parent
  if (parent === identity) return local
  const result = []
  for (let row=0; row<12; row+=3) {
    for (let col=0; col<3; col++) {
      result.push(local[row]*parent[col] + local[row+1]*parent[col+3] + local[row+2]*parent[col+6] + (row === 9 ? parent[9+col] : 0))
    }
  }
  return result
}

function emit(object, matrix, mesh) {
  const vertices = object.vertices
  const ids = new Map()
  function vertex(id) {
    const offset = id*3
    if (offset >= vertices.length) invalid('Грань 3MF ссылается на отсутствующую вершину.')
    if (!ids.has(id)) {
      const x = vertices[offset], y = vertices[offset+1], z = vertices[offset+2]
      ids.set(id, mesh.vertex([0,1,2].map(c => x*matrix[c] + y*matrix[c+3] + z*matrix[c+6] + matrix[c+9])))
    }
    return ids.get(id)
  }
  const t = object.triangles
  for (let i=0; i<t.length; i+=3) mesh.triangle(vertex(t[i]),vertex(t[i+1]),vertex(t[i+2]))
}

export async function parse3mf(buffer, mesh) {
  const zip = modelArchive(buffer)
  const root = await rootPart(zip)
  const parts = new Map()
  const limits = {objects:0, refs:0, triangles:0, vertices:0}
  async function load(name) {
    if (!parts.has(name)) {
      if (parts.size >= 256) tooComplex()
      parts.set(name,parsePart(await zip.read(name),limits))
    }
    return parts.get(name)
  }
  const active = new Set()
  let instances = 0
  let triangles = 0
  async function place(ref, base, parent) {
    if (++instances > 10000 || active.size > 48) tooComplex()
    const name = ref.path ? partName(base,ref.path) : base
    const key = name + ':' + ref.id
    if (active.has(key)) invalid('В сборке 3MF обнаружена циклическая ссылка.')
    const object = (await load(name)).objects.get(ref.id)
    if (!object) invalid('В сборке 3MF отсутствует указанный объект.')
    if (object.type !== 'model') invalid('Сборка содержит специальные объекты. Экспортируйте только печатаемые детали.')
    const world = compose(ref.matrix,parent)
    if (object.shape === 'mesh' && object.triangles.length) {
      triangles += object.triangles.length/3
      if (triangles > 350000) tooComplex()
      emit(object,world,mesh)
    } else if (object.shape === 'components' && object.components.length) {
      active.add(key)
      for (const child of object.components) await place(child,name,world)
      active.delete(key)
    } else invalid('В объекте 3MF нет треугольной сетки для расчёта.')
  }
  const document = await load(root)
  if (!document.items.length) invalid('В проекте 3MF нет деталей, выбранных для печати.')
  for (const item of document.items) await place(item,root,identity)
}
