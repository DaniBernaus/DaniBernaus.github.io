// Píxeles para los trabajadores de /tools/comprimir/ y /tools/convertir/:
// tamaño final, reducir con buena calidad, transparencia y fondo.

export const MAX_PIXELS = 50e6; // más grandes se reducen: no caben en la memoria de un trabajador

// Tamaño final con el lado más largo como mucho maxSide (0 = sin cambiar).
// Si grow es true también se agranda (los SVG no pierden calidad).
export function limit(w, h, maxSide, grow = false) {
  const side = Math.max(w, h);
  if (!maxSide || (side <= maxSide && !grow) || side === maxSide) return { w, h };
  const k = maxSide / side;
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) };
}

// Si no cabe en MAX_PIXELS, el tamaño más grande que sí cabe.
export function cap(w, h) {
  if (w * h <= MAX_PIXELS) return { w, h, capped: false };
  const k = Math.sqrt(MAX_PIXELS / (w * h));
  return { w: Math.max(1, Math.floor(w * k)), h: Math.max(1, Math.floor(h * k)), capped: true };
}

// Píxeles de la imagen (ImageBitmap o lienzo) a w×h. Para reducir mucho se va a
// mitades: se ve mejor que de golpe.
export function pixels(source, w, h) {
  const canvas = scaled(source, w, h);
  return canvas.getContext('2d').getImageData(0, 0, w, h);
}

// Lienzo con la imagen a w×h (mismo método que pixels).
export function scaled(source, w, h) {
  let src = source;
  let sw = source.width;
  let sh = source.height;
  while (sw / 2 >= w && sh / 2 >= h) {
    const step = new OffscreenCanvas(Math.round(sw / 2), Math.round(sh / 2));
    draw(step.getContext('2d'), src, 0, 0, step.width, step.height);
    if (src !== source) src.width = src.height = 0;
    src = step;
    sw = step.width;
    sh = step.height;
  }
  const canvas = new OffscreenCanvas(w, h);
  draw(canvas.getContext('2d', { willReadFrequently: true }), src, 0, 0, w, h);
  if (src !== source) src.width = src.height = 0;
  return canvas;
}

export function draw(ctx, src, x, y, w, h) {
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, x, y, w, h);
}

// Lienzo con los píxeles de una ImageData (para dibujarla en otro tamaño).
export function canvasOf(image) {
  const canvas = new OffscreenCanvas(image.width, image.height);
  canvas.getContext('2d').putImageData(image, 0, 0);
  return canvas;
}

export function hasAlpha(data) {
  for (let i = 3; i < data.length; i += 4) if (data[i] < 255) return true;
  return false;
}

// Para formatos sin transparencia: lo transparente se pone sobre el color dado.
export function flatten(data, [r, g, b] = [255, 255, 255]) {
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a === 255) continue;
    const k = a / 255;
    data[i] = Math.round(data[i] * k + r * (1 - k));
    data[i + 1] = Math.round(data[i + 1] * k + g * (1 - k));
    data[i + 2] = Math.round(data[i + 2] * k + b * (1 - k));
    data[i + 3] = 255;
  }
}

// '#rrggbb' → [r, g, b]
export function rgbOf(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return [255, 255, 255];
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
