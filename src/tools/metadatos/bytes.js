// Ayudas para leer y escribir bytes. Todo el editor trabaja con Uint8Array y,
// para los archivos grandes (audio, vídeo), con trozos del archivo (Blob.slice)
// en vez de leerlo entero.

export { crc32 } from '../images/zip.js';

export async function readBytes(blob, start = 0, end = blob.size) {
  return new Uint8Array(await blob.slice(start, end).arrayBuffer());
}

export function concat(parts) {
  let size = 0;
  for (const part of parts) size += part.length;
  const out = new Uint8Array(size);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

// Latin-1 exacto (TextDecoder('latin1') es en realidad Windows-1252).
export function latin1(u8, start = 0, end = u8.length) {
  let s = '';
  for (let i = start; i < end; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, Math.min(end, i + 8192)));
  return s;
}

const utf8Decoder = new TextDecoder('utf-8');
const utf8Strict = new TextDecoder('utf-8', { fatal: true });
export const utf8 = (u8) => utf8Decoder.decode(u8);

// UTF-8 si lo es; si no, Latin-1 (EXIF, IPTC y PNG antiguos).
export function text(u8) {
  try {
    return utf8Strict.decode(u8);
  } catch {
    return latin1(u8);
  }
}

export function utf16(u8, littleEndian) {
  return new TextDecoder(littleEndian ? 'utf-16le' : 'utf-16be').decode(u8);
}

const encoder = new TextEncoder();
export const toUtf8 = (s) => encoder.encode(s);

export function toLatin1(s) {
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    out[i] = c < 256 ? c : 0x3f; // '?'
  }
  return out;
}

export function toUtf16(s, littleEndian) {
  const out = new Uint8Array(s.length * 2);
  const view = new DataView(out.buffer);
  for (let i = 0; i < s.length; i++) view.setUint16(i * 2, s.charCodeAt(i), littleEndian);
  return out;
}

export const isLatin1 = (s) => !/[^\x00-\xff]/.test(s);
export const isAscii = (s) => !/[^\x00-\x7f]/.test(s);

export const u16be = (v) => Uint8Array.of((v >>> 8) & 255, v & 255);
export const u32be = (v) => Uint8Array.of((v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255);
export const u32le = (v) => Uint8Array.of(v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255);
export const readU16be = (u8, p) => (u8[p] << 8) | u8[p + 1];
export const readU32be = (u8, p) => ((u8[p] << 24) | (u8[p + 1] << 16) | (u8[p + 2] << 8) | u8[p + 3]) >>> 0;
export const readU32le = (u8, p) => (u8[p] | (u8[p + 1] << 8) | (u8[p + 2] << 16) | (u8[p + 3] << 24)) >>> 0;
export const readU24be = (u8, p) => (u8[p] << 16) | (u8[p + 1] << 8) | u8[p + 2];

// ¿Empieza u8 (en la posición at) por estos caracteres?
export function startsWith(u8, ascii, at = 0) {
  if (at + ascii.length > u8.length) return false;
  for (let i = 0; i < ascii.length; i++) if (u8[at + i] !== ascii.charCodeAt(i)) return false;
  return true;
}

// Posición de una secuencia de bytes (o texto ASCII), o -1.
export function indexOf(u8, needle, from = 0, to = u8.length) {
  const n = typeof needle === 'string' ? Uint8Array.from(needle, (c) => c.charCodeAt(0)) : needle;
  const first = n[0];
  const last = Math.min(to, u8.length) - n.length;
  for (let i = Math.max(0, from); i <= last; i++) {
    if (u8[i] !== first) continue;
    let j = 1;
    while (j < n.length && u8[i + j] === n[j]) j++;
    if (j === n.length) return i;
  }
  return -1;
}

export function lastIndexOf(u8, needle, from = u8.length) {
  const n = typeof needle === 'string' ? Uint8Array.from(needle, (c) => c.charCodeAt(0)) : needle;
  for (let i = Math.min(from, u8.length - n.length); i >= 0; i--) {
    let j = 0;
    while (j < n.length && u8[i + j] === n[j]) j++;
    if (j === n.length) return i;
  }
  return -1;
}

// Descomprime zlib ('deflate') o deflate sin cabecera ('deflate-raw'). Si al
// final sobra basura o falta el final (pasa en algunos PDF), se queda con lo que
// ya ha salido.
export async function inflate(u8, format = 'deflate') {
  const stream = new DecompressionStream(format);
  const writer = stream.writable.getWriter();
  writer.write(u8).catch(() => {});
  writer.close().catch(() => {});
  const reader = stream.readable.getReader();
  const parts = [];
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      parts.push(value);
    }
  } catch (err) {
    if (!parts.length) throw err;
  }
  return concat(parts);
}

// Bytes en hexadecimal ('a1b2...').
export const hex = (u8) => Array.from(u8, (b) => b.toString(16).padStart(2, '0')).join('');
