// WebP: un archivo RIFF con trozos. Los metadatos van en "EXIF" y "XMP ", y el
// trozo "VP8X" dice cuáles hay. Una WebP sencilla (solo "VP8 " o "VP8L") necesita
// un VP8X para poder llevar metadatos.

import { readBytes, concat, latin1, toUtf8, u32le, readU32le, startsWith } from './bytes.js';
import { readPhoto, applyPhoto } from './photo.js';

const FLAG = { exif: 0x08, xmp: 0x04, alpha: 0x10 };

export const isWebp = (head) => startsWith(head, 'RIFF') && startsWith(head, 'WEBP', 8);

function parseChunks(u8) {
  const chunks = [];
  const end = Math.min(u8.length, 8 + readU32le(u8, 4));
  let p = 12;
  while (p + 8 <= end) {
    const type = latin1(u8, p, p + 4);
    const size = readU32le(u8, p + 4);
    if (p + 8 + size > u8.length) throw new Error('WebP dañada');
    chunks.push({ type, data: u8.subarray(p + 8, p + 8 + size), raw: u8.subarray(p, p + 8 + size + (size % 2)) });
    p += 8 + size + (size % 2);
  }
  return chunks;
}

const makeChunk = (type, data) => concat([toUtf8(type), u32le(data.length), data, new Uint8Array(data.length % 2)]);
const u24le = (u8, p) => u8[p] | (u8[p + 1] << 8) | (u8[p + 2] << 16);

// Tamaño y transparencia de la imagen.
function imageInfo(chunks) {
  const x = chunks.find((c) => c.type === 'VP8X');
  if (x) return { width: u24le(x.data, 4) + 1, height: u24le(x.data, 7) + 1, alpha: Boolean(x.data[0] & FLAG.alpha) };
  const lossless = chunks.find((c) => c.type === 'VP8L');
  if (lossless) {
    const bits = readU32le(lossless.data, 1);
    return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1, alpha: Boolean((bits >>> 28) & 1) };
  }
  const lossy = chunks.find((c) => c.type === 'VP8 ');
  if (lossy) {
    const d = lossy.data;
    return { width: (d[6] | (d[7] << 8)) & 0x3fff, height: (d[8] | (d[9] << 8)) & 0x3fff, alpha: chunks.some((c) => c.type === 'ALPH') };
  }
  throw new Error('WebP sin imagen');
}

export async function readWebp(file) {
  const u8 = await readBytes(file);
  const chunks = parseChunks(u8);
  const info = imageInfo(chunks);
  const exifChunk = chunks.find((c) => c.type === 'EXIF');
  const xmpChunk = chunks.find((c) => c.type === 'XMP ');
  const exif = exifChunk ? (startsWith(exifChunk.data, 'Exif\0\0') ? exifChunk.data.subarray(6) : exifChunk.data) : null;
  const state = readPhoto({ exif, xmp: xmpChunk?.data, irb: null });

  async function write(changes) {
    const r = applyPhoto(state, changes);
    const out = [];
    let hasExif = false;
    let hasXmp = false;
    for (const c of chunks) {
      if (c.type === 'EXIF') {
        if (c !== exifChunk) continue;
        if (r.exif === undefined) out.push(c.raw);
        else if (r.exif) out.push(makeChunk('EXIF', r.exif));
        hasExif = r.exif !== null;
      } else if (c.type === 'XMP ') {
        if (c !== xmpChunk) continue;
        if (r.xmp === undefined) out.push(c.raw);
        else if (r.xmp) out.push(makeChunk('XMP ', toUtf8(r.xmp)));
        hasXmp = r.xmp !== null;
      } else out.push(c.raw);
    }
    if (r.exif && !exifChunk) {
      out.push(makeChunk('EXIF', r.exif));
      hasExif = true;
    }
    if (typeof r.xmp === 'string' && r.xmp && !xmpChunk) {
      out.push(makeChunk('XMP ', toUtf8(r.xmp)));
      hasXmp = true;
    }
    // VP8X: se crea si hace falta y se ponen bien sus marcas.
    const xIndex = chunks.findIndex((c) => c.type === 'VP8X');
    if (xIndex >= 0) {
      const data = chunks[xIndex].data.slice();
      data[0] = (data[0] & ~(FLAG.exif | FLAG.xmp)) | (hasExif ? FLAG.exif : 0) | (hasXmp ? FLAG.xmp : 0);
      out[out.indexOf(chunks[xIndex].raw)] = makeChunk('VP8X', data);
    } else if (hasExif || hasXmp) {
      const data = new Uint8Array(10);
      data[0] = (info.alpha ? FLAG.alpha : 0) | (hasExif ? FLAG.exif : 0) | (hasXmp ? FLAG.xmp : 0);
      const w = info.width - 1;
      const h = info.height - 1;
      data.set([w & 255, (w >> 8) & 255, (w >> 16) & 255, h & 255, (h >> 8) & 255, (h >> 16) & 255], 4);
      out.unshift(makeChunk('VP8X', data));
    }
    const size = out.reduce((sum, part) => sum + part.length, 4);
    return new Blob([toUtf8('RIFF'), u32le(size), toUtf8('WEBP'), ...out], { type: 'image/webp' });
  }

  return { format: 'webp', label: 'WebP', kind: 'photo', width: info.width, height: info.height, ...state, write };
}
