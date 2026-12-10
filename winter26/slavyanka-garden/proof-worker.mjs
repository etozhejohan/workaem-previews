// The worker runs all rows in one pass. Older browsers run the same generator
// in short slices while the photograph stays visible and the page can scroll.
function* trace(context, width, height) {
  const pixels = context.getImageData(0, 0, width, height);
  const rgba = pixels.data;
  const luma = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0, i = y * width; x < width; x++, i++) {
      const p = i * 4;
      luma[i] = (rgba[p] * 54 + rgba[p + 1] * 183 + rgba[p + 2] * 19) >> 8;
    }
    if (y % 12 === 0) yield;
  }
  const blur = new Uint8Array(luma);
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1, i = y * width + 1; x < width - 1; x++, i++) {
      blur[i] = (luma[i] * 4 + luma[i-1] * 2 + luma[i+1] * 2
        + luma[i-width] * 2 + luma[i+width] * 2 + luma[i-width-1] + luma[i-width+1]
        + luma[i+width-1] + luma[i+width+1]) >> 4;
    }
    if (y % 12 === 0) yield;
  }
  const magnitude = new Uint16Array(luma.length);
  const normalStep = new Int32Array(luma.length);
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      const above = i - width, below = i + width;
      const dx = blur[above+1] - blur[above-1] + 2 * (blur[i+1] - blur[i-1]) + blur[below+1] - blur[below-1];
      const dy = blur[below-1] - blur[above-1] + 2 * (blur[below] - blur[above]) + blur[below+1] - blur[above+1];
      const ax = Math.abs(dx), ay = Math.abs(dy);
      magnitude[i] = ax + ay;
      normalStep[i] = ax > 2.4 * ay ? 1 : ay > 2.4 * ax ? width : width + (dx * dy >= 0 ? 1 : -1);
    }
    if (y % 12 === 0) yield;
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const m = magnitude[i], step = normalStep[i];
      let strength = 0;
      if (m > 29 && m >= magnitude[i-step] && m > magnitude[i+step]) {
        strength = Math.min(1, (m - 29) / 145);
      }
      const wash = (1 - blur[i] / 255) ** 1.8 * .28;
      const ink = wash + (1 - wash) * strength * .88;
      const p = i * 4;
      rgba[p] = 248 - ink * 202;
      rgba[p+1] = 244 - ink * 194;
      rgba[p+2] = 228 - ink * 183;
    }
    if (y % 12 === 0) yield;
  }
  context.putImageData(pixels, 0, 0);
}

function beginTrace(canvas, image) {
  const ctx = canvas.getContext('2d', {willReadFrequently:true, alpha:false});
  if (!ctx) throw new Error('Canvas unavailable');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return trace(ctx, canvas.width, canvas.height);
}

export async function traceInSlices(image, signal) {
  const canvas = document.createElement('canvas');
  const scale = Math.min(1, 640 / Math.max(image.naturalWidth, image.naturalHeight));
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const rows = beginTrace(canvas, image);
  while (!signal.aborted) {
    const until = performance.now() + 4;
    do { if (rows.next().done) return canvas; } while (performance.now() < until);
    await new Promise(resolve => setTimeout(resolve, 0));
  }
  throw signal.reason;
}

if (typeof document === 'undefined') {
  self.onmessage = ({data: bitmap}) => {
    try {
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const rows = beginTrace(canvas, bitmap);
      while (!rows.next().done) { /* dedicated worker */ }
      const result = canvas.transferToImageBitmap();
      self.postMessage(result, [result]);
    } catch {
      self.postMessage(null);
    } finally { bitmap.close(); }
  };
}
