// M4A, MP4 y MOV: cajas ("atoms") una dentro de otra. Las etiquetas pueden ir
// en tres sitios: moov/udta/meta/ilst (las de iTunes), un meta con claves de
// QuickTime (los iPhone: ubicación, modelo, fecha...) y cajas sueltas en
// moov/udta (©nam, ©xyz, loci...). Cada dato se cambia donde está; solo se
// reescribe la caja moov (y se quita el XMP de Adobe, si lo hay). El sonido y el
// vídeo se copian tal cual: si cambia el tamaño de algo que va delante de ellos,
// se corrigen las posiciones de los trozos (stco/co64, tfhd/tfra).

import { readBytes, concat, latin1, utf8, utf16, toUtf8, toLatin1, u16be, u32be, readU32be, readU16be, hex } from './bytes.js';
import { GENRES } from './id3.js';
import { parseXmp, xmpList } from './xmp.js';

const CONTAINERS = new Set(['moov', 'trak', 'mdia', 'minf', 'stbl', 'udta', 'edts', 'dinf', 'mvex', 'moof', 'traf', 'ilst', 'meta', 'sinf', 'schi']);
const EPOCH = Date.UTC(1904, 0, 1);

// Campo → caja de ilst.
const ITEM = { title: '©nam', artist: '©ART', album: '©alb', albumArtist: 'aART', year: '©day', track: 'trkn', disc: 'disk', genre: '©gen', composer: '©wrt', comment: '©cmt' };
const LINK = Object.fromEntries(Object.entries(ITEM).map(([field, type]) => [type, field]));
LINK.gnre = 'genre';
LINK.covr = 'cover';
const NAMES = {
  '©nam': 'Title', '©ART': 'Artist', '©alb': 'Album', aART: 'AlbumArtist', '©day': 'Date', trkn: 'Track', disk: 'Disc', '©gen': 'Genre',
  gnre: 'Genre', '©wrt': 'Composer', '©cmt': 'Comment', covr: 'Cover', '©too': 'Encoder', '©lyr': 'Lyrics', cprt: 'Copyright',
  desc: 'Description', ldes: 'LongDescription', tmpo: 'BPM', cpil: 'Compilation', pgap: 'Gapless', stik: 'MediaKind', '©grp': 'Grouping',
  soal: 'SortAlbum', soar: 'SortArtist', sonm: 'SortName', soaa: 'SortAlbumArtist', soco: 'SortComposer', apID: 'AppleID',
  ownr: 'Owner', purd: 'PurchaseDate', '©xyz': 'GPSCoordinates', '©mak': 'Make', '©mod': 'Model', '©swr': 'Software',
};

export function isMp4(head) {
  const type = latin1(head, 4, 8);
  return ['ftyp', 'moov', 'mdat', 'free', 'wide', 'skip', 'pnot'].includes(type);
}

// Marca de ftyp ('M4A ', 'isom', 'heic'...).
export const mp4Brand = (head) => (latin1(head, 4, 8) === 'ftyp' ? latin1(head, 8, 12) : '');

// Cajas del primer nivel, leyendo solo sus cabeceras.
async function topLevel(file) {
  const boxes = [];
  let p = 0;
  while (p + 8 <= file.size) {
    const h = await readBytes(file, p, Math.min(file.size, p + 16));
    let size = readU32be(h, 0);
    const type = latin1(h, 4, 8);
    let header = 8;
    if (size === 1) {
      size = readU32be(h, 8) * 2 ** 32 + readU32be(h, 12);
      header = 16;
    } else if (size === 0) size = file.size - p;
    if (size < header || !/^[\x20-\x7e©]{4}$/.test(type)) break;
    boxes.push({ type, start: p, end: Math.min(file.size, p + size), header });
    p += size;
    if (boxes.length > 100000) break;
  }
  return boxes;
}

// Árbol de cajas de un trozo en memoria. Cada nodo: { type, start, end, header,
// pre (bytes entre la cabecera y los hijos), children, post }.
function parseTree(u8, start, end, parentType = '') {
  const out = [];
  let p = start;
  while (p + 8 <= end) {
    let size = readU32be(u8, p);
    let header = 8;
    if (size === 1) {
      size = readU32be(u8, p + 8) * 2 ** 32 + readU32be(u8, p + 12);
      header = 16;
    } else if (size === 0) size = end - p;
    if (size < header || p + size > end) break;
    const node = { type: latin1(u8, p + 4, p + 8), start: p, end: p + size, header };
    if (CONTAINERS.has(node.type) || parentType === 'ilst') {
      let pre = 0;
      if (node.type === 'meta') {
        // ISO: 4 bytes de versión antes de los hijos; QuickTime: no.
        pre = latin1(u8, p + header + 4, p + header + 8) === 'hdlr' ? 0 : 4;
      }
      node.pre = pre;
      node.children = parseTree(u8, p + header + pre, node.end, node.type);
      const last = node.children.length ? node.children[node.children.length - 1].end : p + header + pre;
      node.post = last;
    }
    out.push(node);
    p += size;
  }
  return out;
}

const find = (nodes, ...path) => {
  let list = nodes;
  let node = null;
  for (const type of path) {
    node = list?.find((n) => n.type === type) || null;
    if (!node) return null;
    list = node.children;
  }
  return node;
};
const findAll = (nodes, type, out = []) => {
  for (const n of nodes) {
    if (n.type === type) out.push(n);
    if (n.children) findAll(n.children, type, out);
  }
  return out;
};

// Valor de una caja de ilst: [{ type, data }] de sus cajas 'data'.
function itemData(u8, node) {
  return (node.children || [])
    .filter((c) => c.type === 'data' && c.end - c.start >= 16)
    .map((c) => ({ kind: readU32be(u8, c.start + 8) & 0xffffff, data: u8.subarray(c.start + 16, c.end) }));
}

function itemValue(u8, node, type) {
  const values = itemData(u8, node);
  if (!values.length) return { size: node.end - node.start };
  const { kind, data } = values[0];
  if (type === 'trkn' || type === 'disk') {
    if (data.length < 6) return '';
    const n = readU16be(data, 2);
    const total = readU16be(data, 4);
    return n ? (total ? `${n}/${total}` : String(n)) : '';
  }
  if (type === 'gnre' && data.length >= 2) return GENRES[readU16be(data, 0) - 1] || '';
  if (kind === 1) return utf8(data);
  if (kind === 2) return utf16(data, false);
  if (kind === 13 || kind === 14 || type === 'covr') return { size: data.length, image: data };
  if (kind === 21 || kind === 22 || kind === 0) {
    if (data.length && data.length <= 4) {
      let n = 0;
      for (const b of data) n = n * 256 + b;
      if (kind === 21 && data[0] & 0x80) n -= 2 ** (8 * data.length);
      return String(n);
    }
  }
  return { size: data.length };
}

// Cajas de udta: texto al estilo QuickTime ('©nam': tamaño, idioma, texto) y
// cajas de 3GPP ('titl', 'auth'...: versión, idioma y texto acabado en 0).
const THREEGPP = new Set(['titl', 'auth', 'perf', 'dscp', 'albm', 'gnre', 'cprt', 'yrrc', 'loci', 'kywd', 'rtng', 'clsf']);
const UDTA_LINK = {
  '©nam': 'title', '©ART': 'artist', '©aut': 'artist', '©alb': 'album', '©day': 'year', '©gen': 'genre', '©wrt': 'composer', '©cmt': 'comment',
  '©des': 'comment', titl: 'title', auth: 'artist', perf: 'artist', albm: 'album', gnre: 'genre', yrrc: 'year', dscp: 'comment', '©xyz': 'gps', loci: 'gps',
};
// Claves de QuickTime (com.apple.quicktime.*) → campo.
const KEY_LINK = { title: 'title', artist: 'artist', author: 'artist', album: 'album', genre: 'genre', year: 'year', creationdate: 'year', comment: 'comment', description: 'comment' };
const keyField = (key) => (/(^|\.)location\./.test(key) ? 'gps' : KEY_LINK[key.replace(/^com\.apple\.quicktime\./, '')] || null);
const XMP_UUID = 'be7acfcb97a942e89c71999491e3afac';
const FIELD_LIST = ['title', 'artist', 'album', 'albumArtist', 'year', 'track', 'disc', 'genre', 'composer', 'comment'];

// Texto de 3GPP en p: UTF-8, o UTF-16 si empieza por FEFF. → [texto, posición detrás del 0]
function string3gpp(u8, p, end) {
  if (u8[p] === 0xfe && u8[p + 1] === 0xff) {
    let q = p + 2;
    while (q + 1 < end && (u8[q] || u8[q + 1])) q += 2;
    return [utf16(u8.subarray(p + 2, q), false), Math.min(end, q + 2)];
  }
  let q = p;
  while (q < end && u8[q]) q++;
  return [utf8(u8.subarray(p, q)), Math.min(end, q + 1)];
}

// loci (3GPP): versión, idioma, nombre, función, longitud, latitud y altura (16.16 con signo).
function readLoci(u8, node) {
  const end = node.end;
  const at = node.start + node.header + 6;
  if (at >= end) return null;
  const [name, after] = string3gpp(u8, at, end);
  const p = after + 1;
  if (p + 8 > end) return null;
  const fixed16 = (q) => (readU32be(u8, q) | 0) / 65536;
  const lon = fixed16(p);
  const lat = fixed16(p + 4);
  if (Math.abs(lat) > 90 || Math.abs(lon) > 180 || (!lat && !lon)) return null;
  return { lat, lon, name };
}

const short = (n) => Number(n.toFixed(5)).toString();

function udtaValue(u8, node) {
  const body = u8.subarray(node.start + node.header, node.end);
  const t = node.type;
  if (t === 'loci') {
    const place = readLoci(u8, node);
    return place ? `${short(place.lat)}, ${short(place.lon)}${place.name ? ` · ${place.name}` : ''}` : { size: body.length };
  }
  if (t === 'yrrc' && body.length >= 6) return String(readU16be(body, 4));
  if (THREEGPP.has(t) && !['kywd', 'rtng', 'clsf'].includes(t) && body.length > 6) return string3gpp(body, 6, body.length)[0];
  if (t[0] === '©' && body.length >= 4) {
    const length = readU16be(body, 0);
    if (length + 4 <= body.length) return utf8(body.subarray(4, 4 + length));
  }
  return body.length && body.length < 200 && /^[\x20-\x7e]*$/.test(latin1(body)) ? latin1(body) : { size: body.length };
}

// La misma caja de udta con otro texto ('' → null: fuera).
function udtaWithText(u8, node, value) {
  if (!value) return null;
  const body = u8.subarray(node.start + node.header, node.end);
  const head = body.length >= 6 ? body.subarray(0, 6) : concat([new Uint8Array(4), u16be(0x55c4)]);
  if (node.type === 'yrrc') {
    const year = Number.parseInt(value, 10);
    return year > 0 && year < 65536 ? box('yrrc', concat([head.subarray(0, 4), u16be(year)])) : null;
  }
  if (THREEGPP.has(node.type)) return box(node.type, concat([head, toUtf8(value), new Uint8Array(1)]));
  const bytes = toUtf8(value);
  const lang = body.length >= 4 ? body.subarray(2, 4) : u16be(0x55c4);
  return box(node.type, concat([u16be(bytes.length), lang, bytes]));
}

// Un elemento de las claves de QuickTime con otro texto (mismo número de clave).
function keysItemWithText(u8, node, value) {
  if (!value) return null;
  const data = (node.children || []).find((c) => c.type === 'data' && c.end - c.start >= 16);
  const locale = data ? u8.subarray(data.start + 12, data.start + 16) : new Uint8Array(4);
  return boxOf(u8.subarray(node.start + 4, node.start + 8), box('data', concat([u32be(1), locale, toUtf8(value)])));
}

// Un elemento de ilst (iTunes) para un campo. null si no hay nada que poner.
function itunesItem(field, value) {
  const type = ITEM[field];
  if (field === 'track' || field === 'disc') {
    const [n, total] = value.split('/').map((s) => Number.parseInt(s, 10) || 0);
    if (!n || n > 65535) return null;
    const data = new Uint8Array(field === 'track' ? 8 : 6);
    data.set([0, 0, n >> 8, n & 255, (total >> 8) & 255, total & 255]);
    return item(type, 0, data);
  }
  return value ? item(type, 1, toUtf8(value)) : null;
}

const coverItem = (cover) => item('covr', cover.mime === 'image/png' ? 14 : 13, cover.data);

// '+41.3825+002.1769+012.000/' (ISO 6709) → { lat, lon }
function iso6709(s) {
  const m = String(s).match(/([+-]\d+(?:\.\d+)?)([+-]\d+(?:\.\d+)?)/);
  if (!m) return null;
  const lat = Number(m[1]);
  const lon = Number(m[2]);
  return Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && (lat || lon) ? { lat, lon } : null;
}

// Cajas de tiempo (mvhd, tkhd, mdhd): posición de las fechas de creación y modificación.
function timeFields(u8, node) {
  const p = node.start + node.header;
  const version = u8[p];
  return version === 1 ? { at: p + 4, size: 8 } : { at: p + 4, size: 4 };
}

function readTime(u8, node) {
  const { at, size } = timeFields(u8, node);
  const seconds = size === 8 ? readU32be(u8, at) * 2 ** 32 + readU32be(u8, at + 4) : readU32be(u8, at);
  if (!seconds) return '';
  const d = new Date(EPOCH + seconds * 1000);
  return d.getUTCFullYear() > 1970 ? d.toISOString().slice(0, 19) : '';
}

export async function readMp4(file) {
  const top = await topLevel(file);
  const moovBox = top.find((b) => b.type === 'moov');
  if (!moovBox) throw new Error('MP4 sin moov');
  const u8 = await readBytes(file, moovBox.start, moovBox.end);
  const moov = parseTree(u8, 0, u8.length)[0];
  if (!moov?.children) throw new Error('MP4 dañado');
  const tree = moov.children;

  const handlers = findAll(tree, 'hdlr').map((h) => latin1(u8, h.start + h.header + 8, h.start + h.header + 12));
  const video = handlers.includes('vide');
  const udta = tree.find((n) => n.type === 'udta') || null;

  // Bloques meta (en moov y en moov/udta): los de iTunes (ilst con '©nam', '©ART'...)
  // y los de QuickTime (ilst con números que apuntan a la lista de claves).
  const metas = [...tree.filter((n) => n.type === 'meta'), ...(udta?.children.filter((n) => n.type === 'meta') || [])].map((node) => {
    const hdlr = node.children.find((c) => c.type === 'hdlr');
    const handler = hdlr ? latin1(u8, hdlr.start + hdlr.header + 8, hdlr.start + hdlr.header + 12) : '';
    const ilst = node.children.find((c) => c.type === 'ilst') || null;
    const keysBox = node.children.find((c) => c.type === 'keys');
    const keys = [];
    if (keysBox) {
      let p = keysBox.start + keysBox.header + 8;
      while (p + 8 <= keysBox.end) {
        const size = readU32be(u8, p);
        if (size < 8) break;
        keys.push(latin1(u8, p + 8, Math.min(keysBox.end, p + size)));
        p += size;
      }
    }
    return { node, ilst, items: ilst?.children || [], keys, isKeys: handler === 'mdta' || Boolean(keysBox), inUdta: udta?.children.includes(node) };
  });

  // Cada dato, con el campo del formulario al que va unido.
  const sources = [];
  const entries = [];
  metas.forEach((m, k) => {
    m.items.forEach((n, i) => {
      const id = `m${k}:${i}`;
      if (m.isKeys) {
        const index = readU32be(u8, n.start + 4);
        const key = m.keys[index - 1] || `#${index}`;
        const value = itemValue(u8, n, '');
        const field = keyField(key);
        sources.push({ id, node: n, kind: 'keys', key, field, value });
        entries.push({ id, group: 'QuickTime', key: key.replace(/^com\.apple\.quicktime\./, ''), value, linked: field });
      } else {
        const name = n.type === '----' ? freeformName(u8, n) : n.type;
        const value = itemValue(u8, n, n.type);
        const field = LINK[n.type] || null;
        sources.push({ id, node: n, kind: 'itunes', type: n.type, field, value });
        entries.push({ id, group: 'iTunes', key: NAMES[n.type] ? `${name} · ${NAMES[n.type]}` : name, value, linked: field });
      }
    });
  });
  (udta?.children || []).filter((n) => n.type !== 'meta').forEach((n, i) => {
    const id = `udta:${i}`;
    const value = udtaValue(u8, n);
    const field = UDTA_LINK[n.type] || null;
    sources.push({ id, node: n, kind: 'udta', type: n.type, field, value });
    entries.push({ id, group: THREEGPP.has(n.type) ? '3GPP' : 'QuickTime', key: NAMES[n.type] ? `${n.type} · ${NAMES[n.type]}` : n.type, value, linked: field });
  });

  const textOf = (s) => (typeof s.value === 'string' ? s.value.trim() : '');
  const fieldValue = (field) => {
    for (const kind of ['itunes', 'keys', 'udta']) {
      const s = sources.find((x) => x.kind === kind && x.field === field && textOf(x));
      if (s) return textOf(s);
    }
    return '';
  };
  const fields = Object.fromEntries(FIELD_LIST.map((field) => [field, fieldValue(field)]));
  const covr = sources.find((s) => s.kind === 'itunes' && s.type === 'covr');
  const coverData = covr ? itemData(u8, covr.node)[0] : null;
  const cover = coverData ? { data: coverData.data, mime: coverData.kind === 14 ? 'image/png' : 'image/jpeg' } : null;

  // Ubicación: clave de QuickTime, ©xyz o loci.
  let gps = null;
  for (const s of sources.filter((x) => x.field === 'gps')) {
    const place = s.type === 'loci' ? readLoci(u8, s.node) : typeof s.value === 'string' ? iso6709(s.value) : null;
    if (place && !gps) gps = { lat: place.lat, lon: place.lon };
  }

  // XMP de Adobe en una caja uuid del primer nivel (Premiere, algunas cámaras).
  const xmpBoxes = [];
  for (const b of top.filter((x) => x.type === 'uuid' && x.end - x.start > x.header + 16)) {
    if (hex(await readBytes(file, b.start + b.header, b.start + b.header + 16)) !== XMP_UUID) continue;
    xmpBoxes.push(b);
    let value = { size: b.end - b.start };
    if (b.end - b.start < 4e6) {
      const list = xmpList(parseXmp(await readBytes(file, b.start + b.header + 16, b.end)));
      if (list.length) value = list.slice(0, 12).map((p) => `${p.key}: ${p.value}`).join(' · ') + (list.length > 12 ? ' · …' : '');
    }
    if (xmpBoxes.length === 1) entries.push({ id: 'uuid:xmp', group: 'XMP', key: 'XMP', value });
  }

  const mvhd = find(tree, 'mvhd');
  const created = mvhd ? readTime(u8, mvhd) : '';
  if (created) entries.push({ id: 'mvhd:time', group: 'MP4', key: 'CreateDate (mvhd)', value: created.replace('T', ' ') });

  const summary = [];
  if (mvhd) {
    const p = mvhd.start + mvhd.header;
    const v1 = u8[p] === 1;
    const scale = readU32be(u8, p + (v1 ? 20 : 12));
    const duration = v1 ? readU32be(u8, p + 24) * 2 ** 32 + readU32be(u8, p + 28) : readU32be(u8, p + 16);
    if (scale && duration) summary.push({ key: 'duration', seconds: duration / scale });
  }
  const keyValue = (suffix) => textOf(sources.find((s) => s.kind === 'keys' && s.key.endsWith(suffix)) || {});
  const udtaText = (type) => textOf(sources.find((s) => s.kind === 'udta' && s.type === type) || {});
  // La fecha de QuickTime lleva la zona horaria ('2023-11-05T09:08:07+0100'); la de mvhd va en UTC.
  const localDate = keyValue('.creationdate').replace(/([+-]\d{2})(\d{2})$/, '$1:$2');
  if (localDate && !Number.isNaN(new Date(localDate).getTime())) summary.push({ key: 'recorded', date: localDate });
  else if (created) summary.push({ key: 'recorded', date: created, utc: true });
  const camera = [keyValue('.make') || udtaText('©mak'), keyValue('.model') || udtaText('©mod')].filter(Boolean).join(' ');
  if (camera) summary.push({ key: 'camera', value: camera });
  const encoder = textOf(sources.find((s) => s.type === '©too') || {}) || keyValue('.software') || udtaText('©swr');
  if (encoder) summary.push({ key: 'software', value: encoder });

  async function write(changes) {
    const f = changes.fields;
    const has = (k) => Object.hasOwn(f, k);
    const removed = changes.remove;
    const replace = new Map(); // caja → bytes nuevos (null: fuera)
    const append = new Map(); // caja → cajas nuevas al final de sus hijos
    const topChanges = new Map(); // caja del primer nivel → bytes nuevos (null: fuera)

    if (changes.strip) {
      for (const n of tree) if (n.type === 'udta' || n.type === 'meta') replace.set(n, null);
      for (const b of xmpBoxes) topChanges.set(b, null);
    } else {
      if (removed.has('uuid:xmp')) for (const b of xmpBoxes) topChanges.set(b, null);
      // 1. Lo que ya está en el archivo se cambia donde está.
      const placed = new Set();
      const itunesDone = new Set();
      for (const s of sources) {
        if (removed.has(s.id)) replace.set(s.node, null);
        else if (s.field === 'gps') {
          if (changes.gps === null) replace.set(s.node, null);
        } else if (s.field === 'cover') {
          if (changes.cover !== undefined && !placed.has('cover')) replace.set(s.node, changes.cover ? coverItem(changes.cover) : null);
          placed.add('cover');
        } else if (s.field && has(s.field)) {
          const value = f[s.field];
          if (s.kind === 'itunes') {
            // Si un campo está dos veces (gnre y ©gen), se queda uno.
            replace.set(s.node, itunesDone.has(s.field) ? null : itunesItem(s.field, value));
            itunesDone.add(s.field);
          } else if (s.kind === 'keys') replace.set(s.node, keysItemWithText(u8, s.node, value));
          else replace.set(s.node, udtaWithText(u8, s.node, value));
          placed.add(s.field);
        }
      }
      // 2. Lo que no estaba en ningún sitio va al ilst de iTunes (que se crea si no hay).
      const fresh = [];
      for (const field of Object.keys(ITEM)) {
        if (has(field) && f[field] && !placed.has(field)) fresh.push(itunesItem(field, f[field]));
      }
      if (changes.cover && !placed.has('cover')) fresh.push(coverItem(changes.cover));
      const freshItems = fresh.filter(Boolean);
      if (freshItems.length) {
        const target = metas.find((m) => !m.isKeys && m.inUdta) || metas.find((m) => !m.isKeys);
        if (target?.ilst) append.set(target.ilst, freshItems);
        else if (target) append.set(target.node, [box('ilst', concat(freshItems))]);
        else if (udta) append.set(udta, [newMeta(box('ilst', concat(freshItems)))]);
        else append.set(moov, [box('udta', newMeta(box('ilst', concat(freshItems))))]);
      }
      // Un meta que se queda sin nada, fuera entero.
      for (const m of metas) {
        if (!m.items.length || append.has(m.ilst) || append.has(m.node)) continue;
        const empty = m.items.every((n) => replace.get(n) === null);
        if (empty && m.node.children.every((c) => ['hdlr', 'keys', 'ilst', 'free'].includes(c.type))) replace.set(m.node, null);
      }
    }

    const sameAs = (node, bytes) => bytes && bytes.buffer === u8.buffer && bytes.byteOffset === u8.byteOffset + node.start && bytes.length === node.end - node.start;
    const render = (node) => {
      if (replace.has(node)) return replace.get(node);
      const raw = u8.subarray(node.start, node.end);
      if (!node.children) return raw;
      const kids = node.children.map(render);
      const extra = append.get(node) || [];
      if (!extra.length && kids.every((k, i) => sameAs(node.children[i], k))) return raw;
      const all = [...kids.filter(Boolean), ...extra];
      if (node.type === 'udta' && !all.length) return null;
      return withChildren(u8, node, all);
    };
    const newMoov = render(moov).slice();

    // Fechas a cero al quitarlo todo (o al quitar ese dato).
    if (changes.strip || removed.has('mvhd:time')) {
      const nodes = parseTree(newMoov, 0, newMoov.length)[0].children;
      for (const n of [...findAll(nodes, 'mvhd'), ...findAll(nodes, 'tkhd'), ...findAll(nodes, 'mdhd')]) {
        const { at, size } = timeFields(newMoov, n);
        newMoov.fill(0, at, at + size * 2);
      }
    }
    topChanges.set(moovBox, newMoov);

    // Las posiciones absolutas de los datos (stco/co64, y tfhd/tfra en los
    // vídeos por fragmentos) se mueven lo que haya cambiado delante de ellas.
    const deltas = [...topChanges]
      .map(([b, bytes]) => ({ start: b.start, delta: (bytes ? bytes.length : 0) - (b.end - b.start) }))
      .filter((d) => d.delta);
    const shift = (offset) => deltas.reduce((sum, d) => sum + (d.start < offset ? d.delta : 0), 0);
    if (deltas.length) shiftOffsets(newMoov, parseTree(newMoov, 0, newMoov.length)[0].children, shift);

    const parts = [];
    let last = 0;
    for (const b of top) {
      const fragment = deltas.length && (b.type === 'moof' || b.type === 'mfra');
      if (!topChanges.has(b) && !fragment) continue;
      parts.push(file.slice(last, b.start));
      if (topChanges.has(b)) {
        if (topChanges.get(b)) parts.push(topChanges.get(b));
      } else {
        const bytes = await readBytes(file, b.start, b.end);
        shiftFragments(bytes, parseTree(bytes, 0, bytes.length)[0]?.children || [], shift);
        parts.push(bytes);
      }
      last = b.end;
    }
    parts.push(file.slice(last));
    const type = video ? 'video/mp4' : 'audio/mp4';
    return new Blob(parts, { type: file.type || type });
  }

  const label = video ? (mp4Brand(await readBytes(file, 0, 12)) === 'qt  ' ? 'MOV' : 'MP4') : 'M4A';
  const tagLabel = metas.some((m) => !m.isKeys && m.items.length) ? 'iTunes' : sources.length ? 'QuickTime' : '';
  return { format: 'mp4', label, kind: video ? 'video' : 'audio', tagLabel, fields, cover, gps, entries, summary, notes: [], write };
}

function freeformName(u8, node) {
  const part = (type) => {
    const c = node.children?.find((x) => x.type === type);
    return c ? latin1(u8, c.start + 12, c.end) : '';
  };
  return `----:${part('mean')}:${part('name')}`;
}

const box = (type, body) => concat([u32be(body.length + 8), toLatin1(type), body]);
const boxOf = (typeBytes, body) => concat([u32be(body.length + 8), typeBytes, body]);
const item = (type, kind, data) => box(type, box('data', concat([u32be(kind), u32be(0), data])));

// meta (ISO) con su hdlr de iTunes y el ilst.
function newMeta(ilstBytes) {
  const hdlr = box('hdlr', concat([new Uint8Array(8), toLatin1('mdirappl'), new Uint8Array(9)]));
  return box('meta', concat([new Uint8Array(4), hdlr, ilstBytes]));
}

// La caja con otros hijos (y lo que llevaba antes y después de ellos).
function withChildren(u8, node, kids) {
  return box(node.type, concat([
    u8.subarray(node.start + node.header, node.start + node.header + node.pre),
    ...kids.filter(Boolean),
    u8.subarray(node.post, node.end),
  ]));
}

// shift(posición) → cuánto se mueve lo que estaba en esa posición.
function shiftOffsets(u8, nodes, shift) {
  for (const n of findAll(nodes, 'stco')) {
    const count = readU32be(u8, n.start + n.header + 4);
    for (let i = 0; i < count; i++) {
      const at = n.start + n.header + 8 + i * 4;
      const old = readU32be(u8, at);
      const value = old + shift(old);
      if (value < 0 || value > 0xffffffff) throw new Error('El archivo es demasiado grande para cambiarlo');
      u8.set(u32be(value), at);
    }
  }
  for (const n of findAll(nodes, 'co64')) {
    const count = readU32be(u8, n.start + n.header + 4);
    for (let i = 0; i < count; i++) {
      const at = n.start + n.header + 8 + i * 8;
      const old = readU32be(u8, at) * 2 ** 32 + readU32be(u8, at + 4);
      setU64(u8, at, old + shift(old));
    }
  }
}

function shiftFragments(u8, nodes, shift) {
  for (const n of findAll(nodes, 'tfhd')) {
    const p = n.start + n.header;
    if ((readU32be(u8, p) & 0xffffff) & 1) {
      const old = readU32be(u8, p + 8) * 2 ** 32 + readU32be(u8, p + 12);
      setU64(u8, p + 8, old + shift(old));
    }
  }
  for (const n of findAll(nodes, 'tfra')) {
    const p = n.start + n.header;
    const version = u8[p];
    const lengths = readU32be(u8, p + 8);
    const entry = (version === 1 ? 16 : 8) + ((lengths >> 4) & 3) + 1 + ((lengths >> 2) & 3) + 1 + (lengths & 3) + 1;
    const count = readU32be(u8, p + 12);
    for (let i = 0; i < count; i++) {
      const at = p + 16 + i * entry + (version === 1 ? 8 : 4);
      const old = version === 1 ? readU32be(u8, at) * 2 ** 32 + readU32be(u8, at + 4) : readU32be(u8, at);
      if (version === 1) setU64(u8, at, old + shift(old));
      else u8.set(u32be(old + shift(old)), at);
    }
  }
}

function setU64(u8, at, value) {
  u8.set(u32be(Math.floor(value / 2 ** 32)), at);
  u8.set(u32be(value % 2 ** 32), at + 4);
}

