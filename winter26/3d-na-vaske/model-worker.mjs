import { analyzeBuffer } from './model.mjs?v=151fba9778bddca8';

self.onmessage = ({ data }) => {
  try {
    const result = analyzeBuffer(data.buffer, data.extension);
    self.postMessage({ result }, [result.preview.buffer]);
  } catch (error) {
    self.postMessage({ error: error.message || 'Не удалось прочитать модель.' });
  }
};
