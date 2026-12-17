// La transcripción como texto: TXT (una línea por frase), subtítulos SRT y VTT,
// y las marcas de tiempo. JS puro.
// segments: [{ start, end, text }] en segundos (end puede faltar en el último).

// Limpia los trozos de Whisper: sin espacios de más, sin los vacíos y con un
// final para cada uno (el principio del siguiente o el final del audio).
export function tidy(segments, duration) {
  const list = segments
    .map((s) => ({ start: Number(s.start) || 0, end: s.end == null ? null : Number(s.end), text: String(s.text || '').trim() }))
    .filter((s) => s.text);
  list.forEach((s, i) => {
    const next = list[i + 1]?.start;
    if (s.end == null || !Number.isFinite(s.end)) s.end = next ?? duration ?? s.start + 2;
    if (duration) s.end = Math.min(s.end, duration);
    if (s.end <= s.start) s.end = s.start + 0.5;
  });
  return list;
}

const pad = (n, size = 2) => String(n).padStart(size, '0');

// 75.3 → '1:15' (o '1:02:03' con horas): para la página.
export function clock(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
}

// 75.3 → '00:01:15,300' (SRT usa coma; VTT, punto).
function stamp(seconds, mark) {
  const ms = Math.max(0, Math.round(seconds * 1000));
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  return `${pad(h)}:${pad(m)}:${pad(s)}${mark}${pad(ms % 1000, 3)}`;
}

export const toTxt = (segments) => `${segments.map((s) => s.text.trim()).join('\n')}\n`;

export function toSrt(segments) {
  return segments.map((s, i) => `${i + 1}\n${stamp(s.start, ',')} --> ${stamp(s.end, ',')}\n${s.text.trim()}\n`).join('\n');
}

export function toVtt(segments) {
  return `WEBVTT\n\n${segments.map((s) => `${stamp(s.start, '.')} --> ${stamp(s.end, '.')}\n${s.text.trim()}\n`).join('\n')}`;
}
