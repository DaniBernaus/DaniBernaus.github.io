// /tools/comprimir/: comprimir imágenes en el navegador.
// Cada imagen se manda a un trabajador (worker.js), que la abre, la reduce si
// hace falta y la vuelve a guardar en el formato elegido. Hay varios
// trabajadores a la vez; si cambian los ajustes, se paran los que estaban con
// los ajustes de antes y se vuelve a empezar.

import '../fonts.js';
import { startShell } from '../shell.js';
import { onLanguage, t, formatBytes, formatNumber } from '../i18n.js';
import { icon, fillIcons } from '../../icons.js';
import { createViewer } from './viewer.js';
import { makeZip, uniqueNames } from './zip.js';

const FORMATS = ['original', 'jpeg', 'webp', 'avif', 'png'];
const SIZES = [0, 3840, 2560, 1920, 1280, 800];
const LABEL = { jpeg: 'JPG', webp: 'WebP', avif: 'AVIF', png: 'PNG' };
const SETTINGS_KEY = 'danibernaus.comprimir';
const POOL = Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 2) - 1));
const THUMB = 96;

const BY_TYPE = { 'image/jpeg': 'jpeg', 'image/jpg': 'jpeg', 'image/pjpeg': 'jpeg', 'image/png': 'png', 'image/webp': 'webp', 'image/avif': 'avif' };
const BY_EXT = { jpg: 'jpeg', jpeg: 'jpeg', jfif: 'jpeg', png: 'png', webp: 'webp', avif: 'avif' };
const IMAGE_EXT = /\.(jpe?g|jfif|png|webp|avif|gif|bmp|heic|heif|tiff?)$/i;

const $ = (id) => document.getElementById(id);

const settings = loadSettings();
let version = 1; // sube cada vez que cambian los ajustes
const items = [];
let nextId = 1;
let selected = null;
const pool = []; // { worker, job }
let nextJob = 1;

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

function sourceFormat(file) {
  return BY_TYPE[file.type] || BY_EXT[(file.name.match(/\.([^.]+)$/)?.[1] || '').toLowerCase()] || null;
}

const percent = (value) => t('comprimir.percent', { value: formatNumber(value) });
const signed = (value) => (value < 0 ? `−${percent(-value)}` : `+${percent(value)}`);
const change = (before, after) => Math.round(((after - before) / before) * 100);

// ---------------------------------------------------------------------------
// Trabajadores
// ---------------------------------------------------------------------------
function spawn() {
  const slot = { worker: new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }), job: null };
  slot.worker.onmessage = ({ data }) => onResult(slot, data);
  slot.worker.onerror = (event) => {
    event.preventDefault();
    console.error('Trabajador:', event.message);
    const item = slot.job?.item;
    kill(slot);
    if (item && !item.removed) {
      item.status = 'failed';
      item.failedVersion = version;
      renderItem(item);
    }
    pump();
  };
  pool.push(slot);
  return slot;
}

function kill(slot) {
  slot.worker.terminate();
  pool.splice(pool.indexOf(slot), 1);
  if (slot.job) slot.job.item.job = null;
  slot.job = null;
}

const needsWork = (item) =>
  !item.removed && item.status !== 'bad' && !item.job && item.resultVersion !== version && item.failedVersion !== version;

function pump() {
  for (;;) {
    const item = items.find(needsWork);
    if (!item) break;
    let slot = pool.find((s) => !s.job);
    if (!slot) {
      if (pool.length >= POOL) break;
      slot = spawn();
    }
    const job = { id: nextJob++, item, version };
    slot.job = job;
    item.job = job;
    item.status = 'working';
    slot.worker.postMessage({ type: 'encode', job: job.id, file: item.file, source: item.source, settings: { ...settings } });
    renderItem(item);
  }
  renderSummary();
  refreshViewer();
}

function onResult(slot, data) {
  const job = slot.job;
  if (!job || job.id !== data.job) return;
  slot.job = null;
  job.item.job = null;
  const item = job.item;
  if (!item.removed && job.version === version) {
    if (data.type === 'done') {
      setResult(item, data);
    } else if (data.reason === 'decode') {
      item.status = 'bad';
    } else {
      console.error('Comprimir:', data.message);
      item.status = 'failed';
      item.failedVersion = version;
    }
    renderItem(item);
  }
  pump();
}

function setResult(item, data) {
  const old = item.result;
  const blob = new Blob([data.buffer], { type: data.mime });
  // Si pesa más que el original sin haber cambiado ni formato ni tamaño, se queda el original.
  const kept = blob.size >= item.size && data.format === item.source && !data.resized;
  item.result = kept
    ? { blob: item.file, size: item.size, format: item.source, name: item.name, url: originalUrl(item), width: data.srcWidth, height: data.srcHeight, kept }
    : {
        blob,
        size: blob.size,
        format: data.format,
        name: `${item.name.replace(/\.[^.]+$/, '') || 'imagen'}.${data.ext}`,
        url: URL.createObjectURL(blob),
        width: data.width,
        height: data.height,
        kept,
      };
  Object.assign(item.result, { srcWidth: data.srcWidth, srcHeight: data.srcHeight, resized: data.resized, capped: data.capped, flattened: data.flattened });
  item.resultVersion = version;
  item.status = 'done';
  if (old && old.url !== item.result.url && old.url !== item.originalUrl) setTimeout(() => URL.revokeObjectURL(old.url), 1000);
}

function originalUrl(item) {
  if (!item.originalUrl) item.originalUrl = URL.createObjectURL(item.file);
  return item.originalUrl;
}

// ---------------------------------------------------------------------------
// Imágenes
// ---------------------------------------------------------------------------
async function addFiles(files) {
  const images = [...files].filter((f) => (f.type.startsWith('image/') && f.type !== 'image/svg+xml') || IMAGE_EXT.test(f.name));
  if (!images.length) return;
  const added = images.map((file) => {
    const item = { id: nextId++, file, name: file.name || 'imagen', size: file.size, source: sourceFormat(file), status: 'queued', result: null, resultVersion: 0, job: null };
    items.push(item);
    createRow(item);
    return item;
  });
  if (!selected) select(added[0]);
  $('results').hidden = false;
  if (items.length === added.length) $('results').scrollIntoView({ block: 'start', behavior: 'smooth' });
  pump();
  for (const item of added) await makeThumb(item);
}

async function makeThumb(item) {
  let bitmap;
  try {
    bitmap = await createImageBitmap(item.file, { resizeWidth: THUMB * 2, resizeQuality: 'medium' });
  } catch {
    try { bitmap = await createImageBitmap(item.file); } catch { return; }
  }
  if (item.removed) return bitmap.close();
  const canvas = item.el.querySelector('.cz-thumb');
  const ctx = canvas.getContext('2d');
  const k = Math.max(THUMB / bitmap.width, THUMB / bitmap.height);
  const w = bitmap.width * k;
  const h = bitmap.height * k;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, (THUMB - w) / 2, (THUMB - h) / 2, w, h);
  bitmap.close();
  canvas.classList.add('is-ready');
}

function removeItem(item) {
  item.removed = true;
  const slot = pool.find((s) => s.job?.item === item);
  if (slot) kill(slot);
  const index = items.indexOf(item);
  items.splice(index, 1);
  item.el.remove();
  if (selected === item) {
    selected = null;
    if (items.length) select(items[Math.min(index, items.length - 1)]);
    else viewer.clear();
  }
  setTimeout(() => {
    if (item.result && item.result.url !== item.originalUrl) URL.revokeObjectURL(item.result.url);
    if (item.originalUrl) URL.revokeObjectURL(item.originalUrl);
  }, 1000);
  $('results').hidden = !items.length;
  pump();
}

function select(item) {
  if (selected === item) return;
  const before = selected;
  selected = item;
  if (before && !before.removed) renderItem(before);
  renderItem(item);
  refreshViewer();
}

// ---------------------------------------------------------------------------
// Ajustes
// ---------------------------------------------------------------------------
function changeSettings(patch) {
  const next = { ...settings, ...patch };
  if (next.format === settings.format && next.quality === settings.quality && next.maxSide === settings.maxSide) return;
  Object.assign(settings, next);
  saveSettings();
  version++;
  for (const slot of [...pool]) if (slot.job && slot.job.version !== version) kill(slot);
  for (const item of items) if (item.status !== 'bad') item.status = 'queued';
  renderSettings();
  items.forEach(renderItem);
  pump();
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

function radioGroup(id, onPick) {
  const group = $(id);
  const buttons = () => [...group.querySelectorAll('[data-value]')];
  group.addEventListener('click', (e) => {
    const button = e.target.closest('[data-value]');
    if (button) onPick(button.dataset.value);
  });
  // Flechas para moverse entre las opciones (como un grupo de radios).
  group.addEventListener('keydown', (e) => {
    const list = buttons();
    const index = list.indexOf(document.activeElement);
    if (index < 0) return;
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = list[(index + step + list.length) % list.length];
    next.focus();
    onPick(next.dataset.value);
  });
}

radioGroup('format', (value) => changeSettings({ format: value }));
radioGroup('size', (value) => changeSettings({ maxSide: Number(value) }));
$('quality').addEventListener('input', (e) => {
  $('quality-value').textContent = e.target.value;
});
$('quality').addEventListener('change', (e) => changeSettings({ quality: Number(e.target.value) }));

// ---------------------------------------------------------------------------
// Lista, resumen y visor
// ---------------------------------------------------------------------------
function createRow(item) {
  const li = document.createElement('li');
  li.className = 'cz-item';
  li.innerHTML = `
    <button type="button" class="cz-row">
      <canvas class="cz-thumb" width="${THUMB}" height="${THUMB}"></canvas>
      <span class="cz-info">
        <span class="cz-name"></span>
        <span class="cz-meta mono"></span>
      </span>
      <span class="cz-saving"></span>
    </button>
    <button class="icon-btn icon-btn--go" type="button" data-act="download"><span class="icon">${icon('download')}</span></button>
    <button class="icon-btn" type="button" data-act="remove"><span class="icon">${icon('close')}</span></button>`;
  item.el = li;
  li.querySelector('.cz-row').addEventListener('click', () => select(item));
  li.querySelector('[data-act="download"]').addEventListener('click', () => save(item.result.blob, item.result.name));
  li.querySelector('[data-act="remove"]').addEventListener('click', () => removeItem(item));
  $('list').append(li);
  renderItem(item);
}

const fresh = (item) => item.status === 'done' && item.resultVersion === version;

function renderItem(item) {
  const li = item.el;
  if (!li) return;
  li.dataset.status = item.status;
  li.classList.toggle('is-selected', selected === item);
  li.querySelector('.cz-row').setAttribute('aria-pressed', String(selected === item));
  li.querySelector('.cz-name').textContent = item.name;

  const r = item.result;
  const meta = [];
  const saving = li.querySelector('.cz-saving');
  saving.className = 'cz-saving';
  if (item.status === 'bad') {
    meta.push(t('comprimir.bad'));
    saving.textContent = '';
  } else if (item.status === 'failed') {
    meta.push(t('comprimir.failed'));
    saving.textContent = '';
  } else if (fresh(item)) {
    meta.push(r.kept ? formatBytes(item.size) : `${formatBytes(item.size)} → ${formatBytes(r.size)}`);
    meta.push(r.kept ? t('comprimir.kept') : LABEL[r.format]);
    if (r.resized) meta.push(`${formatNumber(r.width)} × ${formatNumber(r.height)} px`);
    const value = change(item.size, r.size);
    saving.textContent = r.kept ? percent(0) : signed(value);
    saving.classList.add(r.kept ? 'is-same' : value < 0 ? 'is-smaller' : 'is-bigger');
  } else {
    meta.push(formatBytes(item.size));
    meta.push(item.status === 'working' ? t('comprimir.working') : t('comprimir.queued'));
    saving.innerHTML = item.status === 'working' ? '<span class="spinner spinner--sm"></span>' : '';
  }
  li.querySelector('.cz-meta').textContent = meta.join(' · ');

  const download = li.querySelector('[data-act="download"]');
  download.disabled = !fresh(item);
  download.title = t('comprimir.download');
  download.setAttribute('aria-label', t('comprimir.download'));
  const remove = li.querySelector('[data-act="remove"]');
  remove.title = t('comprimir.remove');
  remove.setAttribute('aria-label', t('comprimir.remove'));

  if (selected === item) refreshViewer();
  renderSummary();
}

function renderSummary() {
  const total = items.filter((i) => i.status !== 'bad');
  const ready = total.filter(fresh);
  const busy = total.some((i) => !fresh(i) && i.status !== 'failed');
  const before = ready.reduce((sum, i) => sum + i.size, 0);
  const after = ready.reduce((sum, i) => sum + i.result.size, 0);
  let text = '';
  if (busy) text = t('comprimir.totalWorking', { done: formatNumber(ready.length), total: formatNumber(total.length) });
  else if (ready.length) {
    text = t(ready.length === 1 ? 'comprimir.total.one' : 'comprimir.total.many', {
      count: formatNumber(ready.length),
      before: formatBytes(before),
      after: formatBytes(after),
      change: signed(change(before, after)),
    });
  }
  $('total').textContent = text;
  const all = $('download-all');
  all.disabled = busy || !ready.length || all.dataset.busy === '1';
  if (all.dataset.busy !== '1') $('download-all-label').textContent = ready.length > 1 ? t('comprimir.downloadAll') : t('comprimir.downloadOne');
  all.querySelector('.icon').innerHTML = icon(ready.length > 1 ? 'archive' : 'download');
}

function refreshViewer() {
  const item = selected;
  if (!item) return viewer.clear();
  const r = item.result;
  const busy = !fresh(item) && item.status !== 'bad' && item.status !== 'failed';
  let note = '';
  if (item.status === 'bad') note = t('comprimir.bad');
  else if (item.status === 'failed') note = t('comprimir.failed');
  else if (r && fresh(item)) {
    if (r.kept) note = t('comprimir.note.kept');
    else if (r.size >= item.size) note = t('comprimir.note.bigger');
    else if (r.capped) note = t('comprimir.note.capped', { size: `${formatNumber(r.width)} × ${formatNumber(r.height)}` });
    else if (r.flattened) note = t('comprimir.note.flattened');
  }
  viewer.show({
    key: item.id,
    before: originalUrl(item),
    after: r ? r.url : null,
    w: r ? r.width : 0,
    h: r ? r.height : 0,
    beforeTag: t('comprimir.tagBefore', { size: formatBytes(item.size) }),
    afterTag: r ? `${r.kept ? t('comprimir.tagKept') : LABEL[r.format]} · ${formatBytes(r.size)}` : '',
    busy,
    note,
  });
}

const viewer = createViewer($('viewer'), {
  formatPercent: (value) => percent(Math.round(value)),
  texts: {
    fit: () => t('comprimir.viewer.fit'),
    zoomIn: () => t('comprimir.viewer.zoomIn'),
    zoomOut: () => t('comprimir.viewer.zoomOut'),
    actual: () => t('comprimir.viewer.actual'),
    hint: () => t('comprimir.viewer.hint'),
    compare: () => t('comprimir.viewer.compare'),
    stage: () => t('comprimir.viewer.stage'),
    cannotShow: () => t('comprimir.viewer.cannotShow'),
  },
});

// ---------------------------------------------------------------------------
// Descargas
// ---------------------------------------------------------------------------
function save(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

$('download-all').addEventListener('click', async () => {
  const ready = items.filter(fresh);
  if (!ready.length) return;
  if (ready.length === 1) return save(ready[0].result.blob, ready[0].result.name);
  const button = $('download-all');
  button.dataset.busy = '1';
  button.disabled = true;
  $('download-all-label').textContent = t('comprimir.preparing');
  try {
    const names = uniqueNames(ready.map((i) => i.result.name));
    const zip = await makeZip(ready.map((i, n) => ({ name: names[n], blob: i.result.blob })));
    save(zip, `${t('comprimir.zipName')}.zip`);
  } catch (err) {
    console.error(err);
  }
  delete button.dataset.busy;
  renderSummary();
});
$('clear').addEventListener('click', () => [...items].forEach(removeItem));

// ---------------------------------------------------------------------------
// Entrada: elegir, arrastrar y pegar
// ---------------------------------------------------------------------------
const dropzone = $('dropzone');
const fileInput = $('file-input');
$('pick').addEventListener('click', (e) => {
  e.stopPropagation();
  fileInput.click();
});
dropzone.addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', () => {
  addFiles(fileInput.files);
  fileInput.value = '';
});

let dragDepth = 0;
const hasFiles = (e) => [...(e.dataTransfer?.types || [])].includes('Files');
document.addEventListener('dragenter', (e) => {
  if (!hasFiles(e)) return;
  dragDepth++;
  dropzone.classList.add('is-over');
});
document.addEventListener('dragleave', (e) => {
  if (!hasFiles(e)) return;
  dragDepth = Math.max(0, dragDepth - 1);
  if (!dragDepth) dropzone.classList.remove('is-over');
});
document.addEventListener('dragover', (e) => {
  if (hasFiles(e)) e.preventDefault();
});
document.addEventListener('drop', (e) => {
  if (!hasFiles(e)) return;
  e.preventDefault();
  dragDepth = 0;
  dropzone.classList.remove('is-over');
  addFiles(e.dataTransfer.files);
});
document.addEventListener('paste', (e) => {
  const files = [...(e.clipboardData?.files || [])];
  if (files.length) {
    e.preventDefault();
    addFiles(files);
  }
});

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
  items.forEach(renderItem);
  renderSummary();
  viewer.relabel();
  refreshViewer();
  fillIcons();
});
startShell({ root: '../../', current: 'comprimir', meta: { title: 'comprimir.meta', description: 'comprimir.metaDesc' } });

// Solo para pruebas automáticas: añadir imágenes sin arrastrarlas.
if (import.meta.env.DEV) window.__comprimir = { addFiles, items, settings, changeSettings, pool };
