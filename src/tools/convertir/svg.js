// SVG → píxeles, en la página (los trabajadores no saben abrir SVG). Se le pone
// al SVG el tamaño final antes de dibujarlo: así sale nítido aunque se agrande
// y Firefox lo dibuja aunque el archivo no diga su tamaño.
// Una imagen <img> con un SVG no ejecuta scripts ni carga nada de fuera.

import { cap } from '../images/pixels.js';

const UNITS = { '': 1, px: 1, pt: 4 / 3, pc: 16, mm: 96 / 25.4, cm: 96 / 2.54, in: 96 };
const MAX_SIDE = 16384; // lo más que dejan los lienzos

function length(value) {
  const m = /^\s*([\d.]+(?:e[-+]?\d+)?)\s*(px|pt|pc|mm|cm|in)?\s*$/i.exec(value || '');
  if (!m) return 0;
  const n = parseFloat(m[1]) * UNITS[(m[2] || '').toLowerCase()];
  return Number.isFinite(n) && n > 0 ? n : 0;
}

// Su tamaño propio: width y height; si falta uno, el viewBox; si no, 300 × 150 (como el navegador).
function intrinsic(svg) {
  const box = (svg.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
  const hasBox = box.length === 4 && box.every(Number.isFinite) && box[2] > 0 && box[3] > 0;
  let w = length(svg.getAttribute('width'));
  let h = length(svg.getAttribute('height'));
  if (w && h) return { w, h, box: hasBox ? null : [0, 0, w, h] };
  if (hasBox) {
    if (w) h = (w * box[3]) / box[2];
    else if (h) w = (h * box[2]) / box[3];
    else [w, h] = [box[2], box[3]];
    return { w, h, box: null };
  }
  return { w: w || 300, h: h || 150, box: null };
}

// target(w, h) → { w, h }: el tamaño final a partir del propio.
export async function rasterSvg(file, target) {
  const doc = new DOMParser().parseFromString(await file.text(), 'image/svg+xml');
  const svg = doc.documentElement;
  if (svg.localName !== 'svg' || doc.querySelector('parsererror')) throw new Error('SVG no válido');
  const own = intrinsic(svg);
  const srcWidth = Math.max(1, Math.round(own.w));
  const srcHeight = Math.max(1, Math.round(own.h));
  const wanted = target(srcWidth, srcHeight);
  let { w, h } = cap(wanted.w, wanted.h);
  if (Math.max(w, h) > MAX_SIDE) {
    const k = MAX_SIDE / Math.max(w, h);
    w = Math.max(1, Math.round(w * k));
    h = Math.max(1, Math.round(h * k));
  }
  // Sin viewBox, el dibujo no se agrandaría con el tamaño: se le pone el suyo.
  if (own.box) svg.setAttribute('viewBox', own.box.join(' '));
  svg.setAttribute('width', String(w));
  svg.setAttribute('height', String(h));
  svg.setAttribute('preserveAspectRatio', svg.getAttribute('preserveAspectRatio') || 'xMidYMid meet');

  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(doc)], { type: 'image/svg+xml' }));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h).data;
    canvas.width = canvas.height = 0;
    return { buffer: data.buffer, width: w, height: h, srcWidth, srcHeight };
  } finally {
    URL.revokeObjectURL(url);
  }
}
