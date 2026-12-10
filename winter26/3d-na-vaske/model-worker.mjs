import { analyzeBuffer } from './model.mjs';

self.onmessage = ({ data }) => {
  try {
    const result = analyzeBuffer(data.buffer, data.extension);
    self.postMessage({ result }, [result.preview.buffer]);
  } catch (error) {
    self.postMessage({ error: error.message || 'Не удалось прочитать модель.' });
  }
};
