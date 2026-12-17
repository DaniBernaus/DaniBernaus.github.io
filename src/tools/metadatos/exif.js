// EXIF (un bloque TIFF): leer todas las etiquetas y cambiarlas sin mover lo demás.
// Al escribir no se rehace el bloque: lo que no cambia se queda en su sitio (así
// no se rompen las notas del fabricante, que apuntan a posiciones fijas) y lo
// nuevo se añade al final. Lo que se quita, o se cambia de sitio, se borra con
// ceros para que no se quede escondido dentro del archivo.

import { text, utf16, toUtf8, toUtf16, latin1 } from './bytes.js';

const SIZE = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 6: 1, 7: 1, 8: 2, 9: 4, 10: 8, 11: 4, 12: 8, 13: 4, 129: 1 };

// Bloques que cuelgan de otro: [padre, etiqueta que apunta a él].
const PARENT = { exif: ['ifd0', 0x8769], gps: ['ifd0', 0x8825], interop: ['exif', 0xa005] };
const ORDER = ['interop', 'exif', 'gps', 'ifd1', 'ifd0']; // los hijos antes que el padre

// Un TIFF vacío (Intel): cabecera y un IFD0 sin etiquetas.
const EMPTY = Uint8Array.of(0x49, 0x49, 0x2a, 0, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0);

export function parseTiff(u8) {
  if (u8.length < 8) throw new Error('EXIF demasiado corto');
  const le = u8[0] === 0x49 && u8[1] === 0x49;
  if (!le && !(u8[0] === 0x4d && u8[1] === 0x4d)) throw new Error('EXIF sin cabecera TIFF');
  const view = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  if (view.getUint16(2, le) !== 42) throw new Error('EXIF sin cabecera TIFF');
  const tiff = { u8, view, le, ifds: {} };
  const seen = new Set();

  const readIfd = (name, offset) => {
    if (!offset || offset < 8 || offset + 2 > u8.length || seen.has(offset)) return;
    seen.add(offset);
    const declared = view.getUint16(offset, le);
    const count = Math.min(declared, Math.floor((u8.length - offset - 2) / 12));
    const entries = [];
    for (let i = 0; i < count; i++) {
      const p = offset + 2 + i * 12;
      const tag = view.getUint16(p, le);
      const type = view.getUint16(p + 2, le);
      const n = view.getUint32(p + 4, le);
      const size = (SIZE[type] || 0) * n;
      const inline = size <= 4;
      const pos = inline ? p + 8 : view.getUint32(p + 8, le);
      const ok = Boolean(SIZE[type]) && pos + size <= u8.length;
      entries.push({ tag, type, count: n, size, inline, pos, ok, raw: u8.slice(p + 8, p + 12) });
    }
    const nextAt = offset + 2 + count * 12;
    const next = count === declared && nextAt + 4 <= u8.length ? view.getUint32(nextAt, le) : 0;
    tiff.ifds[name] = { offset, declared, count, entries, next };
  };

  readIfd('ifd0', view.getUint32(4, le));
  const pointer = (ifd, tag) => {
    const e = tiff.ifds[ifd]?.entries.find((x) => x.tag === tag && x.ok && x.count === 1);
    if (!e) return 0;
    return e.type === 3 ? view.getUint16(e.pos, le) : view.getUint32(e.pos, le);
  };
  readIfd('exif', pointer('ifd0', 0x8769));
  readIfd('gps', pointer('ifd0', 0x8825));
  readIfd('interop', pointer('exif', 0xa005));
  readIfd('ifd1', tiff.ifds.ifd0?.next);
  return tiff;
}

export const findEntry = (tiff, ifd, tag) => tiff?.ifds[ifd]?.entries.find((e) => e.tag === tag) || null;

export function entryBytes(tiff, e) {
  return e?.ok ? tiff.u8.subarray(e.pos, e.pos + e.size) : null;
}

// El valor de una etiqueta: texto, lista de números, lista de [numerador,
// denominador] o bytes (Uint8Array). Las listas muy largas se cortan (max).
export function readValue(tiff, e, max = Infinity) {
  if (!e?.ok) return null;
  const { view, le } = tiff;
  const p = e.pos;
  const n = Math.min(e.count, max);
  const list = (step, get) => Array.from({ length: n }, (_, i) => get(p + i * step));
  switch (e.type) {
    case 2:
    case 129: {
      const bytes = entryBytes(tiff, e);
      // Algunos textos llevan varias partes separadas por \0 (el copyright: autor\0editor).
      return latin1(bytes).includes('\0')
        ? splitNul(bytes).map(text).filter((s) => s.trim()).join(' / ')
        : text(bytes);
    }
    case 1:
    case 6:
    case 7:
      return entryBytes(tiff, e);
    case 3: return list(2, (q) => view.getUint16(q, le));
    case 8: return list(2, (q) => view.getInt16(q, le));
    case 4:
    case 13: return list(4, (q) => view.getUint32(q, le));
    case 9: return list(4, (q) => view.getInt32(q, le));
    case 5: return list(8, (q) => [view.getUint32(q, le), view.getUint32(q + 4, le)]);
    case 10: return list(8, (q) => [view.getInt32(q, le), view.getInt32(q + 4, le)]);
    case 11: return list(4, (q) => view.getFloat32(q, le));
    case 12: return list(8, (q) => view.getFloat64(q, le));
    default: return null;
  }
}

function splitNul(bytes) {
  const parts = [];
  let start = 0;
  for (let i = 0; i <= bytes.length; i++) {
    if (i === bytes.length || bytes[i] === 0) {
      if (i > start) parts.push(bytes.subarray(start, i));
      start = i + 1;
    }
  }
  return parts;
}

// Texto de una etiqueta (ASCII o de las de Windows, XPTitle, XPAuthor...).
export function readText(tiff, ifd, tag) {
  const e = findEntry(tiff, ifd, tag);
  if (!e?.ok) return '';
  if (tag >= 0x9c9b && tag <= 0x9c9f) return xpText(entryBytes(tiff, e));
  if (e.type === 7 && tag === 0x9286) return userComment(entryBytes(tiff, e), tiff.le);
  const value = readValue(tiff, e);
  return typeof value === 'string' ? value.trim() : '';
}

const xpText = (bytes) => utf16(bytes, true).replace(/\0+$/, '').trim();

// UserComment: 8 bytes con el juego de caracteres y después el texto.
function userComment(bytes, le) {
  const head = latin1(bytes.subarray(0, 8));
  const body = bytes.subarray(8);
  let s;
  if (head.startsWith('UNICODE')) {
    const bom = body[0] === 0xff && body[1] === 0xfe ? true : body[0] === 0xfe && body[1] === 0xff ? false : le;
    s = utf16(body, bom);
  } else s = text(body);
  return s.replace(/\0+$/, '').trim();
}

// ---------------------------------------------------------------------------
// Escribir
// ---------------------------------------------------------------------------

// Valores ya codificados para escribir: { type, count, data }.
export function encoders(le) {
  const make = (type, count, size, fill) => {
    const data = new Uint8Array(count * size);
    const view = new DataView(data.buffer);
    fill(view);
    return { type, count, data };
  };
  return {
    ascii(s) {
      const bytes = toUtf8(s);
      const data = new Uint8Array(bytes.length + 1);
      data.set(bytes);
      return { type: 2, count: data.length, data };
    },
    // Las etiquetas de Windows (XPTitle...): UCS-2 Intel, sea cual sea el orden del TIFF.
    xp(s) {
      const bytes = toUtf16(s, true);
      const data = new Uint8Array(bytes.length + 2);
      data.set(bytes);
      return { type: 1, count: data.length, data };
    },
    byte: (values) => ({ type: 1, count: values.length, data: Uint8Array.from(values) }),
    short: (values) => make(3, values.length, 2, (v) => values.forEach((x, i) => v.setUint16(i * 2, x, le))),
    long: (values) => make(4, values.length, 4, (v) => values.forEach((x, i) => v.setUint32(i * 4, x, le))),
    rational: (pairs) => make(5, pairs.length, 8, (v) => pairs.forEach(([a, b], i) => {
      v.setUint32(i * 8, a, le);
      v.setUint32(i * 8 + 4, b, le);
    })),
  };
}

// ops: { ifd0: { set: Map(etiqueta → valor), remove: Set(etiqueta) }, exif: ..., gps: ..., ifd1: ... }
// drop: bloques que se borran enteros (con lo que cuelga de ellos).
// fresh: bloques que se empiezan de cero (el GPS al poner otra ubicación).
// tiff null: se empieza un EXIF nuevo.
export function writeTiff(tiff, ops = {}, { drop = new Set(), fresh = new Set() } = {}) {
  if (!tiff) tiff = parseTiff(EMPTY);
  const { le } = tiff;
  const base = tiff.u8.slice();
  const view = new DataView(base.buffer);
  const tail = [];
  let end = base.length;
  const append = (bytes) => {
    if (end % 2) {
      tail.push(new Uint8Array(1));
      end++;
    }
    const pos = end;
    tail.push(bytes);
    end += bytes.length;
    return pos;
  };
  const zero = (pos, size) => {
    if (pos >= 8 && size > 0 && pos < base.length) base.fill(0, pos, Math.min(base.length, pos + size));
  };
  const zeroTable = (ifd) => zero(ifd.offset, 2 + ifd.count * 12 + 4);
  const zeroValues = (ifd) => ifd.entries.forEach((e) => {
    if (!e.inline && e.ok) zero(e.pos, e.size);
  });

  const dropped = new Set(drop);
  if (dropped.has('exif')) dropped.add('interop');
  if (dropped.has('ifd0')) throw new Error('IFD0 no se puede quitar');

  const result = {}; // bloque → nueva posición (0: ya no está); sin cambios: undefined
  for (const name of ORDER) {
    const ifd = tiff.ifds[name];
    const op = ops[name] || {};
    if (dropped.has(name)) {
      if (ifd) {
        if (name === 'ifd1') {
          // La miniatura (JPEG) también se borra.
          const offset = readValue(tiff, findEntry(tiff, 'ifd1', 0x0201))?.[0];
          const length = readValue(tiff, findEntry(tiff, 'ifd1', 0x0202))?.[0];
          if (offset && length) zero(offset, length);
        }
        zeroValues(ifd);
        zeroTable(ifd);
        result[name] = 0;
      }
      continue;
    }

    let changed = false;
    let entries = ifd ? ifd.entries.map((e) => ({ ...e })) : [];
    if (ifd && fresh.has(name)) {
      zeroValues(ifd);
      entries = [];
      changed = true;
    }

    for (const tag of op.remove || []) {
      const gone = entries.filter((e) => e.tag === tag);
      if (!gone.length) continue;
      gone.forEach((e) => {
        if (!e.inline && e.ok) zero(e.pos, e.size);
      });
      entries = entries.filter((e) => e.tag !== tag);
      changed = true;
    }

    for (const [tag, value] of op.set || []) {
      const old = entries.find((e) => e.tag === tag);
      const size = value.data.length;
      const entry = { tag, type: value.type, count: value.count, size, inline: size <= 4, ok: true };
      const oldOut = old && !old.inline && old.ok;
      if (entry.inline) {
        entry.raw = new Uint8Array(4);
        entry.raw.set(value.data);
        if (oldOut) zero(old.pos, old.size);
      } else if (oldOut && old.size >= size && old.pos + old.size <= base.length && old.pos % 2 === 0) {
        base.set(value.data, old.pos);
        zero(old.pos + size, old.size - size);
        entry.pos = old.pos;
      } else {
        entry.pos = append(value.data);
        if (oldOut) zero(old.pos, old.size);
      }
      entries = entries.filter((e) => e.tag !== tag);
      entries.push(entry);
      changed = true;
    }

    // Punteros a los bloques hijos que se han movido, creado o quitado.
    for (const [child, [parent, tag]] of Object.entries(PARENT)) {
      if (parent !== name || result[child] === undefined) continue;
      const current = entries.find((e) => e.tag === tag);
      const currentValue = current ? new DataView(current.raw.buffer).getUint32(0, le) : 0;
      if (current && current.inline && currentValue === result[child]) continue;
      entries = entries.filter((e) => e.tag !== tag);
      if (result[child]) {
        const raw = new Uint8Array(4);
        new DataView(raw.buffer).setUint32(0, result[child], le);
        entries.push({ tag, type: 4, count: 1, size: 4, inline: true, ok: true, raw });
      }
      changed = true;
    }
    let next = ifd ? ifd.next : 0;
    if (name === 'ifd0' && result.ifd1 !== undefined && result.ifd1 !== next) {
      next = result.ifd1;
      changed = true;
    }
    if (!changed) continue;

    if (!entries.length && name !== 'ifd0') {
      if (ifd) zeroTable(ifd);
      result[name] = ifd ? 0 : undefined;
      continue;
    }
    entries.sort((a, b) => a.tag - b.tag);
    const table = new Uint8Array(2 + entries.length * 12 + 4);
    const tv = new DataView(table.buffer);
    tv.setUint16(0, entries.length, le);
    entries.forEach((e, i) => {
      const p = 2 + i * 12;
      tv.setUint16(p, e.tag, le);
      tv.setUint16(p + 2, e.type, le);
      tv.setUint32(p + 4, e.count, le);
      if (e.inline) table.set(e.raw, p + 8);
      else tv.setUint32(p + 8, e.pos, le);
    });
    tv.setUint32(2 + entries.length * 12, next, le);
    if (ifd && entries.length <= ifd.count && ifd.count === ifd.declared) {
      zeroTable(ifd);
      base.set(table, ifd.offset);
      result[name] = ifd.offset;
    } else {
      if (ifd) zeroTable(ifd);
      result[name] = append(table);
    }
  }
  if (result.ifd0 !== undefined) view.setUint32(4, result.ifd0, le);
  const out = new Uint8Array(end);
  out.set(base);
  let offset = base.length;
  for (const part of tail) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

// Un EXIF nuevo solo con la orientación (para "Quitar todos los datos" sin que
// la foto salga girada).
export function orientationOnly(orientation) {
  const e = encoders(true);
  return writeTiff(null, { ifd0: { set: new Map([[0x0112, e.short([orientation])]]) } });
}

// ---------------------------------------------------------------------------
// Para enseñar
// ---------------------------------------------------------------------------

const NAMES = {
  ifd0: {
    0x000b: 'ProcessingSoftware', 0x00fe: 'SubfileType', 0x0100: 'ImageWidth', 0x0101: 'ImageHeight', 0x0102: 'BitsPerSample',
    0x0103: 'Compression', 0x0106: 'PhotometricInterpretation', 0x010d: 'DocumentName', 0x010e: 'ImageDescription', 0x010f: 'Make',
    0x0110: 'Model', 0x0111: 'StripOffsets', 0x0112: 'Orientation', 0x0115: 'SamplesPerPixel', 0x0116: 'RowsPerStrip',
    0x0117: 'StripByteCounts', 0x011a: 'XResolution', 0x011b: 'YResolution', 0x011c: 'PlanarConfiguration', 0x0128: 'ResolutionUnit',
    0x012d: 'TransferFunction', 0x0131: 'Software', 0x0132: 'ModifyDate', 0x013b: 'Artist', 0x013c: 'HostComputer',
    0x013e: 'WhitePoint', 0x013f: 'PrimaryChromaticities', 0x0201: 'ThumbnailOffset', 0x0202: 'ThumbnailLength',
    0x0211: 'YCbCrCoefficients', 0x0212: 'YCbCrSubSampling', 0x0213: 'YCbCrPositioning', 0x0214: 'ReferenceBlackWhite',
    0x02bc: 'ApplicationNotes', 0x4746: 'Rating', 0x4749: 'RatingPercent', 0x8298: 'Copyright', 0x83bb: 'IPTC-NAA',
    0x8773: 'ICC_Profile', 0x9c9b: 'XPTitle', 0x9c9c: 'XPComment', 0x9c9d: 'XPAuthor', 0x9c9e: 'XPKeywords', 0x9c9f: 'XPSubject',
    0xa480: 'GDALMetadata', 0xc4a5: 'PrintIM', 0xc612: 'DNGVersion', 0xea1c: 'Padding', 0xea1d: 'OffsetSchema',
  },
  exif: {
    0x829a: 'ExposureTime', 0x829d: 'FNumber', 0x8822: 'ExposureProgram', 0x8824: 'SpectralSensitivity', 0x8827: 'ISO',
    0x8830: 'SensitivityType', 0x8831: 'StandardOutputSensitivity', 0x8832: 'RecommendedExposureIndex', 0x9000: 'ExifVersion',
    0x9003: 'DateTimeOriginal', 0x9004: 'CreateDate', 0x9010: 'OffsetTime', 0x9011: 'OffsetTimeOriginal', 0x9012: 'OffsetTimeDigitized',
    0x9101: 'ComponentsConfiguration', 0x9102: 'CompressedBitsPerPixel', 0x9201: 'ShutterSpeedValue', 0x9202: 'ApertureValue',
    0x9203: 'BrightnessValue', 0x9204: 'ExposureCompensation', 0x9205: 'MaxApertureValue', 0x9206: 'SubjectDistance',
    0x9207: 'MeteringMode', 0x9208: 'LightSource', 0x9209: 'Flash', 0x920a: 'FocalLength', 0x9214: 'SubjectArea',
    0x927c: 'MakerNote', 0x9286: 'UserComment', 0x9290: 'SubSecTime', 0x9291: 'SubSecTimeOriginal', 0x9292: 'SubSecTimeDigitized',
    0x9400: 'AmbientTemperature', 0x9401: 'Humidity', 0x9402: 'Pressure', 0x9403: 'WaterDepth', 0x9404: 'Acceleration',
    0x9405: 'CameraElevationAngle', 0xa000: 'FlashpixVersion', 0xa001: 'ColorSpace', 0xa002: 'ExifImageWidth',
    0xa003: 'ExifImageHeight', 0xa004: 'RelatedSoundFile', 0xa20b: 'FlashEnergy', 0xa20e: 'FocalPlaneXResolution',
    0xa20f: 'FocalPlaneYResolution', 0xa210: 'FocalPlaneResolutionUnit', 0xa214: 'SubjectLocation', 0xa215: 'ExposureIndex',
    0xa217: 'SensingMethod', 0xa300: 'FileSource', 0xa301: 'SceneType', 0xa302: 'CFAPattern', 0xa401: 'CustomRendered',
    0xa402: 'ExposureMode', 0xa403: 'WhiteBalance', 0xa404: 'DigitalZoomRatio', 0xa405: 'FocalLengthIn35mmFormat',
    0xa406: 'SceneCaptureType', 0xa407: 'GainControl', 0xa408: 'Contrast', 0xa409: 'Saturation', 0xa40a: 'Sharpness',
    0xa40c: 'SubjectDistanceRange', 0xa420: 'ImageUniqueID', 0xa430: 'OwnerName', 0xa431: 'SerialNumber', 0xa432: 'LensInfo',
    0xa433: 'LensMake', 0xa434: 'LensModel', 0xa435: 'LensSerialNumber', 0xa436: 'ImageTitle', 0xa437: 'Photographer',
    0xa438: 'ImageEditor', 0xa439: 'CameraFirmware', 0xa43a: 'RAWDevelopingSoftware', 0xa43b: 'ImageEditingSoftware',
    0xa43c: 'MetadataEditingSoftware', 0xa460: 'CompositeImage', 0xa461: 'CompositeImageCount', 0xa462: 'CompositeImageExposureTimes',
    0xa500: 'Gamma', 0xea1c: 'Padding', 0xea1d: 'OffsetSchema',
  },
  gps: {
    0x00: 'GPSVersionID', 0x01: 'GPSLatitudeRef', 0x02: 'GPSLatitude', 0x03: 'GPSLongitudeRef', 0x04: 'GPSLongitude',
    0x05: 'GPSAltitudeRef', 0x06: 'GPSAltitude', 0x07: 'GPSTimeStamp', 0x08: 'GPSSatellites', 0x09: 'GPSStatus',
    0x0a: 'GPSMeasureMode', 0x0b: 'GPSDOP', 0x0c: 'GPSSpeedRef', 0x0d: 'GPSSpeed', 0x0e: 'GPSTrackRef', 0x0f: 'GPSTrack',
    0x10: 'GPSImgDirectionRef', 0x11: 'GPSImgDirection', 0x12: 'GPSMapDatum', 0x13: 'GPSDestLatitudeRef', 0x14: 'GPSDestLatitude',
    0x15: 'GPSDestLongitudeRef', 0x16: 'GPSDestLongitude', 0x17: 'GPSDestBearingRef', 0x18: 'GPSDestBearing',
    0x19: 'GPSDestDistanceRef', 0x1a: 'GPSDestDistance', 0x1b: 'GPSProcessingMethod', 0x1c: 'GPSAreaInformation',
    0x1d: 'GPSDateStamp', 0x1e: 'GPSDifferential', 0x1f: 'GPSHPositioningError',
  },
  interop: { 0x0001: 'InteropIndex', 0x0002: 'InteropVersion', 0x1000: 'RelatedImageFileFormat', 0x1001: 'RelatedImageWidth', 0x1002: 'RelatedImageHeight' },
};
NAMES.ifd1 = NAMES.ifd0;

// Etiquetas que no se enseñan (son la estructura del propio bloque).
const HIDDEN = new Set([0x8769, 0x8825, 0xa005, 0x0201, 0x0202]);
const ORIENTATION = ['', 'Horizontal (normal)', 'Mirror horizontal', 'Rotate 180', 'Mirror vertical', 'Mirror horizontal and rotate 270 CW', 'Rotate 90 CW', 'Mirror horizontal and rotate 90 CW', 'Rotate 270 CW'];

export const tagName = (ifd, tag) => NAMES[ifd]?.[tag] || `Tag 0x${tag.toString(16).padStart(4, '0')}`;

const num = (x) => (Number.isInteger(x) ? String(x) : String(Number(x.toPrecision(6))));
const ratio = ([a, b]) => (b ? a / b : NaN);

// Valor de una etiqueta para enseñarlo: texto o { size } (datos binarios).
export function displayValue(tiff, ifd, e) {
  if (!e.ok) return { size: e.size };
  const tag = e.tag;
  if (tag >= 0x9c9b && tag <= 0x9c9f) return xpText(entryBytes(tiff, e));
  if (tag === 0x9286) return userComment(entryBytes(tiff, e), tiff.le);
  if (tag === 0x927c || tag === 0xc4a5 || tag === 0x8773 || tag === 0x83bb || tag === 0x02bc || tag === 0xea1c) return { size: e.size };
  const value = readValue(tiff, e, 64);
  if (typeof value === 'string') return value.trim();
  if (value instanceof Uint8Array) {
    // Versiones ('0232') y textos cortos en bytes.
    if (value.length <= 64 && value.every((b) => b === 0 || (b >= 32 && b < 127))) {
      const s = latin1(value).replace(/\0+$/, '');
      if (s && !s.includes('\0')) return s;
    }
    if ((tag === 0x0000 && ifd === 'gps') || value.length <= 8) return Array.from(value).join(' ');
    return { size: e.size };
  }
  if (!Array.isArray(value)) return '';
  if (ifd === 'gps' && (tag === 2 || tag === 4 || tag === 0x14 || tag === 0x16) && value.length === 3) {
    const [d, m, s] = value.map(ratio);
    return `${num(d)}° ${num(m)}' ${num(Number(s.toFixed(3)))}"`;
  }
  if (ifd === 'gps' && tag === 7 && value.length === 3) {
    return value.map(ratio).map((x, i) => (i < 2 ? String(Math.round(x)).padStart(2, '0') : num(Number(x.toFixed(2))).padStart(2, '0'))).join(':');
  }
  if (tag === 0x0112 && ORIENTATION[value[0]]) return `${value[0]} · ${ORIENTATION[value[0]]}`;
  if (tag === 0x829a && value.length === 1) {
    const [a, b] = value[0];
    if (a && b && a < b) return `1/${num(Number((b / a).toFixed(1)))} s`;
    return `${num(ratio(value[0]))} s`;
  }
  if (tag === 0x829d && value.length === 1) return `f/${num(Number(ratio(value[0]).toFixed(1)))}`;
  if ((tag === 0x920a || tag === 0xa405) && value.length === 1) return `${num(Number((Array.isArray(value[0]) ? ratio(value[0]) : value[0]).toFixed(2)))} mm`;
  if (e.count > 64) return { size: e.size };
  const parts = value.map((v) => (Array.isArray(v) ? (v[1] === 1 ? String(v[0]) : num(ratio(v))) : num(v)));
  return parts.join(' ');
}

// Para la lista "Todos los datos": [{ ifd, tag, entry, key, value }]
export function listTags(tiff) {
  const out = [];
  for (const ifd of ['ifd0', 'exif', 'interop', 'gps']) {
    for (const e of tiff.ifds[ifd]?.entries || []) {
      if (HIDDEN.has(e.tag) && ifd !== 'gps') continue;
      out.push({ ifd, tag: e.tag, entry: e, key: tagName(ifd, e.tag), value: displayValue(tiff, ifd, e) });
    }
  }
  return out;
}

// La miniatura (JPEG dentro de IFD1), si la hay.
export function thumbnail(tiff) {
  const offset = readValue(tiff, findEntry(tiff, 'ifd1', 0x0201))?.[0];
  const length = readValue(tiff, findEntry(tiff, 'ifd1', 0x0202))?.[0];
  if (!offset || !length || offset + length > tiff.u8.length) return null;
  const bytes = tiff.u8.subarray(offset, offset + length);
  return bytes[0] === 0xff && bytes[1] === 0xd8 ? bytes : null;
}

// Ubicación del GPS en grados con decimales, o null.
export function gpsOf(tiff) {
  if (!tiff?.ifds.gps) return null;
  const value = (tag) => readValue(tiff, findEntry(tiff, 'gps', tag));
  const degrees = (v) => (Array.isArray(v) && v.length ? v.reduce((sum, pair, i) => sum + (pair[1] ? pair[0] / pair[1] : 0) / 60 ** i, 0) : NaN);
  let lat = degrees(value(2));
  let lon = degrees(value(4));
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || (lat === 0 && lon === 0) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  if (/^S/i.test(value(1) || '')) lat = -lat;
  if (/^W/i.test(value(3) || '')) lon = -lon;
  return { lat, lon };
}

// GPS nuevo: versión, latitud y longitud (grados, minutos y segundos).
export function gpsTags(le, { lat, lon }) {
  const e = encoders(le);
  const dms = (value) => {
    const abs = Math.abs(value);
    const d = Math.floor(abs);
    const m = Math.floor((abs - d) * 60);
    const s = Math.round(((abs - d) * 60 - m) * 60 * 10000);
    return [[d, 1], [m, 1], [s, 10000]];
  };
  return new Map([
    [0x00, e.byte([2, 3, 0, 0])],
    [0x01, e.ascii(lat < 0 ? 'S' : 'N')],
    [0x02, e.rational(dms(lat))],
    [0x03, e.ascii(lon < 0 ? 'W' : 'E')],
    [0x04, e.rational(dms(lon))],
  ]);
}

export const tagsIn = (tiff, ifd) => tiff?.ifds[ifd]?.entries.length || 0;
