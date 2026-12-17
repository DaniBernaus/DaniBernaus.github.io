// PNG: la imagen va en trozos ("chunks") y los metadatos en los suyos: textos
// (tEXt, zTXt, iTXt), EXIF (eXIf), XMP (un iTXt) y la fecha de modificación (tIME).

import { readBytes, concat, crc32, latin1, utf8, toLatin1, toUtf8, isLatin1, inflate, u32be, readU32be, readU16be, startsWith } from './bytes.js';
import { readPhoto, applyPhoto, inputToIso } from './photo.js';

const SIGNATURE = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10);
const XMP_KEY = 'XML:com.adobe.xmp';
// Trozos que se quedan al quitar todos los datos (además de los críticos: IHDR, PLTE, IDAT, IEND...).
const KEEP = new Set(['tRNS', 'gAMA', 'cHRM', 'sRGB', 'iCCP', 'sBIT', 'bKGD', 'pHYs', 'hIST', 'sPLT', 'acTL', 'fcTL', 'fdAT', 'cICP', 'mDCv', 'cLLI', 'oFFs', 'sCAL']);
const TEXT_LINK = { Title: 'title', Description: 'title', Author: 'author', Copyright: 'copyright', 'Creation Time': 'date' };

export const isPng = (head) => SIGNATURE.every((b, i) => head[i] === b);

function parseChunks(u8) {
  const chunks = [];
  let p = 8;
  while (p + 12 <= u8.length) {
    const length = readU32be(u8, p);
    const type = latin1(u8, p + 4, p + 8);
    if (!/^[A-Za-z]{4}$/.test(type) || p + 12 + length > u8.length) throw new Error('PNG dañado');
    chunks.push({ type, start: p, end: p + 12 + length, data: u8.subarray(p + 8, p + 8 + length) });
    p += 12 + length;
    if (type === 'IEND') break;
  }
  return chunks;
}

// Texto de un tEXt, zTXt o iTXt: { keyword, value } (o null si no se entiende).
async function readText(chunk) {
  const d = chunk.data;
  const z = d.indexOf(0);
  if (z < 1) return null;
  const keyword = latin1(d, 0, z);
  try {
    if (chunk.type === 'tEXt') return { keyword, value: latin1(d, z + 1) };
    if (chunk.type === 'zTXt') return { keyword, value: latin1(await inflate(d.subarray(z + 2))) };
    // iTXt: compresión, método, idioma\0, palabra traducida\0, texto UTF-8
    const compressed = d[z + 1] === 1;
    const lang = d.indexOf(0, z + 3);
    const translated = d.indexOf(0, lang + 1);
    if (lang < 0 || translated < 0) return null;
    const body = d.subarray(translated + 1);
    return { keyword, value: utf8(compressed ? await inflate(body) : body) };
  } catch {
    return null;
  }
}

function chunk(type, data) {
  const typeBytes = toLatin1(type);
  return concat([u32be(data.length), typeBytes, data, u32be(crc32(concat([typeBytes, data])))]);
}

function textChunk(keyword, value) {
  if (isLatin1(value)) return chunk('tEXt', concat([toLatin1(keyword), Uint8Array.of(0), toLatin1(value)]));
  return chunk('iTXt', concat([toLatin1(keyword), Uint8Array.of(0, 0, 0, 0, 0), toUtf8(value)]));
}

// 'Creation Time' puede venir en ISO o en el formato de los correos (RFC 1123).
function pngDate(s) {
  const iso = String(s).match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}T${iso[4] || '00'}:${iso[5] || '00'}:${iso[6] || '00'}`;
  const time = Date.parse(s);
  if (Number.isNaN(time)) return '';
  const d = new Date(time);
  const two = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}T${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`;
}

export async function readPng(file) {
  const u8 = await readBytes(file);
  const chunks = parseChunks(u8);
  const ihdr = chunks.find((c) => c.type === 'IHDR');
  if (!ihdr) throw new Error('PNG sin IHDR');
  const texts = [];
  let xmp = null;
  let exif = null;
  for (const c of chunks) {
    if (c.type === 'tEXt' || c.type === 'zTXt' || c.type === 'iTXt') {
      const t = await readText(c);
      if (t?.keyword === XMP_KEY && !xmp) {
        xmp = t.value;
        c.isXmp = true;
      } else texts.push({ chunk: c, keyword: t?.keyword || '?', value: t?.value ?? null });
    } else if (c.type === 'eXIf' && !exif) {
      exif = startsWith(c.data, 'Exif\0\0') ? c.data.subarray(6) : c.data;
      c.isExif = true;
    }
  }
  const state = readPhoto({ exif, xmp, irb: null });
  const textOf = (keyword) => texts.find((t) => t.keyword === keyword && t.value?.trim())?.value.trim() || '';
  const fields = {
    title: textOf('Title') || textOf('Description') || state.fields.title,
    author: textOf('Author') || state.fields.author,
    copyright: textOf('Copyright') || state.fields.copyright,
    date: pngDate(textOf('Creation Time')) || state.fields.date,
  };

  const entries = state.entries.slice();
  chunks.forEach((c, i) => {
    const id = `png:${i}`;
    const t = texts.find((x) => x.chunk === c);
    if (t) {
      const big = t.value == null || t.keyword.startsWith('Raw profile type') || t.value.length > 2000;
      entries.push({ id, group: 'PNG', key: t.keyword, value: big ? { size: c.data.length } : t.value, linked: TEXT_LINK[t.keyword] || null });
    } else if (c.type === 'tIME' && c.data.length === 7) {
      const d = c.data;
      const two = (n) => String(n).padStart(2, '0');
      entries.push({ id, group: 'PNG', key: 'tIME', value: `${readU16be(d, 0)}-${two(d[2])}-${two(d[3])} ${two(d[4])}:${two(d[5])}:${two(d[6])}` });
    } else if (/^[a-z]/.test(c.type) && !KEEP.has(c.type) && !c.isXmp && !c.isExif && !['tEXt', 'zTXt', 'iTXt', 'eXIf'].includes(c.type)) {
      entries.push({ id, group: 'PNG', key: c.type, value: { size: c.data.length } });
    }
  });

  const summary = state.summary.filter((s) => s.key !== 'taken' && s.key !== 'software');
  if (fields.date) summary.push({ key: 'taken', date: fields.date });
  const software = textOf('Software') || state.summary.find((s) => s.key === 'software')?.value;
  if (software) summary.push({ key: 'software', value: software });

  async function write(changes) {
    const r = applyPhoto(state, changes, { createExif: false, createXmp: false });
    const f = changes.fields;
    const has = (k) => Object.hasOwn(f, k);
    // Textos que se escriben de nuevo (y se quitan los de antes con esa palabra).
    const rewrite = new Map();
    if (has('title')) {
      rewrite.set('Title', f.title);
      if (texts.some((t) => t.keyword === 'Description')) rewrite.set('Description', f.title);
    }
    if (has('author')) rewrite.set('Author', f.author);
    if (has('copyright')) rewrite.set('Copyright', f.copyright);
    if (has('date')) rewrite.set('Creation Time', inputToIso(f.date));

    const fresh = [];
    if (!changes.strip) {
      if (r.exif && !chunks.some((c) => c.isExif)) fresh.push(chunk('eXIf', r.exif));
      if (typeof r.xmp === 'string' && !chunks.some((c) => c.isXmp)) fresh.push(textChunk(XMP_KEY, r.xmp));
      for (const [keyword, value] of rewrite) if (value) fresh.push(textChunk(keyword, value));
    } else if (r.exif) fresh.push(chunk('eXIf', r.exif)); // la orientación
    const out = [SIGNATURE];
    let inserted = !fresh.length;
    chunks.forEach((c, i) => {
      if (!inserted && (c.type === 'IDAT' || c.type === 'IEND')) {
        out.push(...fresh);
        inserted = true;
      }
      const raw = u8.subarray(c.start, c.end);
      const critical = /^[A-Z]/.test(c.type);
      if (changes.strip) {
        if (critical || KEEP.has(c.type)) out.push(raw);
        return;
      }
      if (changes.remove.has(`png:${i}`)) return;
      if (c.isExif) {
        if (r.exif === undefined) out.push(raw);
        else if (r.exif) out.push(chunk('eXIf', r.exif));
      } else if (c.isXmp) {
        if (r.xmp === undefined) out.push(raw);
        else if (r.xmp) out.push(textChunk(XMP_KEY, r.xmp));
      } else if (texts.some((t) => t.chunk === c && rewrite.has(t.keyword))) {
        // se vuelve a escribir delante de la imagen
      } else out.push(raw);
    });
    if (!inserted) out.push(...fresh);
    return new Blob(out, { type: 'image/png' });
  }

  return {
    format: 'png',
    label: 'PNG',
    kind: 'photo',
    width: readU32be(ihdr.data, 0),
    height: readU32be(ihdr.data, 4),
    ...state,
    fields,
    entries,
    summary,
    write,
  };
}

