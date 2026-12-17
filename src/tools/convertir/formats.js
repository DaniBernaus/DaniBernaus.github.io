// Formatos del trabajador de /tools/convertir/ que no son de Squoosh: GIF
// (gifenc), BMP e ICO (escritos aquí) y TIFF (UTIF.js para abrirlo y
// guardarlo, comprimido con Deflate). Todos devuelven un ArrayBuffer.

import { hasAlpha, scaled } from '../images/pixels.js';

// ---------------------------------------------------------------------------
// TIFF
// ---------------------------------------------------------------------------
export const isTiff = (head) =>
  (head[0] === 0x49 && head[1] === 0x49 && head[2] === 0x2a && head[3] === 0) ||
  (head[0] === 0x4d && head[1] === 0x4d && head[2] === 0 && head[3] === 0x2a);

const loadUtif = () => import('utif').then((m) => m.default || m);

// Lienzo con la imagen más grande del TIFF (algunos llevan también miniaturas).
export async function openTiff(file) {
  const UTIF = await loadUtif();
  const buffer = await file.arrayBuffer();
  const ifds = UTIF.decode(buffer);
  let best = null;
  for (const ifd of ifds) {
    const area = (ifd.t256?.[0] || 0) * (ifd.t257?.[0] || 0);
    if (area && (!best || area > best.area)) best = { ifd, area };
  }
  if (!best) throw new Error('TIFF sin imagen');
  UTIF.decodeImage(buffer, best.ifd, ifds);
  const { width, height } = best.ifd;
  const rgba = UTIF.toRGBA8(best.ifd);
  const canvas = new OffscreenCanvas(width, height);
  canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(rgba.buffer, rgba.byteOffset, width * height * 4), width, height), 0, 0);
  return canvas;
}

// RGB (o RGBA si hay transparencia), 8 bits, Deflate con predictor horizontal:
// lo abren Photoshop, GIMP, Windows y macOS.
export async function encodeTiff({ data, width, height }) {
  const [UTIF, pako] = await Promise.all([loadUtif(), import('pako').then((m) => m.default || m)]);
  const alpha = hasAlpha(data);
  const c = alpha ? 4 : 3;
  const raw = new Uint8Array(width * height * c);
  if (alpha) raw.set(data);
  else for (let s = 0, o = 0; s < data.length; s += 4) {
    raw[o++] = data[s];
    raw[o++] = data[s + 1];
    raw[o++] = data[s + 2];
  }
  // Predictor 2: cada muestra menos la de su izquierda (de derecha a izquierda para no pisar).
  const row = width * c;
  for (let y = 0; y < height; y++) {
    const start = y * row;
    for (let i = start + row - 1; i >= start + c; i--) raw[i] = (raw[i] - raw[i - c]) & 255;
  }
  const packed = pako.deflate(raw);

  UTIF.ttypes[317] ??= 3; // Predictor: UTIF.js no lo sabe escribir
  const ifd = {
    t256: [width],
    t257: [height],
    t258: new Array(c).fill(8),
    t259: [8], // Deflate (zlib)
    t262: [2], // RGB
    t273: [0], // dónde empiezan los datos (abajo)
    t277: [c],
    t278: [height],
    t279: [packed.length],
    t282: [72],
    t283: [72],
    t284: [1],
    t296: [2], // pulgadas
    t317: [2],
  };
  if (alpha) ifd.t338 = [2]; // transparencia sin premultiplicar
  let head = new Uint8Array(UTIF.encode([ifd]));
  ifd.t273 = [head.length + (head.length & 1)];
  head = new Uint8Array(UTIF.encode([ifd]));
  const out = new Uint8Array(ifd.t273[0] + packed.length);
  out.set(head);
  out.set(packed, ifd.t273[0]);
  return out.buffer;
}

// ---------------------------------------------------------------------------
// GIF: 256 colores como mucho; la transparencia es de sí o no.
// ---------------------------------------------------------------------------
export async function encodeGif({ data, width, height }, { dither }) {
  const { GIFEncoder, quantize, applyPalette } = await import('gifenc');
  const alpha = hasAlpha(data);
  // Los colores se eligen con los píxeles que se ven; el transparente va aparte.
  let colors = data;
  if (alpha) {
    let n = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i] >= 128) n++;
    colors = new Uint8Array(Math.max(n, 1) * 4);
    for (let s = 0, o = 0; s < data.length; s += 4) {
      if (data[s + 3] < 128) continue;
      colors[o++] = data[s];
      colors[o++] = data[s + 1];
      colors[o++] = data[s + 2];
      colors[o++] = 255;
    }
  }
  const palette = quantize(colors, alpha ? 255 : 256);
  const transparent = alpha ? palette.push([0, 0, 0]) - 1 : -1;

  let index;
  if (dither) index = ditherIndex(data, width, height, palette, transparent);
  else {
    index = applyPalette(data, alpha ? palette.slice(0, transparent) : palette);
    if (alpha) for (let i = 0; i < index.length; i++) if (data[i * 4 + 3] < 128) index[i] = transparent;
  }
  const gif = GIFEncoder();
  gif.writeFrame(index, width, height, { palette, transparent: alpha, transparentIndex: Math.max(transparent, 0) });
  gif.finish();
  return { buffer: gif.bytes().buffer, colors: palette.length - (alpha ? 1 : 0) };
}

// Floyd-Steinberg: el error de cada píxel se reparte entre sus vecinos, así las
// fotos no se ven a franjas. El color más cercano se recuerda por casillas
// RGB565 (como gifenc).
function ditherIndex(data, width, height, palette, transparent) {
  const count = transparent >= 0 ? transparent : palette.length;
  const pr = new Int32Array(count);
  const pg = new Int32Array(count);
  const pb = new Int32Array(count);
  palette.slice(0, count).forEach(([r, g, b], i) => {
    pr[i] = r;
    pg[i] = g;
    pb[i] = b;
  });
  const cache = new Int16Array(65536).fill(-1);
  const nearest = (r, g, b) => {
    const key = ((r >> 3) << 11) | ((g >> 2) << 5) | (b >> 3);
    let k = cache[key];
    if (k >= 0) return k;
    let best = Infinity;
    for (let i = 0; i < count; i++) {
      const dr = r - pr[i];
      const dg = g - pg[i];
      const db = b - pb[i];
      const d = dr * dr + dg * dg + db * db;
      if (d < best) {
        best = d;
        k = i;
      }
    }
    cache[key] = k;
    return k;
  };
  const clamp = (v) => (v < 0 ? 0 : v > 255 ? 255 : Math.round(v));
  const index = new Uint8Array(width * height);
  let cur = new Float32Array((width + 2) * 3);
  let next = new Float32Array((width + 2) * 3);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const o = i * 4;
      if (transparent >= 0 && data[o + 3] < 128) {
        index[i] = transparent;
        continue;
      }
      const e = (x + 1) * 3;
      const r = clamp(data[o] + cur[e]);
      const g = clamp(data[o + 1] + cur[e + 1]);
      const b = clamp(data[o + 2] + cur[e + 2]);
      const k = nearest(r, g, b);
      index[i] = k;
      const er = r - pr[k];
      const eg = g - pg[k];
      const eb = b - pb[k];
      cur[e + 3] += (er * 7) / 16;
      cur[e + 4] += (eg * 7) / 16;
      cur[e + 5] += (eb * 7) / 16;
      next[e - 3] += (er * 3) / 16;
      next[e - 2] += (eg * 3) / 16;
      next[e - 1] += (eb * 3) / 16;
      next[e] += (er * 5) / 16;
      next[e + 1] += (eg * 5) / 16;
      next[e + 2] += (eb * 5) / 16;
      next[e + 3] += er / 16;
      next[e + 4] += eg / 16;
      next[e + 5] += eb / 16;
    }
    [cur, next] = [next, cur];
    next.fill(0);
  }
  return index;
}

// ---------------------------------------------------------------------------
// BMP: 24 bits; con transparencia, 32 bits (cabecera BITMAPV4 con máscara alfa).
// ---------------------------------------------------------------------------
export function encodeBmp({ data, width, height }) {
  const alpha = hasAlpha(data);
  const bpp = alpha ? 4 : 3;
  const rowSize = Math.ceil((width * bpp) / 4) * 4;
  const header = alpha ? 108 : 40;
  const offset = 14 + header;
  const size = offset + rowSize * height;
  if (size > 0xffffffff) throw new Error('Demasiado grande para BMP');
  const buffer = new ArrayBuffer(size);
  const v = new DataView(buffer);
  const u = new Uint8Array(buffer);
  u[0] = 0x42; // 'BM'
  u[1] = 0x4d;
  v.setUint32(2, size, true);
  v.setUint32(10, offset, true);
  v.setUint32(14, header, true);
  v.setInt32(18, width, true);
  v.setInt32(22, height, true); // positivo: filas de abajo arriba
  v.setUint16(26, 1, true);
  v.setUint16(28, bpp * 8, true);
  v.setUint32(30, alpha ? 3 : 0, true); // BI_BITFIELDS : BI_RGB
  v.setUint32(34, rowSize * height, true);
  v.setInt32(38, 2835, true); // 72 ppp
  v.setInt32(42, 2835, true);
  if (alpha) {
    v.setUint32(54, 0x00ff0000, true);
    v.setUint32(58, 0x0000ff00, true);
    v.setUint32(62, 0x000000ff, true);
    v.setUint32(66, 0xff000000, true);
    v.setUint32(70, 0x73524742, true); // 'sRGB'
  }
  for (let y = 0; y < height; y++) {
    let o = offset + (height - 1 - y) * rowSize;
    for (let s = y * width * 4, end = s + width * 4; s < end; s += 4) {
      u[o++] = data[s + 2];
      u[o++] = data[s + 1];
      u[o++] = data[s];
      if (alpha) u[o++] = data[s + 3];
    }
  }
  return buffer;
}

// ---------------------------------------------------------------------------
// ICO: varios tamaños cuadrados en un archivo, cada uno en PNG a todo color
// (RGBA de 8 bits: Windows no abre los iconos con PNG de paleta, que es lo que
// haría el optimizador).
// ---------------------------------------------------------------------------
export const ICO_SIZES = [16, 24, 32, 48, 64, 128, 256];

export async function encodeIco(source) {
  const side = Math.max(source.width, source.height);
  let sizes = ICO_SIZES.filter((s) => s <= side);
  if (!sizes.length) sizes = [16];
  // Primero a 256 (o menos) con buena calidad; los pequeños salen de ahí.
  const top = sizes[sizes.length - 1];
  const k = top / side;
  const base = side > top ? scaled(source, Math.max(1, Math.round(source.width * k)), Math.max(1, Math.round(source.height * k))) : source;
  const pngs = [];
  for (const size of sizes) {
    const kk = size / Math.max(base.width, base.height);
    const w = Math.max(1, Math.round(base.width * kk));
    const h = Math.max(1, Math.round(base.height * kk));
    const square = new OffscreenCanvas(size, size);
    const ctx = square.getContext('2d');
    ctx.drawImage(w === base.width && h === base.height ? base : scaled(base, w, h), Math.floor((size - w) / 2), Math.floor((size - h) / 2));
    pngs.push(await (await square.convertToBlob({ type: 'image/png' })).arrayBuffer());
  }
  const total = 6 + 16 * sizes.length + pngs.reduce((sum, b) => sum + b.byteLength, 0);
  const out = new Uint8Array(total);
  const v = new DataView(out.buffer);
  v.setUint16(2, 1, true); // icono
  v.setUint16(4, sizes.length, true);
  let at = 6 + 16 * sizes.length;
  sizes.forEach((size, i) => {
    const e = 6 + 16 * i;
    out[e] = size >= 256 ? 0 : size;
    out[e + 1] = size >= 256 ? 0 : size;
    v.setUint16(e + 4, 1, true); // planos
    v.setUint16(e + 6, 32, true); // bits
    v.setUint32(e + 8, pngs[i].byteLength, true);
    v.setUint32(e + 12, at, true);
    out.set(new Uint8Array(pngs[i]), at);
    at += pngs[i].byteLength;
  });
  return { buffer: out.buffer, sizes, largest: pngs[pngs.length - 1] };
}
