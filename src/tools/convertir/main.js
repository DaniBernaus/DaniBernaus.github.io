// /tools/convertir/: pasar imágenes de un formato a otro en el navegador.
// Cada imagen se manda a un trabajador (worker.js); los SVG se pasan antes a
// píxeles aquí (svg.js). La cola, la lista, el visor y las descargas son los de
// ../images/batch.js (los mismos que en /tools/comprimir/).

import '../fonts.js';
import { startShell } from '../shell.js';
import { onLanguage, t, formatBytes, formatNumber } from '../i18n.js';
import { fillIcons } from '../../icons.js';
import { createBatch } from '../images/batch.js';
import { limit } from '../images/pixels.js';
import { baseName, extOf, radioGroup } from '../images/files.js';
import { rasterSvg } from './svg.js';

const FORMATS = ['png', 'jpeg', 'webp', 'avif', 'gif', 'bmp', 'ico', 'tiff'];
const SIZES = [0, 4096, 2048, 1024, 512, 256];
const QUALITY = ['jpeg', 'webp', 'avif']; // los que tienen calidad
const ICO_MAX = 256;
const LABEL = { png: 'PNG', jpeg: 'JPG', webp: 'WebP', avif: 'AVIF', gif: 'GIF', bmp: 'BMP', ico: 'ICO', tiff: 'TIFF', svg: 'SVG', heic: 'HEIC' };
const SETTINGS_KEY = 'danibernaus.convertir';

const BY_TYPE = {
  'image/png': 'png',
  'image/apng': 'png',
  'image/jpeg': 'jpeg',
  'image/jpg': 'jpeg',
  'image/pjpeg': 'jpeg',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'image/gif': 'gif',
  'image/bmp': 'bmp',
  'image/x-ms-bmp': 'bmp',
  'image/x-icon': 'ico',
  'image/vnd.microsoft.icon': 'ico',
  'image/tiff': 'tiff',
  'image/svg+xml': 'svg',
  'image/heic': 'heic',
  'image/heif': 'heic',
};
const BY_EXT = {
  png: 'png', apng: 'png', jpg: 'jpeg', jpeg: 'jpeg', jpe: 'jpeg', jfif: 'jpeg', pjpeg: 'jpeg', webp: 'webp', avif: 'avif', gif: 'gif',
  bmp: 'bmp', dib: 'bmp', ico: 'ico', cur: 'ico', tif: 'tiff', tiff: 'tiff', svg: 'svg', heic: 'heic', heif: 'heic',
};

const $ = (id) => document.getElementById(id);

const settings = loadSettings();

function loadSettings() {
  const base = { format: 'png', quality: 90, lossless: false, dither: true, background: '#ffffff', maxSide: 0 };
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
    if (FORMATS.includes(saved.format)) base.format = saved.format;
    if (Number.isInteger(saved.quality) && saved.quality >= 1 && saved.quality <= 100) base.quality = saved.quality;
    if (typeof saved.lossless === 'boolean') base.lossless = saved.lossless;
    if (typeof saved.dither === 'boolean') base.dither = saved.dither;
    if (/^#[0-9a-f]{6}$/i.test(saved.background || '')) base.background = saved.background.toLowerCase();
    if (SIZES.includes(saved.maxSide)) base.maxSide = saved.maxSide;
  } catch { /* ajustes por defecto */ }
  return base;
}

function saveSettings() {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch { /* da igual */ }
}

const sourceFormat = (file) => BY_EXT[extOf(file.name)] || BY_TYPE[file.type] || null;
const sourceLabel = (item) => LABEL[item.source] || extOf(item.name).toUpperCase() || '?';
const px = (w, h) => `${formatNumber(w)} × ${formatNumber(h)} px`;
const list = (values) => {
  const parts = values.map((v) => formatNumber(v));
  return parts.length > 1 ? t('convertir.list', { first: parts.slice(0, -1).join(', '), last: parts[parts.length - 1] }) : parts[0];
};

const batch = createBatch({
  prefix: 'convertir',
  createWorker: () => new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }),
  accepts: (f) => f.type.startsWith('image/') || Boolean(BY_EXT[extOf(f.name)]),
  item: (file) => ({ source: sourceFormat(file) }),
  request(item) {
    const s = { ...settings };
    if (item.source !== 'svg') return { data: { file: item.file, settings: s, wantPreview: !item.previewUrl } };
    // El SVG se dibuja ya al tamaño final: con un tamaño elegido, también se agranda.
    const target = (w, h) => (s.format === 'ico' ? limit(w, h, ICO_MAX, true) : limit(w, h, s.maxSide, true));
    return rasterSvg(item.file, target).then((raster) => ({ data: { raster, settings: s }, transfer: [raster.buffer] }));
  },
  result(item, data) {
    return {
      blob: new Blob([data.buffer], { type: data.mime }),
      name: `${baseName(item.name)}.${data.ext}`,
      format: data.format,
      width: data.width,
      height: data.height,
      preview: data.preview,
      srcWidth: data.srcWidth,
      srcHeight: data.srcHeight,
      resized: data.resized,
      capped: data.capped,
      flattened: data.flattened,
      sizes: data.sizes,
      colors: data.colors,
    };
  },
  describe(item) {
    const r = item.result;
    const meta = [`${sourceLabel(item)} → ${LABEL[r.format]}`, `${formatBytes(item.size)} → ${formatBytes(r.size)}`];
    if (r.format === 'ico') meta.push(`${formatNumber(r.sizes[0])}–${formatNumber(r.sizes[r.sizes.length - 1])} px`);
    else if (r.resized || item.source === 'svg') meta.push(px(r.width, r.height));
    return { meta, badge: LABEL[r.format], tone: 'format' };
  },
  badText: (item) => (item.source === 'heic' ? t('convertir.badHeic') : t('convertir.bad')),
  summary(ready) {
    const size = ready.reduce((sum, i) => sum + i.result.size, 0);
    return t(ready.length === 1 ? 'convertir.total.one' : 'convertir.total.many', {
      count: formatNumber(ready.length),
      format: LABEL[ready[0].result.format],
      size: formatBytes(size),
    });
  },
  beforeTag: (item) => `${sourceLabel(item)} · ${formatBytes(item.size)}`,
  view(item) {
    const r = item.result;
    let note = '';
    if (r.capped) note = t('convertir.note.capped', { size: px(r.width, r.height) });
    else if (r.flattened) note = t('convertir.note.flattened');
    else if (r.format === 'tiff') note = t('convertir.note.tiff');
    else if (r.format === 'ico') note = t('convertir.note.ico', { sizes: list(r.sizes) });
    else if (item.source === 'svg' && !settings.maxSide) note = t('convertir.note.svg', { size: px(r.width, r.height) });
    else if (item.source === 'gif') note = t('convertir.note.gifSource');
    else if (r.format === 'gif' && r.colors >= 255) note = t('convertir.note.gifColors');
    return { afterTag: `${LABEL[r.format]} · ${formatBytes(r.size)}`, note };
  },
});

// ---------------------------------------------------------------------------
// Ajustes
// ---------------------------------------------------------------------------
function changeSettings(patch) {
  const next = { ...settings, ...patch };
  if (Object.keys(next).every((key) => next[key] === settings[key])) return;
  Object.assign(settings, next);
  saveSettings();
  renderSettings();
  batch.restart();
}

function renderSettings() {
  const format = settings.format;
  document.querySelectorAll('#format [data-value]').forEach((b) => {
    b.setAttribute('aria-checked', String(b.dataset.value === format));
  });
  $('format-help').textContent = t(`convertir.help.${format}`);

  // Opciones de cada formato.
  const hasQuality = QUALITY.includes(format);
  $('quality-wrap').hidden = !hasQuality;
  $('lossless-wrap').hidden = format !== 'webp';
  $('dither-wrap').hidden = format !== 'gif';
  $('background-wrap').hidden = format !== 'jpeg';
  const none = $('options-none');
  none.hidden = hasQuality || format === 'gif';
  none.textContent = none.hidden ? '' : t(`convertir.options.${format}`);
  const off = format === 'webp' && settings.lossless;
  const quality = $('quality');
  quality.value = String(settings.quality);
  quality.disabled = off;
  $('quality-value').textContent = String(settings.quality);
  $('quality-wrap').classList.toggle('is-off', off);
  $('quality-help').textContent = off ? t('convertir.qualityLossless') : t('convertir.qualityHelp');
  $('lossless').checked = settings.lossless;
  $('dither').checked = settings.dither;
  $('background').value = settings.background;
  $('background-swatch').style.background = settings.background;
  $('background-value').textContent = settings.background.toUpperCase();

  // Tamaño: el icono lleva los suyos.
  const ico = format === 'ico';
  $('size-group').classList.toggle('is-off', ico);
  document.querySelectorAll('#size [data-value]').forEach((b) => {
    const value = Number(b.dataset.value);
    b.setAttribute('aria-checked', String(!ico && value === settings.maxSide));
    b.disabled = ico;
    b.textContent = value ? `${formatNumber(value)} px` : t('convertir.size.original');
  });
  $('size-help').textContent = ico ? t('convertir.sizeIco') : t('convertir.sizeHelp');
}

radioGroup($('format'), (value) => changeSettings({ format: value }));
radioGroup($('size'), (value) => changeSettings({ maxSide: Number(value) }));
$('quality').addEventListener('input', (e) => {
  $('quality-value').textContent = e.target.value;
});
$('quality').addEventListener('change', (e) => changeSettings({ quality: Number(e.target.value) }));
$('lossless').addEventListener('change', (e) => changeSettings({ lossless: e.target.checked }));
$('dither').addEventListener('change', (e) => changeSettings({ dither: e.target.checked }));
$('background').addEventListener('input', (e) => {
  $('background-swatch').style.background = e.target.value;
  $('background-value').textContent = e.target.value.toUpperCase();
});
$('background').addEventListener('change', (e) => changeSettings({ background: e.target.value.toLowerCase() }));

function renderCredits() {
  const link = (href, text) => `<a href="${href}" target="_blank" rel="noopener noreferrer">${text}</a>`;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const links = {
    squoosh: link('https://github.com/GoogleChromeLabs/squoosh', 'Squoosh'),
    jsquash: link('https://github.com/jamsinclair/jSquash', 'jSquash'),
    gifenc: link('https://github.com/mattdesl/gifenc', 'gifenc'),
    utif: link('https://github.com/photopea/UTIF.js', 'UTIF.js'),
    pako: link('https://github.com/nodeca/pako', 'pako'),
  };
  const keys = Object.keys(links);
  let html = esc(t('convertir.credits', Object.fromEntries(keys.map((k, i) => [k, String.fromCharCode(1 + i)]))));
  keys.forEach((k, i) => {
    html = html.replace(String.fromCharCode(1 + i), links[k]);
  });
  $('credits').innerHTML = html;
}

onLanguage(() => {
  renderSettings();
  renderCredits();
  batch.refresh();
  fillIcons();
});
startShell({ root: '../../', current: 'convertir', meta: { title: 'convertir.meta', description: 'convertir.metaDesc' } });

// Solo para pruebas automáticas: añadir imágenes sin arrastrarlas.
if (import.meta.env.DEV) window.__convertir = { addFiles: batch.addFiles, items: batch.items, settings, changeSettings, pool: batch.pool };
