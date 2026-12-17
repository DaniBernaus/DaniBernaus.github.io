// JPG: los metadatos van en bloques (segmentos APPn y COM) antes de la imagen.
// Se cambian o se quitan esos bloques; la imagen se copia tal cual, byte a byte.

import { readBytes, concat, startsWith, latin1, text, toUtf8, u16be } from './bytes.js';
import { readPhoto, applyPhoto } from './photo.js';

const XMP_ID = 'http://ns.adobe.com/xap/1.0/\0';
const XMP_EXT_ID = 'http://ns.adobe.com/xmp/extension/\0';
const IRB_ID = 'Photoshop 3.0\0';
const EXIF_HEAD = Uint8Array.of(0x45, 0x78, 0x69, 0x66, 0, 0); // 'Exif\0\0'
const MAX = 65533; // lo que cabe en un segmento

export const isJpeg = (head) => head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;

// Segmentos hasta el final de la imagen (EOI). Lo que haya después (otras
// imágenes del MPF, datos de Samsung...) es el "trailer".
function parseSegments(u8) {
  const segs = [];
  let p = 2;
  let end = u8.length;
  let width = 0;
  let height = 0;
  let scanning = false;
  while (p < u8.length) {
    if (u8[p] !== 0xff) {
      // Basura entre segmentos: se busca el siguiente marcador.
      while (p < u8.length && u8[p] !== 0xff) p++;
      continue;
    }
    const marker = u8[p + 1];
    if (marker === 0xff) {
      p++;
      continue;
    }
    if (marker === 0xd9) {
      end = p + 2;
      segs.push({ marker, start: p, end, kind: 'keep' });
      break;
    }
    if ((marker >= 0xd0 && marker <= 0xd7) || marker === 0x01 || marker === 0xd8) {
      segs.push({ marker, start: p, end: p + 2, kind: 'keep' });
      p += 2;
      continue;
    }
    const length = (u8[p + 2] << 8) | u8[p + 3];
    if (length < 2 || p + 2 + length > u8.length) throw new Error('JPG dañado');
    const seg = { marker, start: p, end: p + 2 + length, data: u8.subarray(p + 4, p + 2 + length) };
    seg.kind = scanning ? 'keep' : classify(seg);
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc && !width) {
      height = (seg.data[1] << 8) | seg.data[2];
      width = (seg.data[3] << 8) | seg.data[4];
    }
    p = seg.end;
    if (marker === 0xda) {
      // Datos de la imagen hasta el siguiente marcador (sin contar FF00 ni RSTn).
      scanning = true;
      let q = p;
      while (q < u8.length - 1 && !(u8[q] === 0xff && u8[q + 1] !== 0 && u8[q + 1] !== 0xff && !(u8[q + 1] >= 0xd0 && u8[q + 1] <= 0xd7))) q++;
      if (q >= u8.length - 1) q = u8.length;
      seg.end = q;
      p = q;
    }
    segs.push(seg);
  }
  return { segs, end: Math.min(end, u8.length), width, height };
}

function classify({ marker, data }) {
  if (marker === 0xe1 && startsWith(data, 'Exif\0')) return 'exif';
  if (marker === 0xe1 && startsWith(data, XMP_ID)) return 'xmp';
  if (marker === 0xe1 && startsWith(data, XMP_EXT_ID)) return 'xmpExt';
  if (marker === 0xed && startsWith(data, IRB_ID)) return 'irb';
  if (marker === 0xe0 && startsWith(data, 'JFIF\0')) return 'keep';
  if (marker === 0xe2 && startsWith(data, 'ICC_PROFILE\0')) return 'keep';
  if (marker === 0xee && startsWith(data, 'Adobe')) return 'keep'; // hace falta para los colores
  if (marker === 0xe2 && startsWith(data, 'MPF\0')) return 'mpf';
  if (marker === 0xfe) return 'comment';
  if (marker >= 0xe0 && marker <= 0xef) return 'other';
  return 'keep';
}

function segment(marker, payload) {
  if (payload.length > MAX) throw new Error('Los datos no caben en el JPG');
  return concat([Uint8Array.of(0xff, marker), u16be(payload.length + 2), payload]);
}

// Nombre de un bloque APPn desconocido: 'APP12 Ducky'.
function appName(seg) {
  const id = latin1(seg.data.subarray(0, Math.min(32, seg.data.length))).split('\0')[0];
  const clean = /^[\x20-\x7e]{2,}$/.test(id) ? ` ${id}` : '';
  return `APP${seg.marker - 0xe0}${clean}`;
}

export async function readJpeg(file) {
  const u8 = await readBytes(file);
  const { segs, end, width, height } = parseSegments(u8);
  const exifSeg = segs.find((s) => s.kind === 'exif');
  const xmpSeg = segs.find((s) => s.kind === 'xmp');
  const irbSegs = segs.filter((s) => s.kind === 'irb');
  const state = readPhoto({
    exif: exifSeg?.data.subarray(6),
    xmp: xmpSeg?.data.subarray(XMP_ID.length),
    irb: irbSegs.length ? concat(irbSegs.map((s) => s.data.subarray(IRB_ID.length))) : null,
  });

  const entries = state.entries.slice();
  segs.forEach((s, i) => {
    const id = `jpeg:${i}`;
    if (s.kind === 'comment') entries.push({ id, group: 'JPEG', key: 'Comment', value: text(s.data).replace(/\0+$/, '') });
    else if (s.kind === 'other') entries.push({ id, group: 'JPEG', key: appName(s), value: { size: s.data.length } });
    else if (s.kind === 'xmpExt') entries.push({ id, group: 'XMP', key: 'ExtendedXMP', value: { size: s.data.length } });
    else if (s.kind === 'mpf') entries.push({ id, group: 'JPEG', key: 'MPF (Multi-Picture)', value: { size: s.data.length } });
  });
  if (end < u8.length) entries.push({ id: 'jpeg:trailer', group: 'JPEG', key: 'Trailer', value: { size: u8.length - end } });

  async function write(changes) {
    const r = applyPhoto(state, changes);
    const removed = changes.remove;
    const dropTrailer = changes.strip || removed.has('jpeg:trailer') || segs.some((s, i) => s.kind === 'mpf' && removed.has(`jpeg:${i}`));
    const out = [u8.subarray(0, 2)];
    // Lo nuevo: el EXIF justo detrás de JFIF (APP0), como hacen las cámaras;
    // el XMP y el IPTC detrás de los APP0/APP1 que ya hay.
    const freshExif = r.exif && !exifSeg ? [segment(0xe1, concat([EXIF_HEAD, r.exif]))] : [];
    const freshRest = [];
    if (typeof r.xmp === 'string' && !xmpSeg) freshRest.push(segment(0xe1, concat([toUtf8(XMP_ID), toUtf8(r.xmp)])));
    if (r.irb && !irbSegs.length) freshRest.push(...irbSegments(r.irb));
    let exifIn = !freshExif.length;
    let restIn = !freshRest.length;
    segs.forEach((s, i) => {
      if (!exifIn && s.marker !== 0xe0) {
        out.push(...freshExif);
        exifIn = true;
      }
      if (!restIn && s.marker !== 0xe0 && s.marker !== 0xe1) {
        out.push(...freshRest);
        restIn = true;
      }
      const raw = u8.subarray(s.start, s.end);
      switch (s.kind) {
        case 'exif':
          if (s !== exifSeg) {
            if (!changes.strip) out.push(raw);
          } else if (r.exif === undefined) out.push(raw);
          else if (r.exif) out.push(segment(0xe1, concat([EXIF_HEAD, r.exif])));
          break;
        case 'xmp':
          if (s !== xmpSeg) {
            if (!changes.strip) out.push(raw);
          } else if (r.xmp === undefined) out.push(raw);
          else if (r.xmp) out.push(segment(0xe1, concat([toUtf8(XMP_ID), toUtf8(r.xmp)])));
          break;
        case 'xmpExt':
          if (!changes.strip && r.xmp !== null && !removed.has(`jpeg:${i}`)) out.push(raw);
          break;
        case 'irb':
          if (r.irb === undefined) out.push(raw);
          else if (r.irb && s === irbSegs[0]) out.push(...irbSegments(r.irb));
          break;
        case 'comment':
        case 'other':
        case 'mpf':
          if (!changes.strip && !removed.has(`jpeg:${i}`)) out.push(raw);
          break;
        default:
          out.push(raw);
      }
    });
    if (!exifIn) out.push(...freshExif);
    if (!restIn) out.push(...freshRest);
    if (!dropTrailer && end < u8.length) out.push(u8.subarray(end));
    return new Blob(out, { type: 'image/jpeg' });
  }

  return {
    format: 'jpeg',
    label: 'JPG',
    kind: 'photo',
    // Tamaño tal como se ve: con la orientación 5 a 8 la foto se enseña girada.
    width: state.orientation >= 5 && state.orientation <= 8 ? height : width,
    height: state.orientation >= 5 && state.orientation <= 8 ? width : height,
    ...state,
    entries,
    write,
  };
}

// El bloque de Photoshop puede ocupar varios segmentos APP13.
function irbSegments(irb) {
  const head = toUtf8(IRB_ID);
  const room = MAX - head.length;
  const out = [];
  for (let i = 0; i < irb.length; i += room) out.push(segment(0xed, concat([head, irb.subarray(i, i + room)])));
  return out;
}
