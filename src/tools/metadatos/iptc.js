// IPTC dentro del bloque de Photoshop (APP13 de los JPEG): los datos que usan
// las agencias y los periódicos (autor, titular, copyright, lugar...).

import { concat, latin1, text, toUtf8, u16be, u32be, readU16be, readU32be } from './bytes.js';

// Recursos de Photoshop ("8BIM"): [{ sig, id, name, data }]
export function parseIrb(u8) {
  const out = [];
  let p = 0;
  while (p + 12 <= u8.length) {
    const sig = latin1(u8, p, p + 4);
    if (!/^(8BIM|MeSa|PHUT|AgHg|DCSR)$/.test(sig)) break;
    const id = readU16be(u8, p + 4);
    const nameLength = u8[p + 6];
    let q = p + 7 + nameLength;
    if (q % 2) q++;
    const size = readU32be(u8, q);
    const start = q + 4;
    if (start + size > u8.length) break;
    out.push({ sig, id, name: u8.slice(p + 6, p + 7 + nameLength), data: u8.subarray(start, start + size) });
    p = start + size + (size % 2);
  }
  return out;
}

export function buildIrb(resources) {
  const parts = [];
  for (const r of resources) {
    // Nombre en Pascal (byte de longitud + letras), rellenado hasta un número par.
    const name = r.name.length % 2 ? concat([r.name, new Uint8Array(1)]) : r.name;
    parts.push(Uint8Array.from(r.sig, (c) => c.charCodeAt(0)), u16be(r.id), name, u32be(r.data.length), r.data);
    if (r.data.length % 2) parts.push(new Uint8Array(1));
  }
  return concat(parts);
}

// Registros IPTC: [{ record, dataset, data }]
export function parseIptc(u8) {
  const out = [];
  let p = 0;
  while (p + 5 <= u8.length && u8[p] === 0x1c) {
    const record = u8[p + 1];
    const dataset = u8[p + 2];
    let size = readU16be(u8, p + 3);
    let start = p + 5;
    if (size & 0x8000) {
      const n = size & 0x7fff;
      size = 0;
      for (let i = 0; i < n; i++) size = size * 256 + u8[start + i];
      start += n;
    }
    if (start + size > u8.length) break;
    out.push({ record, dataset, data: u8.subarray(start, start + size) });
    p = start + size;
  }
  return out;
}

export function buildIptc(records) {
  const parts = [];
  for (const r of records) {
    if (r.data.length > 0x7fff) {
      parts.push(Uint8Array.of(0x1c, r.record, r.dataset, 0x80, 4), u32be(r.data.length), r.data);
    } else parts.push(Uint8Array.of(0x1c, r.record, r.dataset), u16be(r.data.length), r.data);
  }
  return concat(parts);
}

const NAMES = {
  '1:90': 'CodedCharacterSet', '2:0': 'ApplicationRecordVersion', '2:5': 'ObjectName', '2:7': 'EditStatus', '2:10': 'Urgency',
  '2:12': 'SubjectReference', '2:15': 'Category', '2:20': 'SupplementalCategories', '2:22': 'FixtureIdentifier', '2:25': 'Keywords',
  '2:26': 'ContentLocationCode', '2:27': 'ContentLocationName', '2:30': 'ReleaseDate', '2:35': 'ReleaseTime', '2:37': 'ExpirationDate',
  '2:40': 'SpecialInstructions', '2:55': 'DateCreated', '2:60': 'TimeCreated', '2:62': 'DigitalCreationDate',
  '2:63': 'DigitalCreationTime', '2:65': 'OriginatingProgram', '2:70': 'ProgramVersion', '2:75': 'ObjectCycle', '2:80': 'By-line',
  '2:85': 'By-lineTitle', '2:90': 'City', '2:92': 'Sub-location', '2:95': 'Province-State', '2:100': 'Country-PrimaryLocationCode',
  '2:101': 'Country-PrimaryLocationName', '2:103': 'OriginalTransmissionReference', '2:105': 'Headline', '2:110': 'Credit',
  '2:115': 'Source', '2:116': 'CopyrightNotice', '2:118': 'Contact', '2:120': 'Caption-Abstract', '2:122': 'Writer-Editor',
  '2:135': 'LanguageIdentifier',
};

export const iptcName = (record, dataset) => NAMES[`${record}:${dataset}`] || `IPTC ${record}:${dataset}`;

// Lee el bloque de Photoshop: los recursos y, dentro del 0x0404, los registros IPTC.
export function readIrb(u8) {
  const resources = parseIrb(u8);
  const iptcResource = resources.find((r) => r.id === 0x0404);
  const records = iptcResource ? parseIptc(iptcResource.data) : [];
  return { resources, records };
}

// Texto de un registro: UTF-8 si el registro 1:90 lo dice (o si lo parece).
export const iptcText = (data) => text(data).replace(/\0+$/, '').trim();

export function iptcGet(irb, record, dataset) {
  const r = irb?.records.find((x) => x.record === record && x.dataset === dataset);
  return r ? iptcText(r.data) : '';
}

// Cambia registros (set: [[record, dataset, texto]]; texto vacío = quitar) y
// quita los de remove ([[record, dataset]]). Devuelve el bloque de Photoshop
// nuevo, o null si se queda vacío.
// drop: posiciones (en irb.records) de registros sueltos que se quitan.
export function writeIrb(irb, { set = [], remove = [], drop = new Set() }) {
  let records = irb.records.filter((x, i) => !drop.has(i));
  const key = (r, d) => `${r}:${d}`;
  const gone = new Set(remove.map(([r, d]) => key(r, d)).concat(set.map(([r, d]) => key(r, d))));
  records = records.filter((x) => !gone.has(key(x.record, x.dataset)));
  let utf8 = false;
  for (const [record, dataset, value] of set) {
    if (!value) continue;
    records.push({ record, dataset, data: toUtf8(value) });
    if (/[^\x00-\x7f]/.test(value)) utf8 = true;
  }
  // Juego de caracteres UTF-8 (ESC % G) si hace falta.
  if (utf8 && !records.some((x) => x.record === 1 && x.dataset === 90)) {
    records.push({ record: 1, dataset: 90, data: Uint8Array.of(0x1b, 0x25, 0x47) });
  }
  records.sort((a, b) => a.record - b.record || (a.record === 2 && a.dataset === 0 ? -1 : b.record === 2 && b.dataset === 0 ? 1 : 0));
  const meaningful = records.some((x) => !(x.record === 1 && x.dataset === 90) && !(x.record === 2 && x.dataset === 0));
  let resources = irb.resources.filter((r) => r.id !== 0x0404 && r.id !== 0x0425); // 0x0425: huella del IPTC antiguo
  if (meaningful) {
    const data = buildIptc(records);
    resources = [{ sig: '8BIM', id: 0x0404, name: Uint8Array.of(0), data }, ...resources];
  }
  return resources.length ? buildIrb(resources) : null;
}

// Quita del bloque de Photoshop todo lo que no es IPTC (miniatura, ajustes de
// impresión, rutas...). null si no queda nada.
export function irbWithoutOthers(irb) {
  const keep = irb.resources.filter((r) => r.id === 0x0404);
  return keep.length ? buildIrb(keep) : null;
}
