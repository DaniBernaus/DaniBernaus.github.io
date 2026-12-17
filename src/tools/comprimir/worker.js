// Trabajador de /tools/comprimir/: abre la imagen, la reduce si hace falta y la
// vuelve a guardar con el codificador elegido (los de Squoosh, en WebAssembly,
// vía jSquash). Cada codificador se carga solo la primera vez que se usa.

import { limit, cap, pixels, hasAlpha, flatten } from '../images/pixels.js';
import { ENCODERS, MIME, EXT } from '../images/encoders.js';

self.onmessage = async ({ data }) => {
  if (data.type !== 'encode') return;
  const { job, file, source, settings } = data;
  const started = performance.now();
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    self.postMessage({ type: 'failed', job, reason: 'decode' });
    return;
  }
  try {
    const srcWidth = bitmap.width;
    const srcHeight = bitmap.height;
    const fitted = limit(srcWidth, srcHeight, settings.maxSide);
    const { w, h, capped } = cap(fitted.w, fitted.h);
    const image = pixels(bitmap, w, h);
    bitmap.close();
    bitmap = null;

    const alpha = hasAlpha(image.data);
    const format = settings.format === 'original' ? source || (alpha ? 'png' : 'jpeg') : settings.format;
    const flattened = format === 'jpeg' && alpha;
    if (flattened) flatten(image.data);

    const buffer = await ENCODERS[format](image, { quality: settings.quality });
    self.postMessage({
      type: 'done',
      job,
      buffer,
      format,
      mime: MIME[format],
      ext: EXT[format],
      width: w,
      height: h,
      srcWidth,
      srcHeight,
      resized: w !== srcWidth || h !== srcHeight,
      capped,
      flattened,
      ms: performance.now() - started,
    }, [buffer]);
  } catch (err) {
    bitmap?.close();
    self.postMessage({ type: 'failed', job, reason: 'encode', message: String(err?.message || err) });
  }
};
