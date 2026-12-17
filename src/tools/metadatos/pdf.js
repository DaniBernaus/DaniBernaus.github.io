// PDF: la información del documento (el diccionario /Info) y su XMP (/Metadata).
// Los cambios se añaden al final del archivo (una "actualización incremental",
// como hace Acrobat): las páginas no se tocan. Los datos antiguos se borran en
// su sitio con espacios del mismo tamaño (así no se mueve nada), salvo si el PDF
// está firmado (se rompería la firma) o si están dentro de bloques comprimidos.

import { readBytes, concat, latin1, utf8, utf16, toLatin1, toUtf8, toUtf16, inflate, indexOf, lastIndexOf, startsWith, hex } from './bytes.js';
import { NS, parseXmp, xmpGet, xmpSet, xmpRemove, xmpSerialize, xmpClone, xmpList, xmpHas, xmpDateToInput } from './xmp.js';

export const PDF_FIELDS = ['title', 'author', 'subject', 'keywords', 'creator', 'producer', 'created', 'modified'];
const INFO_KEY = { title: 'Title', author: 'Author', subject: 'Subject', keywords: 'Keywords', creator: 'Creator', producer: 'Producer', created: 'CreationDate', modified: 'ModDate' };
const INFO_LINK = Object.fromEntries(Object.entries(INFO_KEY).map(([field, key]) => [key, field]));
const XMP_MAP = {
  title: [NS.dc, 'title', 'alt'], author: [NS.dc, 'creator', 'seq'], subject: [NS.dc, 'description', 'alt'], keywords: [NS.pdf, 'Keywords', 'text'],
  creator: [NS.xmp, 'CreatorTool', 'text'], producer: [NS.pdf, 'Producer', 'text'], created: [NS.xmp, 'CreateDate', 'date'], modified: [NS.xmp, 'ModifyDate', 'date'],
};
const XMP_LINK = Object.fromEntries(Object.entries(XMP_MAP).map(([field, [ns, local]]) => [`${ns}|${local}`, field]));
XMP_LINK[`${NS.dc}|subject`] = 'keywords';
XMP_LINK[`${NS.xmp}|MetadataDate`] = 'modified';
// Al quitarlo todo, la identificación PDF/A y PDF/UA se queda (no dice nada de nadie).
const KEEP_NS = new Set(['http://www.aiim.org/pdfa/ns/id/', 'http://www.aiim.org/pdfua/ns/id/']);

export const isPdf = (head) => indexOf(head, '%PDF-') >= 0;

// ---------------------------------------------------------------------------
// Leer objetos
// ---------------------------------------------------------------------------
const isWs = (c) => c === 0 || c === 9 || c === 10 || c === 12 || c === 13 || c === 32;
const isDelim = (c) => c === 0x28 || c === 0x29 || c === 0x3c || c === 0x3e || c === 0x5b || c === 0x5d || c === 0x7b || c === 0x7d || c === 0x2f || c === 0x25;
const isDigit = (c) => c >= 0x30 && c <= 0x39;

// Valores: números, true/false/null, { name }, { str (bytes), start, end },
// { dict (Map), start, end }, arrays, { ref, gen } y { kw } (palabras sueltas).
class Parser {
  constructor(u8, pos = 0) {
    this.u8 = u8;
    this.pos = pos;
  }

  skip() {
    const { u8 } = this;
    for (;;) {
      while (this.pos < u8.length && isWs(u8[this.pos])) this.pos++;
      if (u8[this.pos] !== 0x25) return;
      while (this.pos < u8.length && u8[this.pos] !== 10 && u8[this.pos] !== 13) this.pos++;
    }
  }

  word() {
    const start = this.pos;
    while (this.pos < this.u8.length && !isWs(this.u8[this.pos]) && !isDelim(this.u8[this.pos])) this.pos++;
    if (this.pos === start) this.pos++;
    return latin1(this.u8, start, this.pos);
  }

  value(depth = 0) {
    if (depth > 100) throw new Error('PDF: demasiado anidado');
    this.skip();
    const { u8 } = this;
    const c = u8[this.pos];
    if (c === undefined) throw new Error('PDF: se acaba antes de tiempo');
    if (c === 0x2f) return this.name();
    if (c === 0x28) return this.literal();
    if (c === 0x3c) return u8[this.pos + 1] === 0x3c ? this.dict(depth) : this.hexString();
    if (c === 0x5b) {
      this.pos++;
      const list = [];
      for (;;) {
        this.skip();
        if (u8[this.pos] === 0x5d) {
          this.pos++;
          return list;
        }
        if (this.pos >= u8.length) throw new Error('PDF: lista sin cerrar');
        list.push(this.value(depth + 1));
      }
    }
    const start = this.pos;
    const word = this.word();
    if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(word)) {
      if (/^\d+$/.test(word)) {
        const save = this.pos;
        this.skip();
        if (isDigit(u8[this.pos])) {
          const gen = this.word();
          this.skip();
          if (/^\d+$/.test(gen) && u8[this.pos] === 0x52 && (this.pos + 1 >= u8.length || isWs(u8[this.pos + 1]) || isDelim(u8[this.pos + 1]))) {
            this.pos++;
            return { ref: Number(word), gen: Number(gen) };
          }
        }
        this.pos = save;
      }
      return Number(word);
    }
    if (word === 'true') return true;
    if (word === 'false') return false;
    if (word === 'null') return null;
    return { kw: word, start };
  }

  name() {
    const start = ++this.pos;
    while (this.pos < this.u8.length && !isWs(this.u8[this.pos]) && !isDelim(this.u8[this.pos])) this.pos++;
    return { name: latin1(this.u8, start, this.pos).replace(/#([0-9a-f]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))) };
  }

  literal() {
    const { u8 } = this;
    const start = this.pos++;
    const out = [];
    let depth = 1;
    while (this.pos < u8.length) {
      let c = u8[this.pos++];
      if (c === 0x5c) {
        c = u8[this.pos++];
        const esc = { 0x6e: 10, 0x72: 13, 0x74: 9, 0x62: 8, 0x66: 12, 0x28: 0x28, 0x29: 0x29, 0x5c: 0x5c }[c];
        if (esc !== undefined) out.push(esc);
        else if (c >= 0x30 && c <= 0x37) {
          let n = c - 0x30;
          for (let i = 0; i < 2 && u8[this.pos] >= 0x30 && u8[this.pos] <= 0x37; i++) n = n * 8 + (u8[this.pos++] - 0x30);
          out.push(n & 255);
        } else if (c === 13) {
          if (u8[this.pos] === 10) this.pos++;
        } else if (c !== 10) out.push(c);
        continue;
      }
      if (c === 0x28) depth++;
      if (c === 0x29 && --depth === 0) break;
      if (c === 13) {
        if (u8[this.pos] === 10) this.pos++;
        c = 10;
      }
      out.push(c);
    }
    return { str: Uint8Array.from(out), start, end: this.pos };
  }

  hexString() {
    const { u8 } = this;
    const start = this.pos++;
    let digits = '';
    while (this.pos < u8.length && u8[this.pos] !== 0x3e) {
      const c = u8[this.pos++];
      if (!isWs(c)) digits += String.fromCharCode(c);
    }
    this.pos++;
    if (digits.length % 2) digits += '0';
    const str = new Uint8Array(digits.length / 2);
    for (let i = 0; i < str.length; i++) str[i] = parseInt(digits.substr(i * 2, 2), 16) || 0;
    return { str, start, end: this.pos };
  }

  dict(depth) {
    const { u8 } = this;
    const start = this.pos;
    this.pos += 2;
    const map = new Map();
    for (;;) {
      this.skip();
      if (u8[this.pos] === 0x3e && u8[this.pos + 1] === 0x3e) {
        this.pos += 2;
        return { dict: map, start, end: this.pos };
      }
      if (this.pos >= u8.length) throw new Error('PDF: diccionario sin cerrar');
      const key = this.value(depth + 1);
      if (key?.name === undefined) continue;
      map.set(key.name, this.value(depth + 1));
    }
  }
}

function objectAt(pdf, offset, bytes = pdf.u8) {
  const p = new Parser(bytes, offset);
  const num = p.value();
  const gen = p.value();
  const kw = p.value();
  if (typeof num !== 'number' || typeof gen !== 'number' || kw?.kw !== 'obj') throw new Error('PDF: no hay un objeto ahí');
  const value = p.value();
  p.skip();
  let stream = null;
  if (value?.dict && startsWith(bytes, 'stream', p.pos)) {
    let s = p.pos + 6;
    if (bytes[s] === 13 && bytes[s + 1] === 10) s += 2;
    else if (bytes[s] === 10 || bytes[s] === 13) s++;
    let length = value.dict.get('Length');
    if (length?.ref != null) {
      const e = pdf.entries?.get(length.ref);
      try {
        length = e?.type === 1 ? objectAt(pdf, e.offset).value : null;
      } catch {
        length = null;
      }
    }
    let e = Number.isInteger(length) && length >= 0 ? s + length : -1;
    if (e < 0 || e > bytes.length || !followedBy(bytes, e, 'endstream')) {
      const found = indexOf(bytes, 'endstream', s);
      if (found < 0) throw new Error('PDF: stream sin final');
      e = found;
      if (bytes[e - 1] === 10) e--;
      if (bytes[e - 1] === 13) e--;
    }
    stream = { start: s, end: e };
  }
  return { num, gen, value, stream, offset };
}

function followedBy(u8, p, word) {
  while (p < u8.length && isWs(u8[p])) p++;
  return startsWith(u8, word, p);
}

const filtersOf = (dict) => {
  const f = dict.get('Filter');
  const parms = dict.get('DecodeParms');
  const list = Array.isArray(f) ? f : f ? [f] : [];
  return list.map((x, i) => ({ name: x?.name, parms: (Array.isArray(parms) ? parms[i] : parms)?.dict || null }));
};

async function decodeStream(pdf, obj) {
  let data = pdf.u8.subarray(obj.stream.start, obj.stream.end);
  for (const { name, parms } of filtersOf(obj.value.dict)) {
    if (name !== 'FlateDecode' && name !== 'Fl') throw new Error(`PDF: filtro ${name} no soportado`);
    data = unpredict(await inflate(data), parms);
  }
  return data;
}

// Predictores PNG (los usan las tablas de referencias comprimidas).
function unpredict(data, parms) {
  const predictor = parms?.get('Predictor') || 1;
  if (predictor < 10) return data;
  const colors = parms.get('Colors') || 1;
  const bits = parms.get('BitsPerComponent') || 8;
  const columns = parms.get('Columns') || 1;
  const bpp = Math.max(1, Math.ceil((colors * bits) / 8));
  const rowLength = Math.ceil((colors * bits * columns) / 8);
  const rows = Math.floor(data.length / (rowLength + 1));
  const out = new Uint8Array(rows * rowLength);
  let prev = new Uint8Array(rowLength);
  for (let r = 0; r < rows; r++) {
    const filter = data[r * (rowLength + 1)];
    const row = data.subarray(r * (rowLength + 1) + 1, (r + 1) * (rowLength + 1));
    const cur = out.subarray(r * rowLength, (r + 1) * rowLength);
    for (let i = 0; i < rowLength; i++) {
      const a = i >= bpp ? cur[i - bpp] : 0;
      const b = prev[i];
      const c = i >= bpp ? prev[i - bpp] : 0;
      let v = row[i];
      if (filter === 1) v += a;
      else if (filter === 2) v += b;
      else if (filter === 3) v += (a + b) >> 1;
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      cur[i] = v & 255;
    }
    prev = cur;
  }
  return out;
}

async function getObject(pdf, num) {
  if (pdf.cache.has(num)) return pdf.cache.get(num);
  const e = pdf.entries.get(num);
  let obj = null;
  try {
    if (e?.type === 1) obj = objectAt(pdf, e.offset);
    else if (e?.type === 2) {
      const values = await objectStream(pdf, e.stream);
      if (values.has(num)) obj = { num, gen: 0, value: values.get(num), packed: true };
    }
  } catch {
    obj = null;
  }
  pdf.cache.set(num, obj);
  return obj;
}

async function objectStream(pdf, num) {
  if (pdf.streams.has(num)) return pdf.streams.get(num);
  const values = new Map();
  pdf.streams.set(num, values);
  const obj = await getObject(pdf, num);
  if (!obj?.stream) return values;
  const data = await decodeStream(pdf, obj);
  const n = obj.value.dict.get('N');
  const first = obj.value.dict.get('First');
  const p = new Parser(data, 0);
  const pairs = [];
  for (let i = 0; i < n; i++) pairs.push([p.value(), p.value()]);
  for (const [objNum, offset] of pairs) {
    try {
      values.set(objNum, new Parser(data, first + offset).value());
    } catch { /* objeto roto: se ignora */ }
  }
  return values;
}

const resolve = async (pdf, v) => (v?.ref != null ? (await getObject(pdf, v.ref))?.value : v);

// ---------------------------------------------------------------------------
// Tablas de referencias
// ---------------------------------------------------------------------------
async function readSection(pdf, offset) {
  const { u8 } = pdf;
  const p = new Parser(u8, offset);
  p.skip();
  if (startsWith(u8, 'xref', p.pos)) {
    p.pos += 4;
    const entries = new Map();
    for (;;) {
      p.skip();
      if (startsWith(u8, 'trailer', p.pos)) {
        p.pos += 7;
        break;
      }
      const first = p.value();
      const count = p.value();
      if (!Number.isInteger(first) || !Number.isInteger(count)) throw new Error('PDF: tabla rota');
      for (let i = 0; i < count; i++) {
        const off = p.value();
        const gen = p.value();
        const type = p.value();
        if (type?.kw === 'n') entries.set(first + i, { type: 1, offset: off, gen });
        else if (type?.kw === 'f') entries.set(first + i, { type: 0 });
        else throw new Error('PDF: tabla rota');
      }
    }
    const trailer = p.value();
    if (!trailer?.dict) throw new Error('PDF: sin trailer');
    return { kind: 'table', entries, trailer: trailer.dict };
  }
  const obj = objectAt(pdf, p.pos);
  if (!obj.stream || obj.value.dict.get('Type')?.name !== 'XRef') throw new Error('PDF: tabla rota');
  const d = obj.value.dict;
  const data = await decodeStream(pdf, obj);
  const w = d.get('W');
  const index = d.get('Index') || [0, d.get('Size')];
  const entries = new Map();
  let q = 0;
  const field = (n, fallback) => {
    if (!n) return fallback;
    let v = 0;
    for (let k = 0; k < n; k++) v = v * 256 + data[q++];
    return v;
  };
  const row = w[0] + w[1] + w[2];
  for (let k = 0; k + 1 < index.length; k += 2) {
    for (let i = 0; i < index[k + 1] && q + row <= data.length; i++) {
      const type = field(w[0], 1);
      const a = field(w[1], 0);
      const b = field(w[2], 0);
      const num = index[k] + i;
      if (type === 1) entries.set(num, { type: 1, offset: a, gen: b });
      else if (type === 2) entries.set(num, { type: 2, stream: a, index: b });
      else if (type === 0) entries.set(num, { type: 0 });
    }
  }
  return { kind: 'stream', entries, trailer: d };
}

async function readXref(pdf) {
  const { u8 } = pdf;
  const at = lastIndexOf(u8, 'startxref');
  if (at < 0) throw new Error('PDF: sin startxref');
  let offset = new Parser(u8, at + 9).value();
  const sections = [];
  const seen = new Set();
  while (Number.isInteger(offset) && !seen.has(offset) && sections.length < 1000) {
    seen.add(offset);
    const section = await readSection(pdf, offset);
    section.offset = offset;
    const stm = section.trailer.get('XRefStm');
    if (Number.isInteger(stm)) {
      try {
        section.hybrid = (await readSection(pdf, stm)).entries;
      } catch { /* sin la parte comprimida */ }
    }
    sections.push(section);
    offset = section.trailer.get('Prev');
  }
  const entries = new Map();
  for (const s of sections) {
    for (const [num, e] of s.entries) if (!entries.has(num)) entries.set(num, e);
    for (const [num, e] of s.hybrid || []) if (!entries.has(num)) entries.set(num, e);
  }
  return { sections, entries, trailer: sections[0].trailer, kind: sections[0].kind };
}

// PDF con la tabla rota: se buscan todos los "N G obj" del archivo.
async function scanXref(pdf) {
  const { u8 } = pdf;
  const entries = new Map();
  for (let i = 1; i + 3 <= u8.length; i++) {
    if (u8[i] !== 0x6f || u8[i + 1] !== 0x62 || u8[i + 2] !== 0x6a) continue;
    if (i + 3 < u8.length && !isWs(u8[i + 3]) && !isDelim(u8[i + 3])) continue;
    let j = i - 1;
    if (!isWs(u8[j])) continue;
    while (j >= 0 && isWs(u8[j])) j--;
    const genEnd = j;
    while (j >= 0 && isDigit(u8[j])) j--;
    if (j === genEnd || !isWs(u8[j])) continue;
    const gen = Number(latin1(u8, j + 1, genEnd + 1));
    while (j >= 0 && isWs(u8[j])) j--;
    const numEnd = j;
    while (j >= 0 && isDigit(u8[j])) j--;
    if (j === numEnd || (j >= 0 && !isWs(u8[j]) && !isDelim(u8[j]))) continue;
    entries.set(Number(latin1(u8, j + 1, numEnd + 1)), { type: 1, offset: j + 1, gen });
  }
  pdf.entries = entries;
  let trailer = null;
  const t = lastIndexOf(u8, 'trailer');
  if (t >= 0) {
    try {
      trailer = new Parser(u8, t + 7).value()?.dict || null;
    } catch { /* sigue */ }
  }
  // Objetos de los bloques comprimidos, y el trailer de la última tabla comprimida.
  let best = -1;
  for (const [num, e] of [...entries]) {
    try {
      const obj = objectAt(pdf, e.offset);
      const type = obj.value?.dict?.get('Type')?.name;
      if (type === 'ObjStm') {
        const values = await objectStream(pdf, num);
        let index = 0;
        for (const n of values.keys()) if (!entries.has(n)) entries.set(n, { type: 2, stream: num, index: index++ });
      } else if (type === 'XRef' && e.offset > best && !trailer?.get('Root')) {
        best = e.offset;
        trailer = obj.value.dict;
      }
    } catch { /* objeto roto */ }
  }
  pdf.cache.clear();
  if (!trailer?.get('Root')) throw new Error('PDF: no se encuentra el catálogo');
  return { sections: [{ kind: 'stream', entries, trailer }], entries, trailer, kind: 'stream', repaired: true };
}

// ---------------------------------------------------------------------------
// Textos y fechas
// ---------------------------------------------------------------------------
const PDFDOC = {
  0x18: 0x02d8, 0x19: 0x02c7, 0x1a: 0x02c6, 0x1b: 0x02d9, 0x1c: 0x02dd, 0x1d: 0x02db, 0x1e: 0x02da, 0x1f: 0x02dc, 0x80: 0x2022,
  0x81: 0x2020, 0x82: 0x2021, 0x83: 0x2026, 0x84: 0x2014, 0x85: 0x2013, 0x86: 0x0192, 0x87: 0x2044, 0x88: 0x2039, 0x89: 0x203a,
  0x8a: 0x2212, 0x8b: 0x2030, 0x8c: 0x201e, 0x8d: 0x201c, 0x8e: 0x201d, 0x8f: 0x2018, 0x90: 0x2019, 0x91: 0x201a, 0x92: 0x2122,
  0x93: 0xfb01, 0x94: 0xfb02, 0x95: 0x0141, 0x96: 0x0152, 0x97: 0x0160, 0x98: 0x0178, 0x99: 0x017d, 0x9a: 0x0131, 0x9b: 0x0142,
  0x9c: 0x0153, 0x9d: 0x0161, 0x9e: 0x017e, 0xa0: 0x20ac,
};

export function pdfText(bytes) {
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return utf16(bytes.subarray(2), false).replace(/\x1b[^\x1b]*\x1b/g, '');
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return utf16(bytes.subarray(2), true);
  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) return utf8(bytes.subarray(3));
  let s = '';
  for (const b of bytes) s += String.fromCharCode(PDFDOC[b] || b);
  return s;
}

function pdfString(s) {
  if (/^[\x20-\x7e]*$/.test(s)) return `(${s.replace(/[\\()]/g, '\\$&')})`;
  return `<feff${hex(toUtf16(s, false))}>`;
}

const two = (n) => String(n).padStart(2, '0');

// 'D:20240501102030+02'00'' → '2024-05-01T10:20:30'
export function pdfDateToInput(s) {
  const m = String(s).match(/^(?:D:)?(\d{4})(\d{2})?(\d{2})?(\d{2})?(\d{2})?(\d{2})?/);
  if (!m) return '';
  return `${m[1]}-${m[2] || '01'}-${m[3] || '01'}T${m[4] || '00'}:${m[5] || '00'}:${m[6] || '00'}`;
}

function pdfDateText(s) {
  const input = pdfDateToInput(s);
  if (!input) return s;
  const zone = String(s).match(/(Z|[+-]\d{2}'?\d{2}'?)\s*$/)?.[1];
  return `${input.replace('T', ' ')}${zone ? ` ${zone === 'Z' ? 'UTC' : zone.replace(/'/g, '').replace(/(\d{2})(\d{2})/, '$1:$2')}` : ''}`;
}

const full = (v) => (v.length === 16 ? `${v}:00` : v);
function zoneOf(v) {
  const offset = -new Date(full(v)).getTimezoneOffset();
  return { sign: offset >= 0 ? '+' : '-', h: two(Math.floor(Math.abs(offset) / 60)), m: two(Math.abs(offset) % 60) };
}
function inputToPdfDate(v) {
  const z = zoneOf(v);
  return `D:${full(v).replace(/[-:T]/g, '')}${z.sign}${z.h}'${z.m}'`;
}
function inputToXmpDate(v) {
  const z = zoneOf(v);
  return `${full(v)}${z.sign}${z.h}:${z.m}`;
}

// Un valor de PDF escrito de nuevo.
function pdfValue(v) {
  if (v === null || v === undefined) return 'null';
  if (v === true) return 'true';
  if (v === false) return 'false';
  if (typeof v === 'number') return Number.isInteger(v) ? String(v) : String(Number(v.toFixed(6)));
  if (v.raw != null) return v.raw;
  if (v.ref != null) return `${v.ref} ${v.gen} R`;
  if (v.name != null) return `/${escapeName(v.name)}`;
  if (v.str) return `<${hex(v.str)}>`;
  if (v.dict) return `<<${[...v.dict].map(([k, x]) => `/${escapeName(k)} ${pdfValue(x)}`).join(' ')}>>`;
  if (Array.isArray(v)) return `[${v.map(pdfValue).join(' ')}]`;
  if (v.kw) return v.kw;
  return 'null';
}

function escapeName(name) {
  let s = '';
  for (const b of toLatin1(name)) s += b < 0x21 || b > 0x7e || isDelim(b) || b === 0x23 ? `#${b.toString(16).padStart(2, '0')}` : String.fromCharCode(b);
  return s;
}

function infoText(key, v) {
  if (v?.str) {
    const s = pdfText(v.str);
    return /Date$/.test(key) ? pdfDateText(s) : s;
  }
  if (v?.name != null) return v.name;
  return pdfValue(v);
}

// Un zlib válido de n bytes que solo tiene espacios (para tapar un stream
// comprimido sin cambiar su tamaño).
function blankZlib(n) {
  if (n < 11) return null;
  const blocks = Math.max(1, Math.ceil((n - 6) / 65540));
  const data = n - 6 - blocks * 5;
  const out = new Uint8Array(n).fill(0x20);
  out[0] = 0x78;
  out[1] = 0x01;
  let p = 2;
  for (let i = 0; i < blocks; i++) {
    const length = Math.floor(data / blocks) + (i < data % blocks ? 1 : 0);
    out[p] = i === blocks - 1 ? 1 : 0;
    out[p + 1] = length & 255;
    out[p + 2] = length >> 8;
    out[p + 3] = ~length & 255;
    out[p + 4] = (~length >> 8) & 255;
    p += 5 + length;
  }
  let a = 1;
  let b = 0;
  for (let i = 0; i < data; i++) {
    a = (a + 32) % 65521;
    b = (b + a) % 65521;
  }
  const adler = ((b << 16) | a) >>> 0;
  out.set([(adler >>> 24) & 255, (adler >>> 16) & 255, (adler >>> 8) & 255, adler & 255], n - 4);
  return out;
}

// ---------------------------------------------------------------------------
// Leer el documento
// ---------------------------------------------------------------------------
export async function readPdf(file) {
  const u8 = await readBytes(file);
  const headerAt = indexOf(u8, '%PDF-', 0, 1024);
  if (headerAt < 0) throw new Error('No es un PDF');
  const version = latin1(u8, headerAt + 5, headerAt + 8).replace(/[^\d.]/g, '');
  const pdf = { u8, cache: new Map(), streams: new Map(), entries: new Map() };
  let xref;
  try {
    xref = await readXref(pdf);
    pdf.entries = xref.entries;
    if (!(await resolve(pdf, xref.trailer.get('Root')))?.dict) throw new Error('PDF: sin catálogo');
  } catch {
    pdf.cache.clear();
    pdf.streams.clear();
    xref = await scanXref(pdf);
    pdf.entries = xref.entries;
  }
  const { trailer } = xref;
  const base = { format: 'pdf', label: 'PDF', kind: 'pdf', fields: {}, entries: [], summary: [{ key: 'version', value: version }], notes: [] };
  if (trailer.has('Encrypt')) return { ...base, readonly: 'encrypted' };

  const root = (await resolve(pdf, trailer.get('Root')))?.dict;
  if (!root) throw new Error('PDF: sin catálogo');
  const infoRef = trailer.get('Info');
  const info = (await resolve(pdf, infoRef))?.dict || new Map();
  const metaRef = root.get('Metadata');
  const metaObj = metaRef?.ref != null ? await getObject(pdf, metaRef.ref) : null;
  let xmpDoc = null;
  if (metaObj?.stream) {
    try {
      xmpDoc = parseXmp(await decodeStream(pdf, metaObj));
    } catch { /* XMP ilegible */ }
  }
  const pages = (await resolve(pdf, root.get('Pages')))?.dict?.get('Count');
  const signed = indexOf(u8, '/ByteRange') >= 0;

  const infoValue = (key) => {
    const v = info.get(key);
    return v?.str ? pdfText(v.str).trim() : '';
  };
  const xmpValue = (field) => {
    const [ns, local, kind] = XMP_MAP[field];
    const v = xmpGet(xmpDoc, ns, local);
    return kind === 'date' ? xmpDateToInput(v) : v;
  };
  const fields = {};
  for (const field of PDF_FIELDS) {
    const raw = infoValue(INFO_KEY[field]);
    fields[field] = (field === 'created' || field === 'modified' ? pdfDateToInput(raw) : raw) || xmpValue(field) || '';
  }

  const entries = [];
  for (const [key, v] of info) {
    entries.push({ id: `info:${key}`, group: 'PDF Info', key: `/${key}`, value: infoText(key, v), linked: INFO_LINK[key] || null });
  }
  for (const p of xmpList(xmpDoc)) {
    entries.push({ id: `xmp:${p.ns}|${p.local}`, group: 'XMP', key: p.key, value: p.value, linked: XMP_LINK[`${p.ns}|${p.local}`] || null });
  }

  // Dónde están los datos antiguos (en todas las versiones guardadas del archivo).
  const infoNum = infoRef?.ref ?? null;
  const metaNum = metaRef?.ref ?? null;
  const old = new Map(); // posición → 'info' | 'xmp'
  const packedIn = new Set(); // bloques comprimidos (ObjStm) con un /Info dentro
  for (const s of xref.sections) {
    const nums = [[s.trailer.get('Info')?.ref, 'info'], [infoNum, 'info'], [metaNum, 'xmp']];
    for (const [num, kind] of nums) {
      if (num == null) continue;
      const e = s.entries.get(num) || s.hybrid?.get(num);
      if (e?.type === 1) old.set(e.offset, kind);
      else if (e?.type === 2 && kind === 'info') packedIn.add(e.stream);
    }
  }
  const notes = [];
  if (signed) notes.push('pdfSigned');

  const summary = [];
  if (Number.isInteger(pages)) summary.push({ key: 'pages', number: pages });
  if (version) summary.push({ key: 'version', value: `PDF ${version}` });
  if (signed) summary.push({ key: 'signed', yes: true });

  async function write(changes) {
    const f = changes.fields;
    const has = (k) => Object.hasOwn(f, k);
    const removed = changes.remove;
    const objects = [];
    let size = Number(trailer.get('Size')) || 0;
    for (const num of pdf.entries.keys()) if (num >= size) size = num + 1;

    // /Info
    let infoTarget = infoRef?.ref != null ? { num: infoRef.ref, gen: infoRef.gen } : null;
    const touchesInfo = changes.strip || PDF_FIELDS.some(has) || [...removed].some((id) => id.startsWith('info:'));
    if (touchesInfo) {
      const map = changes.strip ? new Map() : new Map(info);
      if (!changes.strip) {
        for (const field of PDF_FIELDS) {
          if (!has(field)) continue;
          const key = INFO_KEY[field];
          const value = f[field];
          if (!value) map.delete(key);
          else map.set(key, { raw: field === 'created' || field === 'modified' ? `(${inputToPdfDate(value)})` : pdfString(value) });
        }
        for (const id of removed) if (id.startsWith('info:')) map.delete(id.slice(5));
      }
      if (!infoTarget) infoTarget = { num: size++, gen: 0 };
      objects.push({ ...infoTarget, body: toLatin1(pdfValue({ dict: map })) });
    }

    // XMP (solo si ya había: el /Info ya basta)
    if (xmpDoc && metaObj && !metaObj.packed) {
      const touchesXmp = changes.strip || PDF_FIELDS.some(has) || [...removed].some((id) => id.startsWith('xmp:'));
      if (touchesXmp) {
        const doc = xmpClone(xmpDoc);
        if (changes.strip) xmpRemove(doc, (ns) => !KEEP_NS.has(ns));
        else {
          for (const field of PDF_FIELDS) {
            if (!has(field)) continue;
            const [ns, local, kind] = XMP_MAP[field];
            const value = f[field];
            if (kind === 'date') {
              const v = value ? inputToXmpDate(value) : '';
              xmpSet(doc, ns, local, v);
              if (field === 'modified' && xmpHas(doc, NS.xmp, 'MetadataDate')) xmpSet(doc, NS.xmp, 'MetadataDate', v);
            } else xmpSet(doc, ns, local, value, kind);
            if (field === 'keywords' && xmpHas(xmpDoc, NS.dc, 'subject')) xmpSet(doc, NS.dc, 'subject', value, 'bag');
          }
          for (const id of removed) {
            const m = id.match(/^xmp:(.*)\|([^|]+)$/);
            if (m) xmpRemove(doc, (ns, local) => ns === m[1] && local === m[2]);
          }
        }
        const xml = toUtf8(xmpSerialize(doc));
        objects.push({
          num: metaObj.num,
          gen: metaObj.gen,
          body: concat([toLatin1(`<</Type /Metadata /Subtype /XML /Length ${xml.length}>>\nstream\n`), xml, toLatin1('\nendstream')]),
        });
      }
    }
    if (!objects.length) return new Blob([file], { type: 'application/pdf' });
    const written = new Set(objects.map((o) => (o.num === metaObj?.num ? 'xmp' : 'info')));

    // Tapar los datos antiguos (si no hay firma que romper).
    const patches = [];
    const freed = new Set();
    if (!signed && written.has('info')) {
      // /Info dentro de un bloque comprimido (ObjStm): los demás objetos del bloque
      // se copian sueltos en la actualización y el bloque entero se tapa.
      for (const streamNum of packedIn) {
        const e = pdf.entries.get(streamNum);
        if (e?.type !== 1) continue;
        try {
          const obj = objectAt(pdf, e.offset);
          if (!obj.stream) continue;
          const data = await decodeStream(pdf, obj);
          const first = obj.value.dict.get('First');
          const p = new Parser(data, 0);
          const pairs = [];
          for (let i = 0; i < obj.value.dict.get('N'); i++) pairs.push([p.value(), p.value()]);
          const starts = pairs.map(([, offset]) => offset).sort((a, b) => a - b);
          const moved = [];
          for (const [num, offset] of pairs) {
            const now = pdf.entries.get(num);
            if (num === infoTarget?.num || now?.type !== 2 || now.stream !== streamNum) continue;
            const next = starts.find((x) => x > offset);
            moved.push({ num, gen: 0, body: data.subarray(first + offset, next == null ? data.length : first + next) });
          }
          objects.push(...moved);
          freed.add(streamNum);
          const length = obj.stream.end - obj.stream.start;
          const filters = filtersOf(obj.value.dict);
          const flate = filters.length === 1 && !filters[0].parms;
          patches.push({ at: obj.stream.start, bytes: (flate && blankZlib(length)) || new Uint8Array(length).fill(0x20) });
        } catch { /* no se puede leer: se queda como estaba */ }
      }
    }
    if (!signed) {
      for (const [offset, kind] of old) {
        if (!written.has(kind)) continue;
        try {
          const obj = objectAt(pdf, offset);
          if (kind === 'info' && obj.value?.dict) {
            for (const v of obj.value.dict.values()) {
              if (v?.str) patches.push({ at: v.start, bytes: toLatin1('()'.padEnd(v.end - v.start, ' ')) });
            }
          } else if (kind === 'xmp' && obj.stream) {
            const length = obj.stream.end - obj.stream.start;
            const compressed = filtersOf(obj.value.dict).length > 0;
            patches.push({ at: obj.stream.start, bytes: (compressed && blankZlib(length)) || new Uint8Array(length).fill(0x20) });
          }
        } catch { /* no se puede leer: se queda */ }
      }
    }

    // La actualización: los objetos nuevos y su tabla de referencias.
    const update = [];
    let at = u8.length;
    const add = (bytes) => {
      update.push(bytes);
      at += bytes.length;
    };
    if (u8[u8.length - 1] !== 10 && u8[u8.length - 1] !== 13) add(toLatin1('\n'));
    const offsets = new Map();
    for (const obj of objects) {
      offsets.set(obj.num, { offset: at, gen: obj.gen });
      add(concat([toLatin1(`${obj.num} ${obj.gen} obj\n`), obj.body, toLatin1('\nendobj\n')]));
    }
    const skip = new Set(['Prev', 'XRefStm', 'Size', 'Info', 'Type', 'W', 'Index', 'Length', 'Filter', 'DecodeParms']);
    const keep = [...trailer].filter(([k]) => !skip.has(k)).map(([k, v]) => `/${escapeName(k)} ${pdfValue(v)}`);
    if (infoTarget) keep.push(`/Info ${infoTarget.num} ${infoTarget.gen} R`);
    const prev = xref.repaired ? '' : ` /Prev ${xref.sections[0].offset}`;

    if (xref.kind === 'table' && !xref.repaired) {
      const nums = [...offsets.keys()].sort((a, b) => a - b);
      let table = 'xref\n0 1\n0000000000 65535 f\r\n'; // el 0, como hace Acrobat
      for (const num of [...nums, ...freed].sort((a, b) => a - b)) {
        if (freed.has(num)) table += `${num} 1\n0000000000 00001 f\r\n`;
        else {
          const { offset, gen } = offsets.get(num);
          table += `${num} 1\n${String(offset).padStart(10, '0')} ${String(gen).padStart(5, '0')} n\r\n`;
        }
      }
      const start = at;
      add(toLatin1(`${table}trailer\n<</Size ${size} ${keep.join(' ')}${prev}>>\nstartxref\n${start}\n%%EOF\n`));
    } else {
      // Tabla comprimida (como la del original). Si el PDF estaba roto, va entera.
      const xrefNum = size++;
      const start = at;
      offsets.set(xrefNum, { offset: start, gen: 0 });
      const rows = new Map();
      if (xref.repaired) for (const [num, e] of pdf.entries) rows.set(num, e);
      for (const [num, { offset, gen }] of offsets) rows.set(num, { type: 1, offset, gen });
      for (const num of freed) rows.set(num, { type: 0, gen: 1 });
      const nums = [...rows.keys()].sort((a, b) => a - b);
      const index = [];
      for (const num of nums) {
        const last = index[index.length - 1];
        if (last && last[0] + last[1] === num) last[1]++;
        else index.push([num, 1]);
      }
      const data = new Uint8Array(nums.length * 7);
      nums.forEach((num, i) => {
        const e = rows.get(num);
        const p = i * 7;
        const a = e.type === 1 ? e.offset : e.type === 2 ? e.stream : 0;
        const b = e.type === 2 ? e.index : e.gen || 0;
        data.set([e.type, (a >>> 24) & 255, (a >>> 16) & 255, (a >>> 8) & 255, a & 255, (b >> 8) & 255, b & 255], p);
      });
      const dict = `<</Type /XRef /Size ${size} /W [1 4 2] /Index [${index.flat().join(' ')}] ${keep.join(' ')}${prev} /Length ${data.length}>>`;
      add(concat([toLatin1(`${xrefNum} 0 obj\n${dict}\nstream\n`), data, toLatin1(`\nendstream\nendobj\nstartxref\n${start}\n%%EOF\n`)]));
    }

    // El archivo: el original (con los parches) y la actualización.
    const parts = [];
    let last = 0;
    for (const patch of patches.sort((a, b) => a.at - b.at)) {
      if (patch.at < last) continue;
      parts.push(file.slice(last, patch.at), patch.bytes);
      last = patch.at + patch.bytes.length;
    }
    parts.push(file.slice(last), ...update);
    return new Blob(parts, { type: 'application/pdf' });
  }

  return { ...base, fields, entries, summary, notes, write };
}
