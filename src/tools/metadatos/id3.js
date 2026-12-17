// MP3: etiquetas ID3v2 (al principio), ID3v1 (los últimos 128 bytes) y APEv2
// (antes del ID3v1, si la hay). El sonido se copia tal cual (sin leerlo: es un
// trozo del archivo original).

import {
  readBytes, concat, latin1, utf8, utf16, toLatin1, toUtf8, toUtf16, isLatin1, inflate,
  startsWith, readU32be, readU32le, readU24be,
} from './bytes.js';

export const GENRES = [
  'Blues', 'Classic Rock', 'Country', 'Dance', 'Disco', 'Funk', 'Grunge', 'Hip-Hop', 'Jazz', 'Metal', 'New Age', 'Oldies', 'Other',
  'Pop', 'R&B', 'Rap', 'Reggae', 'Rock', 'Techno', 'Industrial', 'Alternative', 'Ska', 'Death Metal', 'Pranks', 'Soundtrack',
  'Euro-Techno', 'Ambient', 'Trip-Hop', 'Vocal', 'Jazz+Funk', 'Fusion', 'Trance', 'Classical', 'Instrumental', 'Acid', 'House',
  'Game', 'Sound Clip', 'Gospel', 'Noise', 'Alternative Rock', 'Bass', 'Soul', 'Punk', 'Space', 'Meditative', 'Instrumental Pop',
  'Instrumental Rock', 'Ethnic', 'Gothic', 'Darkwave', 'Techno-Industrial', 'Electronic', 'Pop-Folk', 'Eurodance', 'Dream',
  'Southern Rock', 'Comedy', 'Cult', 'Gangsta', 'Top 40', 'Christian Rap', 'Pop/Funk', 'Jungle', 'Native American', 'Cabaret',
  'New Wave', 'Psychedelic', 'Rave', 'Showtunes', 'Trailer', 'Lo-Fi', 'Tribal', 'Acid Punk', 'Acid Jazz', 'Polka', 'Retro',
  'Musical', 'Rock & Roll', 'Hard Rock', 'Folk', 'Folk-Rock', 'National Folk', 'Swing', 'Fast Fusion', 'Bebop', 'Latin', 'Revival',
  'Celtic', 'Bluegrass', 'Avantgarde', 'Gothic Rock', 'Progressive Rock', 'Psychedelic Rock', 'Symphonic Rock', 'Slow Rock',
  'Big Band', 'Chorus', 'Easy Listening', 'Acoustic', 'Humour', 'Speech', 'Chanson', 'Opera', 'Chamber Music', 'Sonata', 'Symphony',
  'Booty Bass', 'Primus', 'Porn Groove', 'Satire', 'Slow Jam', 'Club', 'Tango', 'Samba', 'Folklore', 'Ballad', 'Power Ballad',
  'Rhythmic Soul', 'Freestyle', 'Duet', 'Punk Rock', 'Drum Solo', 'A Cappella', 'Euro-House', 'Dance Hall', 'Goa', 'Drum & Bass',
  'Club-House', 'Hardcore Techno', 'Terror', 'Indie', 'BritPop', 'Negerpunk', 'Polsk Punk', 'Beat', 'Christian Gangsta Rap',
  'Heavy Metal', 'Black Metal', 'Crossover', 'Contemporary Christian', 'Christian Rock', 'Merengue', 'Salsa', 'Thrash Metal',
  'Anime', 'Jpop', 'Synthpop', 'Abstract', 'Art Rock', 'Baroque', 'Bhangra', 'Big Beat', 'Breakbeat', 'Chillout', 'Downtempo',
  'Dub', 'EBM', 'Eclectic', 'Electro', 'Electroclash', 'Emo', 'Experimental', 'Garage', 'Global', 'IDM', 'Illbient',
  'Industro-Goth', 'Jam Band', 'Krautrock', 'Leftfield', 'Lounge', 'Math Rock', 'New Romantic', 'Nu-Breakz', 'Post-Punk',
  'Post-Rock', 'Psytrance', 'Shoegaze', 'Space Rock', 'Trop Rock', 'World Music', 'Neoclassical', 'Audiobook', 'Audio Theatre',
  'Neue Deutsche Welle', 'Podcast', 'Indie Rock', 'G-Funk', 'Dubstep', 'Garage Rock', 'Psybient',
];

export const AUDIO_FIELDS = ['title', 'artist', 'album', 'albumArtist', 'year', 'track', 'disc', 'genre', 'composer', 'comment'];

// Marcos ID3 de cada campo.
const LINK = {
  TIT2: 'title', TPE1: 'artist', TALB: 'album', TPE2: 'albumArtist', TYER: 'year', TDRC: 'year', TDAT: 'year', TIME: 'year',
  TRCK: 'track', TPOS: 'disc', TCON: 'genre', TCOM: 'composer',
};
const FIELD_FRAME = { title: 'TIT2', artist: 'TPE1', album: 'TALB', albumArtist: 'TPE2', track: 'TRCK', disc: 'TPOS', genre: 'TCON', composer: 'TCOM' };
const NAMES = {
  TIT1: 'Grouping', TIT2: 'Title', TIT3: 'Subtitle', TPE1: 'Artist', TPE2: 'AlbumArtist', TPE3: 'Conductor', TPE4: 'Remixer',
  TALB: 'Album', TYER: 'Year', TDAT: 'Date', TIME: 'Time', TDRC: 'RecordingTime', TDRL: 'ReleaseTime', TDOR: 'OriginalReleaseTime',
  TORY: 'OriginalReleaseYear', TRCK: 'Track', TPOS: 'Disc', TCON: 'Genre', TCOM: 'Composer', TEXT: 'Lyricist', TCOP: 'Copyright',
  TPUB: 'Publisher', TENC: 'EncodedBy', TSSE: 'EncoderSettings', TBPM: 'BPM', TKEY: 'InitialKey', TLAN: 'Language', TLEN: 'Length',
  TMED: 'Media', TSRC: 'ISRC', TCMP: 'Compilation', TSOA: 'AlbumSortOrder', TSOP: 'PerformerSortOrder', TSOT: 'TitleSortOrder',
  TSO2: 'AlbumArtistSortOrder', TSOC: 'ComposerSortOrder', TOPE: 'OriginalArtist', TOAL: 'OriginalAlbum', TFLT: 'FileType',
  TOWN: 'FileOwner', TDEN: 'EncodingTime', TDTG: 'TaggingTime', TMOO: 'Mood', TIPL: 'InvolvedPeople', TMCL: 'MusicianCredits',
  TXXX: 'UserText', COMM: 'Comment', USLT: 'Lyrics', SYLT: 'SyncedLyrics', APIC: 'Picture', PRIV: 'Private', UFID: 'UniqueFileID',
  WXXX: 'UserURL', WCOM: 'CommercialURL', WCOP: 'CopyrightURL', WOAF: 'FileURL', WOAR: 'ArtistURL', WOAS: 'SourceURL',
  WORS: 'RadioURL', WPAY: 'PaymentURL', WPUB: 'PublisherURL', POPM: 'Popularimeter', PCNT: 'PlayCounter', GEOB: 'Object',
  MCDI: 'MusicCDIdentifier', RVA2: 'Volume', CHAP: 'Chapter', CTOC: 'TableOfContents', GRP1: 'Grouping', MVNM: 'Movement',
};
// ID3v2.2 (identificadores de 3 letras) → v2.3.
const V22 = {
  TT1: 'TIT1', TT2: 'TIT2', TT3: 'TIT3', TP1: 'TPE1', TP2: 'TPE2', TP3: 'TPE3', TP4: 'TPE4', TAL: 'TALB', TYE: 'TYER', TDA: 'TDAT',
  TIM: 'TIME', TRK: 'TRCK', TPA: 'TPOS', TCO: 'TCON', TCM: 'TCOM', TXT: 'TEXT', TCR: 'TCOP', TPB: 'TPUB', TEN: 'TENC', TSS: 'TSSE',
  TBP: 'TBPM', TKE: 'TKEY', TLA: 'TLAN', TLE: 'TLEN', TMT: 'TMED', TRC: 'TSRC', TOA: 'TOPE', TOT: 'TOAL', TOR: 'TORY', TXX: 'TXXX',
  COM: 'COMM', ULT: 'USLT', PIC: 'APIC', WXX: 'WXXX', WAR: 'WOAR', WAS: 'WOAS', WAF: 'WOAF', WCM: 'WCOM', WCP: 'WCOP', WPB: 'WPUB',
  UFI: 'UFID', POP: 'POPM', CNT: 'PCNT', GEO: 'GEOB', MCI: 'MCDI', TCP: 'TCMP',
};

const syncsafe = (u8, p) => ((u8[p] & 0x7f) << 21) | ((u8[p + 1] & 0x7f) << 14) | ((u8[p + 2] & 0x7f) << 7) | (u8[p + 3] & 0x7f);
const toSyncsafe = (n) => Uint8Array.of((n >>> 21) & 0x7f, (n >>> 14) & 0x7f, (n >>> 7) & 0x7f, n & 0x7f);

// Quita la "desincronización" (un 0x00 que se mete detrás de cada 0xFF).
function resync(u8) {
  const out = new Uint8Array(u8.length);
  let n = 0;
  for (let i = 0; i < u8.length; i++) {
    out[n++] = u8[i];
    if (u8[i] === 0xff && u8[i + 1] === 0) i++;
  }
  return out.subarray(0, n);
}

// ---------------------------------------------------------------------------
// Textos de los marcos
// ---------------------------------------------------------------------------
function decode(enc, bytes) {
  if (enc === 0) return latin1(bytes);
  if (enc === 3) return utf8(bytes);
  if (enc === 2) return utf16(bytes, false);
  // 1: UTF-16 con BOM (cada texto lleva el suyo)
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return utf16(bytes.subarray(2), false);
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return utf16(bytes.subarray(2), true);
  return utf16(bytes, true);
}

// Texto terminado en \0 (o \0\0 en UTF-16) desde p: [texto, siguiente posición].
function terminated(enc, u8, p) {
  const wide = enc === 1 || enc === 2;
  let q = p;
  if (wide) {
    while (q + 1 < u8.length && (u8[q] || u8[q + 1])) q += 2;
    return [decode(enc, u8.subarray(p, q)), Math.min(u8.length, q + 2)];
  }
  while (q < u8.length && u8[q]) q++;
  return [decode(enc, u8.subarray(p, q)), Math.min(u8.length, q + 1)];
}

// Valores de un marco de texto (v2.4 permite varios separados por \0).
function textValues(data) {
  if (!data.length) return [];
  const s = decode(data[0], data.subarray(1));
  return s.split('\0').map((x) => x.trim()).filter(Boolean);
}

export function genreName(value) {
  // '(17)', '17', '(17)Rock' o el nombre.
  return value.replace(/^\((\d+)\)(.*)$/, (_, n, rest) => rest || GENRES[n] || n).replace(/^(\d+)$/, (_, n) => GENRES[n] || n);
}

// Lo que se enseña de cada marco: texto, { size } o { size, image }.
function frameValue(frame) {
  const { id, data } = frame;
  if (!data) return { size: frame.body.length };
  const enc = data[0];
  if (id === 'TXXX') {
    const [desc, p] = terminated(enc, data, 1);
    return `${desc}: ${decode(enc, data.subarray(p)).replace(/\0+$/, '')}`;
  }
  if (id[0] === 'T') {
    const values = textValues(data);
    return (id === 'TCON' ? values.map(genreName) : values).join(' / ');
  }
  if (id === 'COMM' || id === 'USLT') {
    const [desc, p] = terminated(enc, data, 4);
    const body = decode(enc, data.subarray(p)).replace(/\0+$/, '');
    const s = desc ? `${desc}: ${body}` : body;
    return s.length > 500 ? `${s.slice(0, 500)}…` : s;
  }
  if (id === 'APIC') {
    const picture = readPicture(data);
    return { size: picture?.data.length || data.length, image: picture?.data };
  }
  if (id === 'WXXX') {
    const [desc, p] = terminated(enc, data, 1);
    return `${desc ? `${desc}: ` : ''}${latin1(data.subarray(p)).replace(/\0+$/, '')}`;
  }
  if (id[0] === 'W') return latin1(data).replace(/\0+$/, '');
  if (id === 'PRIV' || id === 'UFID' || id === 'POPM') {
    const z = data.indexOf(0);
    const owner = latin1(data.subarray(0, z < 0 ? data.length : z));
    return `${owner} (${data.length - owner.length - 1} B)`;
  }
  return { size: data.length };
}

// APIC: codificación, tipo MIME\0, tipo de imagen, descripción\0, imagen.
function readPicture(data) {
  const enc = data[0];
  let p = 1;
  const z = data.indexOf(0, p);
  if (z < 0) return null;
  const mime = latin1(data.subarray(p, z)).toLowerCase();
  p = z + 1;
  const type = data[p];
  const [, after] = terminated(enc, data, p + 1);
  const bytes = data.subarray(after);
  const sniffed = bytes[0] === 0x89 && bytes[1] === 0x50 ? 'image/png' : bytes[0] === 0xff && bytes[1] === 0xd8 ? 'image/jpeg' : '';
  return { type, mime: sniffed || (mime.includes('/') ? mime : `image/${mime.replace('jpg', 'jpeg') || 'jpeg'}`), data: bytes };
}

// ---------------------------------------------------------------------------
// Leer
// ---------------------------------------------------------------------------

// Etiqueta ID3v2 al principio de u8 (la cabecera y lo que ocupa ya se saben).
async function parseTag(u8) {
  const version = u8[3];
  const flags = u8[5];
  const size = syncsafe(u8, 6);
  let body = u8.subarray(10, 10 + size);
  if (version < 4 && flags & 0x80) body = resync(body);
  let p = 0;
  if (version === 3 && flags & 0x40) p = 4 + readU32be(body, 0);
  if (version === 4 && flags & 0x40) p = syncsafe(body, 0);
  const frames = [];
  const valid = (q) => q + 10 <= body.length && /^[A-Z0-9]{4}$/.test(latin1(body, q, q + 4));
  while (p < body.length) {
    if (version === 2) {
      if (p + 6 > body.length || !/^[A-Z0-9]{3}$/.test(latin1(body, p, p + 3))) break;
      const id3 = latin1(body, p, p + 3);
      const length = readU24be(body, p + 3);
      const data = body.subarray(p + 6, p + 6 + length);
      let id = V22[id3] || id3;
      let payload = data;
      if (id3 === 'PIC' && data.length > 5) {
        // PIC: formato de 3 letras ('JPG') en vez del tipo MIME.
        const format = latin1(data, 1, 4).toLowerCase();
        payload = concat([data.subarray(0, 1), toLatin1(`image/${format === 'jpg' ? 'jpeg' : format}`), Uint8Array.of(0), data.subarray(4)]);
      }
      frames.push({ id, flags: 0, body: payload, data: payload, fromV22: !V22[id3] });
      p += 6 + length;
      continue;
    }
    if (!valid(p)) break;
    const id = latin1(body, p, p + 4);
    let length = version === 4 ? syncsafe(body, p + 4) : readU32be(body, p + 4);
    // iTunes escribía v2.4 con tamaños normales (no "syncsafe").
    if (version === 4) {
      const plain = readU32be(body, p + 4);
      if (plain !== length && !valid(p + 10 + length) && p + 10 + length < body.length && (valid(p + 10 + plain) || p + 10 + plain === body.length)) length = plain;
    }
    const fflags = (body[p + 8] << 8) | body[p + 9];
    const raw = body.subarray(p + 10, p + 10 + length);
    let data = raw;
    try {
      if (version === 4) {
        let q = 0;
        if (fflags & 0x0040) q += 1; // grupo
        if (fflags & 0x0004) data = null; // cifrado
        else {
          if (fflags & 0x0001) q += 4; // tamaño sin comprimir
          data = raw.subarray(q);
          if (fflags & 0x0002) data = resync(data);
          if (fflags & 0x0008) data = await inflate(data);
        }
      } else {
        let q = 0;
        if (fflags & 0x0080) q += 4;
        if (fflags & 0x0040) data = null;
        else {
          if (fflags & 0x0020) q += 1;
          data = raw.subarray(q);
          if (fflags & 0x0080) data = await inflate(data);
        }
      }
    } catch {
      data = null;
    }
    frames.push({ id, flags: fflags, body: raw, data });
    p += 10 + length;
  }
  return { version: version === 2 ? 3 : version, original: version, frames };
}

// Lo que lleva una etiqueta ID3v2 suelta (la que algunos programas ponen delante
// de un FLAC), en una línea.
export async function describeTag(u8) {
  const tag = await parseTag(u8);
  const text = tag.frames.map((f) => {
    const value = frameValue(f);
    return typeof value === 'string' ? `${f.id}: ${value}` : f.id;
  }).join(' · ');
  return { label: `ID3v2.${tag.original}`, text };
}

export function isMp3(head, name) {
  if (startsWith(head, 'ID3')) return true;
  return head[0] === 0xff && (head[1] & 0xe0) === 0xe0 && /\.mp3$/i.test(name || '');
}

export async function readMp3(file) {
  const head = await readBytes(file, 0, Math.min(file.size, 10));
  let tag = null;
  let audioStart = 0;
  // Una o varias etiquetas ID3v2 seguidas (solo se usa la primera).
  while (audioStart + 10 <= file.size) {
    const h = audioStart ? await readBytes(file, audioStart, audioStart + 10) : head;
    if (!startsWith(h, 'ID3') || h[3] < 2 || h[3] > 4) break;
    const total = 10 + syncsafe(h, 6) + (h[5] & 0x10 ? 10 : 0);
    if (!tag) tag = await parseTag(await readBytes(file, audioStart, audioStart + total));
    audioStart += total;
  }
  // Al final: ID3v1 y APEv2, en cualquier orden (lo normal es APE y luego ID3v1,
  // pero algunos programas ponen el APE detrás).
  let audioEnd = file.size;
  let v1 = null;
  let ape = null;
  for (let round = 0; round < 2; round++) {
    if (!v1 && audioEnd - 128 >= audioStart) {
      const bytes = await readBytes(file, audioEnd - 128, audioEnd);
      if (startsWith(bytes, 'TAG')) {
        v1 = readV1(bytes);
        audioEnd -= 128;
        continue;
      }
    }
    if (!ape && audioEnd - 32 >= audioStart) {
      const footer = await readBytes(file, audioEnd - 32, audioEnd);
      if (startsWith(footer, 'APETAGEX')) {
        const size = readU32le(footer, 12);
        const withHeader = readU32le(footer, 20) & 0x80000000 ? 32 : 0;
        const start = audioEnd - size - withHeader;
        if (start >= audioStart && size >= 32) {
          ape = { start, end: audioEnd, items: readApe(await readBytes(file, audioEnd - size, audioEnd - 32), readU32le(footer, 16)) };
          audioEnd = start;
          continue;
        }
      }
    }
    break;
  }

  const frames = tag?.frames || [];
  const first = (id) => frames.find((f) => f.id === id && f.data);
  const textOf = (id) => (first(id) ? textValues(first(id).data).join(' / ') : '');
  const comment = commentFrame(frames);
  const v1get = (k) => v1?.[k] || '';
  const fields = {
    title: textOf('TIT2') || v1get('title'),
    artist: textOf('TPE1') || v1get('artist'),
    album: textOf('TALB') || v1get('album'),
    albumArtist: textOf('TPE2'),
    year: textOf('TDRC') || textOf('TYER') || v1get('year'),
    track: textOf('TRCK') || (v1?.track ? String(v1.track) : ''),
    disc: textOf('TPOS'),
    genre: genreName(textOf('TCON')) || v1get('genre'),
    composer: textOf('TCOM'),
    comment: comment ? frameValue(comment) : v1get('comment'),
  };
  if (typeof fields.comment !== 'string') fields.comment = '';
  const coverFrame = frames.find((f) => f.id === 'APIC' && f.data && readPicture(f.data)?.type === 3) || frames.find((f) => f.id === 'APIC' && f.data);
  const coverPicture = coverFrame ? readPicture(coverFrame.data) : null;
  const cover = coverPicture ? { data: coverPicture.data, mime: coverPicture.mime } : null;

  const group = tag ? `ID3v2.${tag.original}` : 'ID3v2';
  const entries = frames.map((f, i) => ({
    id: `id3:${i}`,
    group,
    key: NAMES[f.id] ? `${f.id} · ${NAMES[f.id]}` : f.id,
    value: frameValue(f),
    linked: f === comment ? 'comment' : f === coverFrame ? 'cover' : LINK[f.id] || null,
  }));
  if (v1) {
    for (const k of ['title', 'artist', 'album', 'year', 'comment', 'track', 'genre']) {
      if (v1[k]) entries.push({ id: `v1:${k}`, group: 'ID3v1', key: k[0].toUpperCase() + k.slice(1), value: String(v1[k]), linked: k });
    }
  }
  if (ape) {
    entries.push({ id: 'ape', group: 'APEv2', key: 'APEv2', value: ape.items.map(([k, v]) => `${k}: ${v}`).join(' · ') || { size: ape.end - ape.start } });
  }

  async function write(changes) {
    const parts = [];
    if (!changes.strip) {
      const tagBytes = buildTag(tag, frames, changes, { comment, coverFrame });
      if (tagBytes) parts.push(tagBytes);
    }
    parts.push(file.slice(audioStart, audioEnd));
    if (!changes.strip && ape && !changes.remove.has('ape')) parts.push(file.slice(ape.start, ape.end));
    if (!changes.strip && v1) parts.push(writeV1({ ...v1, ...v1Fields(changes.fields) }));
    return new Blob(parts, { type: 'audio/mpeg' });
  }

  return {
    format: 'mp3',
    label: 'MP3',
    kind: 'audio',
    tagLabel: tag ? `ID3v2.${tag.original}` : v1 ? 'ID3v1' : '',
    fields,
    cover,
    entries,
    summary: [],
    notes: [],
    write,
  };
}

// El comentario que se enseña: el primero sin descripción (iTunes guarda otros
// "comentarios" con datos suyos, como iTunNORM, que se dejan como están).
function commentFrame(frames) {
  return frames.find((f) => f.id === 'COMM' && f.data && !terminated(f.data[0], f.data, 4)[0]) || null;
}

// ---------------------------------------------------------------------------
// Escribir
// ---------------------------------------------------------------------------
function buildTag(tag, frames, changes, { comment, coverFrame }) {
  const version = tag?.version || 3;
  const f = changes.fields;
  const has = (k) => Object.hasOwn(f, k);
  const out = [];
  const lang = comment ? latin1(comment.data.subarray(1, 4)) : 'eng';

  frames.forEach((frame, i) => {
    if (changes.remove.has(`id3:${i}`)) return;
    if (frame.fromV22) return; // de ID3v2.2 sin equivalente
    const field = frame === comment ? 'comment' : LINK[frame.id];
    if (field && has(field)) return;
    if (frame.id === 'APIC' && changes.cover !== undefined && (changes.cover === null || frame === coverFrame || readPicture(frame.data || new Uint8Array())?.type === 3)) return;
    if (tag.original === 2) {
      if (frame.data) out.push(makeFrame(frame.id, frame.data, version, 0));
    } else out.push(makeFrame(frame.id, frame.body, version, frame.flags));
  });

  const text = (id, value) => value && out.push(makeFrame(id, textPayload(value, version), version, 0));
  for (const [field, id] of Object.entries(FIELD_FRAME)) if (has(field)) text(id, f[field]);
  if (has('year') && f.year) {
    if (version === 4) text('TDRC', f.year);
    else {
      const m = f.year.match(/^(\d{4})(?:-(\d{2})-(\d{2}))?/);
      text('TYER', m ? m[1] : f.year);
      if (m?.[2]) text('TDAT', `${m[3]}${m[2]}`);
    }
  }
  if (has('comment') && f.comment) {
    const enc = encodingFor(f.comment, version);
    out.push(makeFrame('COMM', concat([Uint8Array.of(enc), toLatin1(lang.padEnd(3, ' ').slice(0, 3)), encodeText('', enc, true), encodeText(f.comment, enc, false)]), version, 0));
  }
  if (changes.cover) {
    out.push(makeFrame('APIC', concat([Uint8Array.of(0), toLatin1(changes.cover.mime), Uint8Array.of(0, 3, 0), changes.cover.data]), version, 0));
  }
  if (!out.length) return null;
  const body = concat(out);
  return concat([Uint8Array.of(0x49, 0x44, 0x33, version, 0, 0), toSyncsafe(body.length), body]);
}

const encodingFor = (s, version) => (isLatin1(s) ? 0 : version === 4 ? 3 : 1);

function encodeText(s, enc, terminate) {
  let bytes;
  if (enc === 0) bytes = toLatin1(s);
  else if (enc === 3) bytes = toUtf8(s);
  else bytes = concat([Uint8Array.of(0xff, 0xfe), toUtf16(s, true)]);
  if (!terminate) return bytes;
  return concat([bytes, new Uint8Array(enc === 1 || enc === 2 ? 2 : 1)]);
}

function textPayload(value, version) {
  const enc = encodingFor(value, version);
  return concat([Uint8Array.of(enc), encodeText(value, enc, false)]);
}

function makeFrame(id, body, version, flags) {
  const size = version === 4 ? toSyncsafe(body.length) : Uint8Array.of((body.length >>> 24) & 255, (body.length >>> 16) & 255, (body.length >>> 8) & 255, body.length & 255);
  return concat([toLatin1(id), size, Uint8Array.of((flags >> 8) & 255, flags & 255), body]);
}

// ---------------------------------------------------------------------------
// ID3v1 y APEv2
// ---------------------------------------------------------------------------
function readV1(u8) {
  const field = (p, n) => latin1(u8, p, p + n).replace(/\0[\s\S]*$/, '').trim();
  const track = u8[125] === 0 && u8[126] ? u8[126] : 0;
  return {
    title: field(3, 30),
    artist: field(33, 30),
    album: field(63, 30),
    year: field(93, 4),
    comment: field(97, track ? 28 : 30),
    track,
    genre: GENRES[u8[127]] || '',
  };
}

function v1Fields(f) {
  const out = {};
  for (const k of ['title', 'artist', 'album', 'comment', 'genre']) if (Object.hasOwn(f, k)) out[k] = f[k];
  if (Object.hasOwn(f, 'year')) out.year = (f.year.match(/\d{4}/) || [''])[0];
  if (Object.hasOwn(f, 'track')) out.track = Number.parseInt(f.track, 10) || 0;
  return out;
}

function writeV1(v) {
  const out = new Uint8Array(128);
  out.set(toLatin1('TAG'));
  const put = (s, p, n) => out.set(toLatin1(String(s || '').slice(0, n)), p);
  put(v.title, 3, 30);
  put(v.artist, 33, 30);
  put(v.album, 63, 30);
  put(v.year, 93, 4);
  put(v.comment, 97, v.track ? 28 : 30);
  if (v.track > 0 && v.track < 256) out[126] = v.track;
  const genre = GENRES.findIndex((g) => g.toLowerCase() === String(v.genre || '').toLowerCase());
  out[127] = genre >= 0 && genre < 256 ? genre : 255;
  return out;
}

function readApe(u8, count) {
  const items = [];
  let p = 0;
  for (let i = 0; i < count && p + 9 <= u8.length; i++) {
    const size = readU32le(u8, p);
    const flags = readU32le(u8, p + 4);
    const z = u8.indexOf(0, p + 8);
    if (z < 0) break;
    const key = latin1(u8, p + 8, z);
    const value = u8.subarray(z + 1, z + 1 + size);
    items.push([key, (flags >> 1) & 3 ? `(${value.length} B)` : utf8(value).replace(/\0/g, ' / ')]);
    p = z + 1 + size;
  }
  return items;
}
