import { analyzeBuffer } from './model.mjs?v=9da8c801597291dc';

self.onmessage = async ({ data }) => {
  try {
    const result = await analyzeBuffer(data.buffer, data.extension);
    self.postMessage({ result }, [result.preview.buffer]);
  } catch (error) {
    self.postMessage({ error: error.message || 'Не удалось прочитать модель.' });
  }
};
