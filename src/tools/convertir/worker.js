// Trabajador de /tools/convertir/: abre la imagen (lo que sepa el navegador, y
// TIFF con UTIF.js), la reduce si hace falta y la guarda en el formato elegido.
// Los SVG llegan ya pasados a píxeles (los trabajadores no pueden abrirlos).

import { limit, cap, pixels, canvasOf, hasAlpha, flatten, rgbOf } from '../images/pixels.js';
import { ENCODERS } from '../images/encoders.js';
import { isTiff, openTiff, encodeTiff, encodeGif, encodeBmp, encodeIco } from './formats.js';

const MIME = {
  png: 'image/png',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  avif: 'image/avif',
  gif: 'image/gif',
  bmp: 'image/bmp',
  ico: 'image/x-icon',
  tiff: 'image/tiff',
};
const EXT = { png: 'png', jpeg: 'jpg', webp: 'webp', avif: 'avif', gif: 'gif', bmp: 'bmp', ico: 'ico', tiff: 'tif' };

// El archivo abierto: ImageBitmap, o un lienzo si es TIFF.
async function open(file) {
  const head = new Uint8Array(await file.slice(0, 4).arrayBuffer());
  if (isTiff(head)) {
    try {
      return { image: await openTiff(file), tiff: true };
    } catch (err) {
      console.warn('UTIF.js:', err); // Safari sí sabe abrir algunos
    }
  }
  return { image: await createImageBitmap(file), tiff: false };
}

const png = (canvas) => canvas.convertToBlob({ type: 'image/png' });

self.onmessage = async ({ data }) => {
  if (data.type !== 'encode') return;
  const { job, file, raster, settings, wantPreview } = data;
  const started = performance.now();
  let source;
  let srcWidth;
  let srcHeight;
  let sourcePreview;
  try {
    if (raster) {
      // SVG: ya viene al tamaño final.
      source = canvasOf(new ImageData(new Uint8ClampedArray(raster.buffer), raster.width, raster.height));
      srcWidth = raster.srcWidth;
      srcHeight = raster.srcHeight;
    } else {
      const opened = await open(file);
      source = opened.image;
      srcWidth = source.width;
      srcHeight = source.height;
      // El navegador no sabe enseñar TIFF: para la miniatura y el visor, una copia en PNG.
      if (opened.tiff && wantPreview) sourcePreview = await png(source);
    }
  } catch {
    self.postMessage({ type: 'failed', job, reason: 'decode' });
    return;
  }

  try {
    const format = settings.format;
    let w = source.width;
    let h = source.height;
    let capped = false;
    if (!raster && format !== 'ico') {
      const fitted = limit(srcWidth, srcHeight, settings.maxSide);
      ({ w, h, capped } = cap(fitted.w, fitted.h));
    } else if (!raster) {
      ({ w, h, capped } = cap(w, h));
    }

    let buffer;
    let preview;
    let flattened = false;
    let extra = {};
    if (format === 'ico') {
      const base = w === source.width && h === source.height ? source : canvasOf(pixels(source, w, h));
      const ico = await encodeIco(base);
      buffer = ico.buffer;
      preview = new Blob([ico.largest], { type: 'image/png' });
      w = h = ico.sizes[ico.sizes.length - 1];
      extra = { sizes: ico.sizes };
    } else {
      const image = pixels(source, w, h);
      if (format === 'jpeg' && hasAlpha(image.data)) {
        flatten(image.data, rgbOf(settings.background));
        flattened = true;
      }
      if (format === 'gif') {
        const gif = await encodeGif(image, { dither: settings.dither });
        buffer = gif.buffer;
        extra = { colors: gif.colors };
      } else if (format === 'bmp') {
        buffer = encodeBmp(image);
      } else if (format === 'tiff') {
        buffer = await encodeTiff(image);
        preview = await png(canvasOf(image));
      } else {
        buffer = await ENCODERS[format](image, { quality: settings.quality, lossless: settings.lossless });
      }
    }
    source.close?.();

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
      resized: format !== 'ico' && (w !== srcWidth || h !== srcHeight),
      capped,
      flattened,
      preview,
      sourcePreview,
      ...extra,
      ms: performance.now() - started,
    }, [buffer]);
  } catch (err) {
    source?.close?.();
    self.postMessage({ type: 'failed', job, reason: 'encode', message: String(err?.message || err), sourcePreview });
  }
};
