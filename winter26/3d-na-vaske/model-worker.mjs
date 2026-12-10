import { analyzeBuffer } from './model.mjs?v=81b8dfa321cd2d8c';

self.onmessage = async ({ data }) => {
  try {
    const result = await analyzeBuffer(data.buffer, data.extension);
    self.postMessage({ result }, [result.preview.buffer]);
  } catch (error) {
    self.postMessage({ error: error.message || 'Не удалось прочитать модель.' });
  }
};
