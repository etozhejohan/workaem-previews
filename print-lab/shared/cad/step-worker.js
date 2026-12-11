/* The unmodified OCCT runtime and its sources are listed in NOTICE.txt. */
const isBrowserWorker = typeof importScripts === 'function';
let port;

function localAsset(name) {
  const url = new URL(name, self.location.href);
  const version = new URL(self.location.href).searchParams.get('v');
  if (version) url.searchParams.set('v', version);
  return url.href;
}

async function parse({buffer, maxTriangles}) {
  let factory;
  let options = {};
  if (isBrowserWorker) {
    importScripts(localAsset('occt-import-js.js'));
    factory = self.occtimportjs;
    options = {locateFile: localAsset};
  } else {
    factory = require('./occt-import-js.js');
  }

  let occt;
  try {
    occt = await factory({...options, print() {}, printErr() {}});
  } catch {
    throw new Error('Не удалось загрузить локальный CAD-модуль. Проверьте соединение и повторите попытку.');
  }

  // OCCT accounts for STEP unit assignments and assembly placements before meshing.
  const result = occt.ReadStepFile(new Uint8Array(buffer), {
    linearUnit: 'millimeter',
    linearDeflectionType: 'bounding_box_ratio',
    linearDeflection: 0.001,
    angularDeflection: 0.35,
  });
  if (!result?.success || !result.meshes?.length) {
    throw new Error('В STEP не найдены поверхности детали. Экспортируйте твердотельную модель.');
  }

  const parts = [];
  const transfer = [];
  let faces = 0;
  let vertices = 0;
  for (const part of result.meshes) {
    const coordinates = part.attributes?.position?.array;
    const indices = part.index?.array;
    if (!coordinates?.length || !indices?.length) continue;
    if (coordinates.length % 3 || indices.length % 3) throw new Error('Повреждённая сетка STEP.');
    faces += indices.length / 3;
    vertices += coordinates.length / 3;
    if (faces > maxTriangles || vertices > maxTriangles * 3) {
      throw new Error('В STEP слишком много геометрии. Экспортируйте упрощённую модель.');
    }
    const count = coordinates.length / 3;
    if (!coordinates.every(Number.isFinite) || !indices.every(i => Number.isInteger(i) && i >= 0 && i < count)) {
      throw new Error('В STEP найдены некорректные координаты или грани.');
    }
    const points = Float64Array.from(coordinates);
    const triangles = Uint32Array.from(indices);
    parts.push({points, triangles});
    transfer.push(points.buffer, triangles.buffer);
  }
  if (!faces) throw new Error('В STEP не найдены поверхности детали.');
  return {parts, transfer};
}

async function receive(data) {
  const send = isBrowserWorker ? self.postMessage.bind(self) : port.postMessage.bind(port);
  try {
    const {parts, transfer} = await parse(data);
    send({parts}, transfer);
  } catch (error) {
    send({error: error instanceof Error ? error.message : 'Не удалось прочитать STEP. Проверьте экспорт модели.'});
  }
}

if (isBrowserWorker) self.onmessage = event => receive(event.data);
else {
  port = require('node:worker_threads').parentPort;
  port.once('message', receive);
}