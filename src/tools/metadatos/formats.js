// Mira qué es cada archivo (por sus primeros bytes, no por la extensión) y lo
// manda a su lector. Cada lector devuelve los datos para la página y una
// función write(cambios) que hace el archivo nuevo.
//
// cambios: { fields: { campo: texto } (solo los cambiados), gps: undefined (igual) /
// null (quitar) / { lat, lon }, cover: undefined / null / { data, mime },
// remove: Set(id de los datos que se quitan), strip: quitar todo }

import { readBytes, startsWith } from './bytes.js';
import { isJpeg, readJpeg } from './jpeg.js';
import { isPng, readPng } from './png.js';
import { isWebp, readWebp } from './webp.js';
import { isMp3, readMp3, AUDIO_FIELDS } from './id3.js';
import { isFlac, flacStart, readFlac } from './flac.js';
import { isMp4, mp4Brand, readMp4 } from './mp4.js';
import { isPdf, readPdf, PDF_FIELDS } from './pdf.js';
import { PHOTO_FIELDS } from './photo.js';

export const FIELDS = {
  photo: PHOTO_FIELDS,
  audio: AUDIO_FIELDS,
  video: ['title', 'artist', 'year', 'comment'],
  pdf: PDF_FIELDS,
};

// Fotos HEIF/AVIF: son MP4 por dentro, pero no se pueden editar aquí.
const STILL = new Set(['heic', 'heix', 'heim', 'heis', 'hevc', 'hevx', 'mif1', 'msf1', 'avif', 'avis']);

export class Unsupported extends Error {
  constructor(reason) {
    super(reason);
    this.reason = reason;
  }
}

export async function readFile(file) {
  const head = await readBytes(file, 0, Math.min(file.size, 1024));
  let meta;
  if (isJpeg(head)) meta = await readJpeg(file);
  else if (isPng(head)) meta = await readPng(file);
  else if (isWebp(head)) meta = await readWebp(file);
  else if (isFlac(head)) meta = await readFlac(file, 0);
  else if (startsWith(head, 'ID3') && (await flacStart(file, head)) > 0) meta = await readFlac(file, await flacStart(file, head));
  else if (isMp3(head, file.name)) meta = await readMp3(file);
  else if (isMp4(head)) {
    if (STILL.has(mp4Brand(head).trim())) throw new Unsupported('heic');
    meta = await readMp4(file);
  } else if (isPdf(head)) meta = await readPdf(file);
  else throw new Unsupported('format');
  meta.fieldKeys = FIELDS[meta.kind];
  meta.canCover = meta.kind === 'audio';
  meta.canGps = meta.kind === 'photo';
  meta.gps = meta.gps || null;
  meta.cover = meta.cover || null;
  meta.notes = meta.notes || [];
  return meta;
}
