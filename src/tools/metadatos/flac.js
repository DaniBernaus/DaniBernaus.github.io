// FLAC: bloques de metadatos antes del sonido. Las etiquetas van en el bloque de
// comentarios Vorbis ("TITLE=...") y las imágenes en bloques PICTURE.

import { readBytes, concat, latin1, utf8, toUtf8, toLatin1, startsWith, u32be, u32le, readU32be, readU32le, readU24be } from './bytes.js';
import { genreName, describeTag } from './id3.js';

const TYPE = { STREAMINFO: 0, PADDING: 1, APPLICATION: 2, SEEKTABLE: 3, VORBIS: 4, CUESHEET: 5, PICTURE: 6 };
const KEEP_ON_STRIP = new Set([TYPE.STREAMINFO, TYPE.SEEKTABLE, TYPE.CUESHEET]);

// Campo → claves Vorbis que le corresponden (la primera es la que se escribe).
const KEYS = {
  title: ['TITLE'], artist: ['ARTIST'], album: ['ALBUM'], albumArtist: ['ALBUMARTIST', 'ALBUM ARTIST'], year: ['DATE', 'YEAR'],
  track: ['TRACKNUMBER', 'TRACKTOTAL', 'TOTALTRACKS'], disc: ['DISCNUMBER', 'DISCTOTAL', 'TOTALDISCS'], genre: ['GENRE'],
  composer: ['COMPOSER'], comment: ['COMMENT', 'DESCRIPTION'],
};
const LINK = Object.fromEntries(Object.entries(KEYS).flatMap(([field, keys]) => keys.map((k) => [k, field])));
// Campos que pueden tener varios valores (una línea por valor; en el formulario van separados por ' / ').
const MULTI = new Set(['artist', 'albumArtist', 'genre', 'composer']);

export const isFlac = (head) => startsWith(head, 'fLaC');

// Salta una etiqueta ID3v2 al principio (algunos programas la ponen también en FLAC).
export async function flacStart(file, head) {
  if (!startsWith(head, 'ID3')) return 0;
  const size = ((head[6] & 0x7f) << 21) | ((head[7] & 0x7f) << 14) | ((head[8] & 0x7f) << 7) | (head[9] & 0x7f);
  const at = 10 + size + (head[5] & 0x10 ? 10 : 0);
  return startsWith(await readBytes(file, at, at + 4), 'fLaC') ? at : -1;
}

function readComments(data) {
  let p = 0;
  const vendorLength = readU32le(data, p);
  const vendor = utf8(data.subarray(4, 4 + vendorLength));
  p = 4 + vendorLength;
  const count = readU32le(data, p);
  p += 4;
  const list = [];
  for (let i = 0; i < count && p + 4 <= data.length; i++) {
    const length = readU32le(data, p);
    const s = utf8(data.subarray(p + 4, p + 4 + length));
    const eq = s.indexOf('=');
    if (eq > 0) list.push({ key: s.slice(0, eq).toUpperCase(), value: s.slice(eq + 1) });
    p += 4 + length;
  }
  return { vendor, list };
}

function buildComments(vendor, list) {
  const v = toUtf8(vendor);
  const parts = [u32le(v.length), v, u32le(list.length)];
  for (const { key, value } of list) {
    const bytes = toUtf8(`${key}=${value}`);
    parts.push(u32le(bytes.length), bytes);
  }
  return concat(parts);
}

function readPictureBlock(d) {
  let p = 0;
  const type = readU32be(d, p);
  const mimeLength = readU32be(d, p + 4);
  const mime = latin1(d, p + 8, p + 8 + mimeLength);
  p += 8 + mimeLength;
  const descLength = readU32be(d, p);
  const desc = utf8(d.subarray(p + 4, p + 4 + descLength));
  p += 4 + descLength + 16;
  const length = readU32be(d, p);
  return { type, mime, desc, data: d.subarray(p + 4, p + 4 + length) };
}

export function pictureBlock({ data, mime, width = 0, height = 0 }) {
  const m = toLatin1(mime);
  return concat([u32be(3), u32be(m.length), m, u32be(0), u32be(width), u32be(height), u32be(24), u32be(0), u32be(data.length), data]);
}

const block = (type, data, last) => {
  if (data.length >= 1 << 24) throw new Error('Bloque FLAC demasiado grande');
  return concat([Uint8Array.of((last ? 0x80 : 0) | type, (data.length >>> 16) & 255, (data.length >>> 8) & 255, data.length & 255), data]);
};

export async function readFlac(file, start = 0) {
  const blocks = [];
  let p = start + 4;
  for (;;) {
    const h = await readBytes(file, p, p + 4);
    if (h.length < 4) throw new Error('FLAC dañado');
    const type = h[0] & 0x7f;
    const length = readU24be(h, 1);
    const data = await readBytes(file, p + 4, p + 4 + length);
    if (data.length < length) throw new Error('FLAC dañado');
    blocks.push({ type, data });
    p += 4 + length;
    if (h[0] & 0x80) break;
    if (blocks.length > 1000) throw new Error('FLAC dañado');
  }
  if (blocks[0]?.type !== TYPE.STREAMINFO) throw new Error('FLAC sin STREAMINFO');
  const audioStart = p;

  const vorbisBlock = blocks.find((b) => b.type === TYPE.VORBIS);
  const comments = vorbisBlock ? readComments(vorbisBlock.data) : { vendor: 'reference libFLAC', list: [] };
  const pictures = blocks.filter((b) => b.type === TYPE.PICTURE).map((b) => ({ block: b, ...readPictureBlock(b.data) }));
  const get = (k) => comments.list.filter((c) => c.key === k && c.value.trim()).map((c) => c.value.trim()).join(' / ');
  const withTotal = (n, ...totals) => {
    const total = totals.map(get).find(Boolean);
    return n && total && !n.includes('/') ? `${n}/${total}` : n;
  };
  const fields = {
    title: get('TITLE'),
    artist: get('ARTIST'),
    album: get('ALBUM'),
    albumArtist: get('ALBUMARTIST') || get('ALBUM ARTIST'),
    year: get('DATE') || get('YEAR'),
    track: withTotal(get('TRACKNUMBER'), 'TRACKTOTAL', 'TOTALTRACKS'),
    disc: withTotal(get('DISCNUMBER'), 'DISCTOTAL', 'TOTALDISCS'),
    genre: get('GENRE').split(' / ').map(genreName).join(' / '),
    composer: get('COMPOSER'),
    comment: get('COMMENT') || get('DESCRIPTION'),
  };
  const coverPicture = pictures.find((x) => x.type === 3) || pictures[0] || null;
  const cover = coverPicture ? { data: coverPicture.data, mime: coverPicture.mime || 'image/jpeg' } : null;
  const info = blocks[0].data;
  const sampleRate = (info[10] << 12) | (info[11] << 4) | (info[12] >> 4);
  const samples = ((info[13] & 0x0f) * 2 ** 32) + readU32be(info, 14);

  const entries = [];
  // Etiqueta ID3 delante del FLAC: casi ningún programa la lee, pero se ve y se puede quitar.
  if (start) {
    const tag = await describeTag(await readBytes(file, 0, start));
    entries.push({ id: 'flac:id3', group: tag.label, key: tag.label, value: tag.text || { size: start } });
  }
  if (vorbisBlock) entries.push({ id: 'flac:vendor', group: 'Vorbis', key: 'Vendor', value: comments.vendor, fixed: true });
  comments.list.forEach((c, i) => {
    entries.push({ id: `vc:${i}`, group: 'Vorbis', key: c.key, value: c.value.length > 500 ? `${c.value.slice(0, 500)}…` : c.value, linked: LINK[c.key] || null });
  });
  pictures.forEach((pic, i) => {
    entries.push({ id: `pic:${i}`, group: 'FLAC', key: `PICTURE (${pic.type})`, value: { size: pic.data.length, image: pic.data }, linked: pic === coverPicture ? 'cover' : null });
  });
  blocks.forEach((b, i) => {
    if (b.type === TYPE.APPLICATION) entries.push({ id: `app:${i}`, group: 'FLAC', key: `APPLICATION ${latin1(b.data, 0, 4)}`, value: { size: b.data.length } });
  });

  async function write(changes) {
    const f = changes.fields;
    const has = (k) => Object.hasOwn(f, k);
    const out = [];
    if (changes.strip) {
      blocks.filter((b) => KEEP_ON_STRIP.has(b.type)).forEach((b) => out.push(b));
    } else {
      // Lo nuevo de cada campo cambiado va donde estaba lo viejo (o al final).
      const fresh = {};
      for (const [field, keys] of Object.entries(KEYS)) {
        if (!has(field)) continue;
        let pairs;
        if (field === 'track' || field === 'disc') {
          const [n, total] = f[field].split('/').map((s) => s.trim());
          pairs = [[keys[0], n], [keys[1], total]];
        } else if (MULTI.has(field)) pairs = f[field].split(' / ').map((v) => [keys[0], v.trim()]);
        else pairs = [[keys[0], f[field]]];
        fresh[field] = pairs.filter(([, value]) => value).map(([key, value]) => ({ key, value }));
      }
      const list = [];
      const placed = new Set();
      comments.list.forEach((c, i) => {
        const field = LINK[c.key];
        if (field && has(field)) {
          if (!placed.has(field)) list.push(...fresh[field]);
          placed.add(field);
        } else if (!changes.remove.has(`vc:${i}`)) list.push(c);
      });
      for (const [field, items] of Object.entries(fresh)) if (!placed.has(field)) list.push(...items);
      let pictureDone = false;
      blocks.forEach((b, i) => {
        if (b.type === TYPE.PADDING) return;
        if (b.type === TYPE.VORBIS) {
          out.push({ type: TYPE.VORBIS, data: buildComments(comments.vendor, list) });
          return;
        }
        if (b.type === TYPE.PICTURE) {
          const index = pictures.findIndex((x) => x.block === b);
          const pic = pictures[index];
          if (changes.remove.has(`pic:${index}`)) return;
          if (changes.cover !== undefined && (pic === coverPicture || pic.type === 3)) {
            if (changes.cover && !pictureDone) out.push({ type: TYPE.PICTURE, data: pictureBlock(changes.cover) });
            pictureDone = true;
            return;
          }
        }
        if (b.type === TYPE.APPLICATION && changes.remove.has(`app:${i}`)) return;
        out.push(b);
      });
      if (!vorbisBlock && list.length) out.splice(1, 0, { type: TYPE.VORBIS, data: buildComments(comments.vendor, list) });
      if (changes.cover && !pictureDone) out.push({ type: TYPE.PICTURE, data: pictureBlock(changes.cover) });
      // Un poco de relleno, para que otros programas puedan cambiar las etiquetas sin reescribir todo.
      const padding = blocks.find((b) => b.type === TYPE.PADDING);
      out.push({ type: TYPE.PADDING, data: new Uint8Array(padding ? Math.min(padding.data.length, 65536) : 4096) });
    }
    const head = [];
    if (start && !changes.strip && !changes.remove.has('flac:id3')) head.push(await readBytes(file, 0, start)); // la etiqueta ID3 del principio
    head.push(toLatin1('fLaC'));
    out.forEach((b, i) => head.push(block(b.type, b.data, i === out.length - 1)));
    return new Blob([...head, file.slice(audioStart)], { type: 'audio/flac' });
  }

  return {
    format: 'flac',
    label: 'FLAC',
    kind: 'audio',
    tagLabel: vorbisBlock ? 'Vorbis' : '',
    fields,
    cover,
    entries,
    duration: sampleRate ? samples / sampleRate : 0,
    summary: [],
    notes: [],
    write,
  };
}
