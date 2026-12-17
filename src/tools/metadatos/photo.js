// Lo común de las fotos (JPG, PNG y WebP): EXIF, XMP e IPTC. Qué dato va con
// qué campo del formulario y cómo se aplican los cambios a cada bloque. Cada
// formato (jpeg.js, png.js, webp.js) mete después los bloques en su archivo.

import * as E from './exif.js';
import { NS, parseXmp, xmpGet, xmpHas, xmpSet, xmpRemove, xmpSerialize, xmpClone, xmpList, emptyXmp, xmpDateToInput, xmpCount } from './xmp.js';
import { readIrb, iptcGet, iptcName, iptcText, writeIrb } from './iptc.js';

export const PHOTO_FIELDS = ['title', 'author', 'copyright', 'date'];

const hex = (tag) => tag.toString(16).padStart(4, '0');
const EXIF_LINK = {
  'ifd0:010e': 'title', 'ifd0:9c9b': 'title', 'ifd0:013b': 'author', 'ifd0:9c9d': 'author', 'ifd0:8298': 'copyright',
  'exif:9003': 'date', 'exif:9004': 'date',
};
const XMP_LINK = {
  [`${NS.dc}|title`]: 'title', [`${NS.dc}|description`]: 'title', [`${NS.dc}|creator`]: 'author', [`${NS.dc}|rights`]: 'copyright',
  [`${NS.exif}|DateTimeOriginal`]: 'date', [`${NS.xmp}|CreateDate`]: 'date', [`${NS.photoshop}|DateCreated`]: 'date',
};
// Lugar escrito (ciudad, país...): se va con la ubicación.
const XMP_PLACE = new Set([`${NS.photoshop}|City`, `${NS.photoshop}|State`, `${NS.photoshop}|Country`, `${NS.Iptc4xmpCore}|Location`, `${NS.Iptc4xmpCore}|CountryCode`]);
const isXmpGps = (ns, local) => (ns === NS.exif && local.startsWith('GPS')) || XMP_PLACE.has(`${ns}|${local}`);
const XMP_DATES = [[NS.exif, 'DateTimeOriginal'], [NS.xmp, 'CreateDate'], [NS.photoshop, 'DateCreated']];
const IPTC_LINK = { '2:5': 'title', '2:120': 'title', '2:80': 'author', '2:116': 'copyright', '2:55': 'date', '2:60': 'date', '2:90': 'gps', '2:92': 'gps', '2:95': 'gps', '2:100': 'gps', '2:101': 'gps' };
const IPTC_PLACE = [[2, 90], [2, 92], [2, 95], [2, 100], [2, 101]];

// '2024:05:01 10:20:30' (EXIF) → '2024-05-01T10:20:30' (<input type="datetime-local">)
export function exifDateToInput(s) {
  const m = String(s || '').match(/^(\d{4})[:-](\d{2})[:-](\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/);
  if (!m || m[1] === '0000' || m[2] === '00') return '';
  return `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6] || '00'}`;
}

const pad = (v) => (v.length === 16 ? `${v}:00` : v); // sin segundos
export const inputToExif = (v) => (v ? pad(v).replace(/^(\d{4})-(\d{2})-(\d{2})T/, '$1:$2:$3 ') : '');
export const inputToIso = (v) => (v ? pad(v) : '');

// '41,24.123N' (XMP) → grados con decimales.
function xmpCoordinate(s) {
  const m = String(s || '').match(/^(\d+),(\d+(?:\.\d+)?)(?:,(\d+(?:\.\d+)?))?([NSEW])$/i);
  if (!m) return NaN;
  const value = Number(m[1]) + Number(m[2]) / 60 + (m[3] ? Number(m[3]) / 3600 : 0);
  return /[SW]/i.test(m[4]) ? -value : value;
}

const firstOf = (...values) => values.find((v) => v && v.trim()) || '';

// exif: TIFF (Uint8Array) · xmp: texto o bytes del paquete · irb: bloque de Photoshop
export function readPhoto({ exif, xmp, irb }) {
  const notes = [];
  let tiff = null;
  if (exif?.length) {
    try {
      tiff = E.parseTiff(exif);
    } catch {
      notes.push('exifBroken');
    }
  }
  const xmpDoc = xmp?.length ? parseXmp(xmp) : null;
  const iptc = irb?.length ? readIrb(irb) : null;

  const date = exifDateToInput(E.readText(tiff, 'exif', 0x9003)) || exifDateToInput(E.readText(tiff, 'exif', 0x9004))
    || XMP_DATES.map(([ns, local]) => xmpDateToInput(xmpGet(xmpDoc, ns, local))).find(Boolean)
    || iptcDate(iptc);
  const fields = {
    title: firstOf(E.readText(tiff, 'ifd0', 0x010e), E.readText(tiff, 'ifd0', 0x9c9b), xmpGet(xmpDoc, NS.dc, 'title'), xmpGet(xmpDoc, NS.dc, 'description'), iptcGet(iptc, 2, 5), iptcGet(iptc, 2, 120)),
    author: firstOf(E.readText(tiff, 'ifd0', 0x013b), E.readText(tiff, 'ifd0', 0x9c9d), xmpGet(xmpDoc, NS.dc, 'creator'), iptcGet(iptc, 2, 80)),
    copyright: firstOf(E.readText(tiff, 'ifd0', 0x8298), xmpGet(xmpDoc, NS.dc, 'rights'), iptcGet(iptc, 2, 116)),
    date: date || '',
  };

  let gps = E.gpsOf(tiff);
  if (!gps && xmpDoc) {
    const lat = xmpCoordinate(xmpGet(xmpDoc, NS.exif, 'GPSLatitude'));
    const lon = xmpCoordinate(xmpGet(xmpDoc, NS.exif, 'GPSLongitude'));
    if (Number.isFinite(lat) && Number.isFinite(lon) && (lat || lon)) gps = { lat, lon };
  }
  const orientation = E.readValue(tiff, E.findEntry(tiff, 'ifd0', 0x0112))?.[0] || 1;

  const entries = [];
  if (tiff) {
    for (const tag of E.listTags(tiff)) {
      const id = `exif:${tag.ifd}:${hex(tag.tag)}`;
      entries.push({
        id,
        group: tag.ifd === 'gps' ? 'GPS' : 'EXIF',
        key: tag.key,
        value: tag.value,
        linked: tag.ifd === 'gps' ? 'gps' : EXIF_LINK[`${tag.ifd}:${hex(tag.tag)}`] || null,
      });
    }
    if (tiff.ifds.ifd1) {
      const thumb = E.thumbnail(tiff);
      entries.push({ id: 'exif:thumb', group: 'EXIF', key: 'ThumbnailImage', value: { size: thumb?.length || 0, image: thumb } });
    }
  }
  for (const p of xmpList(xmpDoc)) {
    const link = XMP_LINK[`${p.ns}|${p.local}`] || (isXmpGps(p.ns, p.local) ? 'gps' : null);
    entries.push({ id: `xmp:${p.ns}|${p.local}`, group: 'XMP', key: p.key, value: p.value, linked: link });
  }
  if (iptc) {
    iptc.records.forEach((r, i) => {
      if ((r.record === 1 && r.dataset === 90) || (r.record === 2 && r.dataset === 0)) return;
      entries.push({ id: `iptc:${i}`, group: 'IPTC', key: iptcName(r.record, r.dataset), value: iptcText(r.data), linked: IPTC_LINK[`${r.record}:${r.dataset}`] || null });
    });
    const others = iptc.resources.filter((r) => r.id !== 0x0404);
    if (others.length) {
      entries.push({ id: 'irb:other', group: 'Photoshop', key: `Photoshop IRB (${others.length})`, value: { size: others.reduce((s, r) => s + r.data.length, 0) } });
    }
  }

  return { tiff, xmpDoc, iptc, fields, gps, orientation, entries, notes, summary: photoSummary(tiff, xmpDoc, fields) };
}

function iptcDate(iptc) {
  const d = iptcGet(iptc, 2, 55);
  const m = d.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (!m) return '';
  const t = iptcGet(iptc, 2, 60).match(/^(\d{2})(\d{2})(\d{2})/);
  return `${m[1]}-${m[2]}-${m[3]}T${t ? `${t[1]}:${t[2]}:${t[3]}` : '00:00:00'}`;
}

function photoSummary(tiff, xmpDoc, fields) {
  const out = [];
  const make = E.readText(tiff, 'ifd0', 0x010f);
  const model = E.readText(tiff, 'ifd0', 0x0110);
  const camera = model.toLowerCase().startsWith(make.toLowerCase().split(' ')[0]) ? model : [make, model].filter(Boolean).join(' ');
  if (camera) out.push({ key: 'camera', value: camera });
  const lens = E.readText(tiff, 'exif', 0xa434) || xmpGet(xmpDoc, 'http://ns.adobe.com/exif/1.0/aux/', 'Lens');
  if (lens) out.push({ key: 'lens', value: lens });
  const shot = [0x829d, 0x829a, 0x8827, 0x920a].map((tag) => {
    const e = E.findEntry(tiff, 'exif', tag);
    if (!e?.ok) return '';
    const v = E.displayValue(tiff, 'exif', e);
    return typeof v === 'string' && v ? (tag === 0x8827 ? `ISO ${v.split(' ')[0]}` : v) : '';
  }).filter(Boolean);
  if (shot.length) out.push({ key: 'shot', value: shot.join(' · ') });
  if (fields.date) out.push({ key: 'taken', date: fields.date });
  const software = E.readText(tiff, 'ifd0', 0x0131) || xmpGet(xmpDoc, NS.xmp, 'CreatorTool');
  if (software) out.push({ key: 'software', value: software });
  return out;
}

// Cambios → bloques nuevos. Cada uno: undefined (no cambia), null (se quita)
// o el bloque nuevo (exif: TIFF; xmp: texto; irb: bloque de Photoshop).
// createExif / createXmp: si se crean cuando no había (en PNG los textos van
// en sus propios trozos y solo la ubicación necesita EXIF).
export function applyPhoto(state, changes, { createExif = true, createXmp = true } = {}) {
  const { tiff, xmpDoc, iptc } = state;
  const out = { exif: undefined, xmp: undefined, irb: undefined };
  if (changes.strip) {
    // Sin datos, pero con la orientación: si no, la foto saldría girada.
    out.exif = state.orientation > 1 && state.orientation <= 8 ? E.orientationOnly(state.orientation) : null;
    out.xmp = null;
    out.irb = null;
    return out;
  }
  const f = changes.fields;
  const has = (k) => Object.hasOwn(f, k);
  const removed = [...changes.remove];

  // EXIF
  {
    const le = tiff ? tiff.le : true;
    const enc = E.encoders(le);
    const ops = Object.fromEntries(['ifd0', 'exif', 'gps', 'interop'].map((k) => [k, { set: new Map(), remove: new Set() }]));
    const drop = new Set();
    const fresh = new Set();
    const exists = (ifd, tag) => Boolean(E.findEntry(tiff, ifd, tag));
    const text = (ifd, tag, value, xp = false) => {
      if (value) ops[ifd].set.set(tag, xp ? enc.xp(value) : enc.ascii(value));
      else ops[ifd].remove.add(tag);
    };
    if (has('title')) {
      text('ifd0', 0x010e, f.title);
      if (exists('ifd0', 0x9c9b)) text('ifd0', 0x9c9b, f.title, true);
    }
    if (has('author')) {
      text('ifd0', 0x013b, f.author);
      if (exists('ifd0', 0x9c9d)) text('ifd0', 0x9c9d, f.author, true);
    }
    if (has('copyright')) text('ifd0', 0x8298, f.copyright);
    if (has('date')) {
      const value = inputToExif(f.date);
      if (value) {
        ops.exif.set.set(0x9003, enc.ascii(value));
        if (exists('exif', 0x9004)) ops.exif.set.set(0x9004, enc.ascii(value));
      } else [0x9003, 0x9004, 0x9291, 0x9292, 0x9011, 0x9012].forEach((tag) => ops.exif.remove.add(tag));
    }
    if (changes.gps === null) drop.add('gps');
    else if (changes.gps) {
      fresh.add('gps');
      ops.gps.set = E.gpsTags(le, changes.gps);
    }
    for (const id of removed) {
      if (id === 'exif:thumb') drop.add('ifd1');
      const m = id.match(/^exif:(\w+):([0-9a-f]{4})$/);
      if (m && ops[m[1]]) ops[m[1]].remove.add(parseInt(m[2], 16));
    }
    const sets = Object.values(ops).some((o) => o.set.size);
    const anything = sets || drop.size || fresh.size || Object.values(ops).some((o) => o.remove.size);
    if (tiff && anything) out.exif = E.writeTiff(tiff, ops, { drop, fresh });
    else if (!tiff && sets) {
      if (!createExif) ['ifd0', 'exif', 'interop'].forEach((k) => ops[k].set.clear());
      if (Object.values(ops).some((o) => o.set.size)) out.exif = E.writeTiff(null, ops);
    }
  }

  // XMP
  let doc = xmpDoc ? xmpClone(xmpDoc) : null;
  let dirty = false;
  if (!doc && createXmp && ['title', 'author', 'copyright'].some((k) => has(k) && f[k])) {
    doc = emptyXmp();
    dirty = true;
  }
  if (doc) {
    if (has('title')) {
      xmpSet(doc, NS.dc, 'title', f.title, 'alt');
      if (xmpHas(xmpDoc, NS.dc, 'description')) xmpSet(doc, NS.dc, 'description', f.title, 'alt');
      dirty = true;
    }
    if (has('author')) {
      xmpSet(doc, NS.dc, 'creator', f.author, 'seq');
      dirty = true;
    }
    if (has('copyright')) {
      xmpSet(doc, NS.dc, 'rights', f.copyright, 'alt');
      dirty = true;
    }
    if (has('date')) {
      for (const [ns, local] of XMP_DATES) {
        if (!xmpHas(doc, ns, local)) continue;
        xmpSet(doc, ns, local, inputToIso(f.date));
        dirty = true;
      }
    }
    if (changes.gps !== undefined && xmpRemove(doc, isXmpGps)) dirty = true;
    for (const id of removed) {
      const m = id.match(/^xmp:(.*)\|([^|]+)$/);
      if (m && xmpRemove(doc, (ns, local) => ns === m[1] && local === m[2])) dirty = true;
    }
    if (dirty) out.xmp = xmpCount(doc) ? xmpSerialize(doc) : null;
  }

  // IPTC (solo se cambia lo que ya estaba)
  if (iptc) {
    const present = (r, d) => iptc.records.some((x) => x.record === r && x.dataset === d);
    const set = [];
    const remove = [];
    if (has('title')) [[2, 5], [2, 120]].forEach(([r, d]) => present(r, d) && set.push([r, d, f.title]));
    if (has('author') && present(2, 80)) set.push([2, 80, f.author]);
    if (has('copyright') && present(2, 116)) set.push([2, 116, f.copyright]);
    if (has('date') && (present(2, 55) || present(2, 60))) {
      const v = inputToIso(f.date);
      set.push([2, 55, v ? v.slice(0, 10).replace(/-/g, '') : ''], [2, 60, v ? v.slice(11, 19).replace(/:/g, '') : '']);
    }
    if (changes.gps !== undefined) IPTC_PLACE.forEach(([r, d]) => present(r, d) && remove.push([r, d]));
    const drop = new Set(removed.map((id) => id.match(/^iptc:(\d+)$/)?.[1]).filter(Boolean).map(Number));
    const others = removed.includes('irb:other');
    if (set.length || remove.length || drop.size || others) {
      const base = others ? { ...iptc, resources: iptc.resources.filter((r) => r.id === 0x0404) } : iptc;
      out.irb = writeIrb(base, { set, remove, drop });
    }
  }
  return out;
}

export { E as exif };
