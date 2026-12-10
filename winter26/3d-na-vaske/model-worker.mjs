import { analyzeBuffer } from './model.mjs?v=582a63da2d3a0deb';

self.onmessage = ({ data }) => {
  try {
    const result = analyzeBuffer(data.buffer, data.extension);
    self.postMessage({ result }, [result.preview.buffer]);
  } catch (error) {
    self.postMessage({ error: error.message || 'Не удалось прочитать модель.' });
  }
};
