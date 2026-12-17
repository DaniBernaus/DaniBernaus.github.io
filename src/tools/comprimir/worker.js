// Trabajador de /tools/comprimir/: abre la imagen, la reduce si hace falta y la
// vuelve a guardar con el codificador elegido (los de Squoosh, en WebAssembly,
// vía jSquash). Cada codificador se carga solo la primera vez que se usa.

const MAX_PIXELS = 50e6; // más grandes se reducen: no caben en la memoria de un trabajador

const ENCODERS = {
  jpeg: async (image, quality) => (await import('@jsquash/jpeg/encode.js')).default(image, { quality }),
  webp: async (image, quality) => (await import('@jsquash/webp/encode.js')).default(image, { quality }),
  avif: async (image, quality) => (await import('@jsquash/avif/encode.js')).default(image, { quality: avifQuality(quality), speed: image.width * image.height > 8e6 ? 8 : 6 }),
  png: async (image) => (await import('@jsquash/oxipng/optimise.js')).default(image, { level: 2, optimiseAlpha: true }),
};
const MIME = { jpeg: 'image/jpeg', webp: 'image/webp', avif: 'image/avif', png: 'image/png' };
const EXT = { jpeg: 'jpg', webp: 'webp', avif: 'avif', png: 'png' };

// AVIF a calidad 50 se ve más o menos como JPG a 75: la barra va de 1 a 100 para todos.
function avifQuality(q) {
  return Math.round(q <= 75 ? (q * 50) / 75 : 50 + (q - 75) * 2);
}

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
    let { w, h } = limit(srcWidth, srcHeight, settings.maxSide);
    let capped = false;
    if (w * h > MAX_PIXELS) {
      const k = Math.sqrt(MAX_PIXELS / (w * h));
      w = Math.max(1, Math.floor(w * k));
      h = Math.max(1, Math.floor(h * k));
      capped = true;
    }
    const image = pixels(bitmap, w, h);
    bitmap.close();
    bitmap = null;

    const alpha = hasAlpha(image.data);
    const format = settings.format === 'original' ? source || (alpha ? 'png' : 'jpeg') : settings.format;
    const flattened = format === 'jpeg' && alpha;
    if (flattened) flatten(image.data);

    const buffer = await ENCODERS[format](image, settings.quality);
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

// Tamaño final con el lado más largo como mucho maxSide (0 = sin cambiar).
function limit(w, h, maxSide) {
  const side = Math.max(w, h);
  if (!maxSide || side <= maxSide) return { w, h };
  const k = maxSide / side;
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) };
}

// Píxeles de la imagen a w×h. Para reducir mucho se va a mitades (se ve mejor que de golpe).
function pixels(bitmap, w, h) {
  let src = bitmap;
  let sw = bitmap.width;
  let sh = bitmap.height;
  while (sw / 2 >= w && sh / 2 >= h) {
    const step = new OffscreenCanvas(Math.round(sw / 2), Math.round(sh / 2));
    draw(step.getContext('2d'), src, step.width, step.height);
    if (src !== bitmap) src.width = src.height = 0;
    src = step;
    sw = step.width;
    sh = step.height;
  }
  const canvas = new OffscreenCanvas(w, h);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  draw(ctx, src, w, h);
  if (src !== bitmap) src.width = src.height = 0;
  return ctx.getImageData(0, 0, w, h);
}

function draw(ctx, src, w, h) {
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0, w, h);
}

function hasAlpha(data) {
  for (let i = 3; i < data.length; i += 4) if (data[i] < 255) return true;
  return false;
}

// JPG no tiene transparencia: lo transparente se pone sobre blanco.
function flatten(data) {
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a === 255) continue;
    const k = a / 255;
    data[i] = Math.round(data[i] * k + 255 * (1 - k));
    data[i + 1] = Math.round(data[i + 1] * k + 255 * (1 - k));
    data[i + 2] = Math.round(data[i + 2] * k + 255 * (1 - k));
    data[i + 3] = 255;
  }
}
