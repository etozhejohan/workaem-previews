import { analyzeBuffer } from './model.mjs?v=fc21fce8149a3b03';

self.onmessage = async ({ data }) => {
  try {
    const result = await analyzeBuffer(data.buffer, data.extension);
    self.postMessage({ result }, [result.preview.buffer]);
  } catch (error) {
    self.postMessage({ error: error.message || 'Не удалось прочитать модель.' });
  }
};
