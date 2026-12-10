import { MODEL_MAX_TRIANGLES } from './model.mjs?v=fc21fce8149a3b03';

async function readCadParts(buffer, signal) {
  const node = typeof process !== 'undefined' && !!process.versions?.node;
  if (!node && typeof Worker !== 'function') throw new Error('Для импорта STEP нужен браузер с поддержкой Web Workers.');
  const WorkerClass = node ? (await import('node:worker_threads')).Worker : Worker;
  signal?.throwIfAborted();
  const url = new URL('./cad/step-worker.js?v=fc21fce8149a3b03', import.meta.url);
  const worker = new WorkerClass(url);
  let onAbort;
  let timer;
  try {
    return await new Promise((resolve, reject) => {
      onAbort = () => reject(signal.reason);
      signal?.addEventListener('abort', onAbort, {once:true});
      const done = data => data.error ? reject(new Error(data.error)) : resolve(data.parts);
      const failed = () => reject(new Error('Не удалось запустить локальный CAD-модуль. Повторите попытку или экспортируйте STL.'));
      if (node) {
        worker.once('message', done);
        worker.once('error', failed);
        worker.once('exit', code => { if (code) failed(); });
      } else {
        worker.onmessage = event => done(event.data);
        worker.onerror = failed;
        worker.onmessageerror = failed;
      }
      timer = setTimeout(() => reject(new Error('Обработка STEP заняла слишком много времени. Экспортируйте упрощённую модель.')), 60000);
      worker.postMessage({buffer, maxTriangles:MODEL_MAX_TRIANGLES}, [buffer]);
    });
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
    worker.terminate();
  }
}

export async function parseStep(buffer, mesh, { signal } = {}) {
  signal?.throwIfAborted();
  if (!(buffer instanceof ArrayBuffer) || !buffer.byteLength || buffer.byteLength > 16 * 1024 * 1024) {
    throw new Error('Выберите непустой STEP до 16 МБ.');
  }
  const header = new TextDecoder().decode(new Uint8Array(buffer, 0, Math.min(buffer.byteLength, 4096)));
  if (!/^\s*ISO-10303-21\s*;/i.test(header)) throw new Error('Файл не содержит заголовок STEP ISO-10303-21.');
  const parts = await readCadParts(buffer, signal);
  for (const {points, triangles} of parts) {
    const ids = new Uint32Array(points.length / 3);
    for (let i = 0; i < points.length; i += 3) {
      // OCCT faces may repeat a seam vertex with sub-nanometre roundoff.
      const snap = n => Math.round(n * 1e7) / 1e7;
      ids[i / 3] = mesh.vertex([snap(points[i]), snap(points[i+1]), snap(points[i+2])]);
    }
    for (let i = 0; i < triangles.length; i += 3) {
      mesh.triangle(ids[triangles[i]], ids[triangles[i+1]], ids[triangles[i+2]]);
    }
  }
}