// /tools/comprimir/: comprimir imágenes en el navegador.
// Cada imagen se manda a un trabajador (worker.js), que la abre, la reduce si
// hace falta y la vuelve a guardar en el formato elegido. La cola, la lista, el
// visor y las descargas son los de ../images/batch.js (los mismos que en
// /tools/convertir/).

import '../fonts.js';
import { startShell } from '../shell.js';
import { onLanguage, t, formatBytes, formatNumber } from '../i18n.js';
import { fillIcons } from '../../icons.js';
import { createBatch } from '../images/batch.js';
import { baseName, extOf, radioGroup } from '../images/files.js';

const FORMATS = ['original', 'jpeg', 'webp', 'avif', 'png'];
const SIZES = [0, 3840, 2560, 1920, 1280, 800];
const LABEL = { jpeg: 'JPG', webp: 'WebP', avif: 'AVIF', png: 'PNG' };
const SETTINGS_KEY = 'danibernaus.comprimir';

const BY_TYPE = { 'image/jpeg': 'jpeg', 'image/jpg': 'jpeg', 'image/pjpeg': 'jpeg', 'image/png': 'png', 'image/webp': 'webp', 'image/avif': 'avif' };
const BY_EXT = { jpg: 'jpeg', jpeg: 'jpeg', jfif: 'jpeg', png: 'png', webp: 'webp', avif: 'avif' };
const IMAGE_EXT = /\.(jpe?g|jfif|png|webp|avif|gif|bmp|heic|heif|tiff?)$/i;

const $ = (id) => document.getElementById(id);

const settings = loadSettings();

function loadSettings() {
  const base = { format: 'original', quality: 75, maxSide: 0 };
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
    if (FORMATS.includes(saved.format)) base.format = saved.format;
    if (Number.isInteger(saved.quality) && saved.quality >= 1 && saved.quality <= 100) base.quality = saved.quality;
    if (SIZES.includes(saved.maxSide)) base.maxSide = saved.maxSide;
  } catch { /* ajustes por defecto */ }
  return base;
}

function saveSettings() {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch { /* da igual */ }
}

const sourceFormat = (file) => BY_TYPE[file.type] || BY_EXT[extOf(file.name)] || null;

const percent = (value) => t('comprimir.percent', { value: formatNumber(value) });
const signed = (value) => (value < 0 ? `−${percent(-value)}` : `+${percent(value)}`);
const change = (before, after) => Math.round(((after - before) / before) * 100);

const batch = createBatch({
  prefix: 'comprimir',
  createWorker: () => new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }),
  accepts: (f) => (f.type.startsWith('image/') && f.type !== 'image/svg+xml') || IMAGE_EXT.test(f.name),
  item: (file) => ({ source: sourceFormat(file) }),
  request: (item) => ({ data: { file: item.file, source: item.source, settings: { ...settings } } }),
  result(item, data) {
    const blob = new Blob([data.buffer], { type: data.mime });
    const extra = { srcWidth: data.srcWidth, srcHeight: data.srcHeight, resized: data.resized, capped: data.capped, flattened: data.flattened };
    // Si pesa más que el original sin haber cambiado ni formato ni tamaño, se queda el original.
    if (blob.size >= item.size && data.format === item.source && !data.resized) {
      return { blob: item.file, name: item.name, format: item.source, width: data.srcWidth, height: data.srcHeight, kept: true, ...extra };
    }
    return { blob, name: `${baseName(item.name)}.${data.ext}`, format: data.format, width: data.width, height: data.height, kept: false, ...extra };
  },
  describe(item) {
    const r = item.result;
    const meta = [r.kept ? formatBytes(item.size) : `${formatBytes(item.size)} → ${formatBytes(r.size)}`, r.kept ? t('comprimir.kept') : LABEL[r.format]];
    if (r.resized) meta.push(`${formatNumber(r.width)} × ${formatNumber(r.height)} px`);
    const value = change(item.size, r.size);
    return { meta, badge: r.kept ? percent(0) : signed(value), tone: r.kept ? 'same' : value < 0 ? 'smaller' : 'bigger' };
  },
  summary(ready) {
    const before = ready.reduce((sum, i) => sum + i.size, 0);
    const after = ready.reduce((sum, i) => sum + i.result.size, 0);
    return t(ready.length === 1 ? 'comprimir.total.one' : 'comprimir.total.many', {
      count: formatNumber(ready.length),
      before: formatBytes(before),
      after: formatBytes(after),
      change: signed(change(before, after)),
    });
  },
  beforeTag: (item) => t('comprimir.tagBefore', { size: formatBytes(item.size) }),
  view(item) {
    const r = item.result;
    let note = '';
    if (r.kept) note = t('comprimir.note.kept');
    else if (r.size >= item.size) note = t('comprimir.note.bigger');
    else if (r.capped) note = t('comprimir.note.capped', { size: `${formatNumber(r.width)} × ${formatNumber(r.height)}` });
    else if (r.flattened) note = t('comprimir.note.flattened');
    return { afterTag: `${r.kept ? t('comprimir.tagKept') : LABEL[r.format]} · ${formatBytes(r.size)}`, note };
  },
});

// ---------------------------------------------------------------------------
// Ajustes
// ---------------------------------------------------------------------------
function changeSettings(patch) {
  const next = { ...settings, ...patch };
  if (next.format === settings.format && next.quality === settings.quality && next.maxSide === settings.maxSide) return;
  Object.assign(settings, next);
  saveSettings();
  renderSettings();
  batch.restart();
}

function renderSettings() {
  document.querySelectorAll('#format [data-value]').forEach((b) => {
    b.setAttribute('aria-checked', String(b.dataset.value === settings.format));
  });
  document.querySelectorAll('#size [data-value]').forEach((b) => {
    const value = Number(b.dataset.value);
    b.setAttribute('aria-checked', String(value === settings.maxSide));
    b.textContent = value ? `${formatNumber(value)} px` : t('comprimir.size.original');
  });
  $('format-help').textContent = t(`comprimir.help.${settings.format}`);
  const quality = $('quality');
  quality.value = String(settings.quality);
  $('quality-value').textContent = String(settings.quality);
  const lossless = settings.format === 'png';
  quality.disabled = lossless;
  $('quality-group').classList.toggle('is-off', lossless);
  $('quality-help').textContent = lossless ? t('comprimir.qualityPng') : t('comprimir.qualityHelp');
}

radioGroup($('format'), (value) => changeSettings({ format: value }));
radioGroup($('size'), (value) => changeSettings({ maxSide: Number(value) }));
$('quality').addEventListener('input', (e) => {
  $('quality-value').textContent = e.target.value;
});
$('quality').addEventListener('change', (e) => changeSettings({ quality: Number(e.target.value) }));

function renderCredits() {
  const link = (href, text) => `<a href="${href}" target="_blank" rel="noopener noreferrer">${text}</a>`;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  $('credits').innerHTML = esc(t('comprimir.credits', { jsquash: '\u0001', squoosh: '\u0002' }))
    .replace('\u0001', link('https://github.com/jamsinclair/jSquash', 'jSquash'))
    .replace('\u0002', link('https://github.com/GoogleChromeLabs/squoosh', 'Squoosh'));
}

onLanguage(() => {
  renderSettings();
  renderCredits();
  batch.refresh();
  fillIcons();
});
startShell({ root: '../../', current: 'comprimir', meta: { title: 'comprimir.meta', description: 'comprimir.metaDesc' } });

// Solo para pruebas automáticas: añadir imágenes sin arrastrarlas.
if (import.meta.env.DEV) window.__comprimir = { addFiles: batch.addFiles, items: batch.items, settings, changeSettings, pool: batch.pool };
