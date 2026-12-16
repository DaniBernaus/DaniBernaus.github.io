// /tools/fondo/: quitar el fondo de imágenes en el navegador.
// La página prepara cada imagen (1024×1024) y el trabajador (worker.js) le pasa
// el modelo, que devuelve una máscara: qué se queda y qué es fondo. La máscara
// se amplía al tamaño de la foto y se usa como transparencia.

import '../fonts.js';
import { startShell } from '../shell.js';
import { onLanguage, t, formatBytes, formatNumber } from '../i18n.js';
import { icon, fillIcons } from '../../icons.js';
import { SIZE, MODEL_SOURCE } from './model.js';

const MAX_PIXELS = 40e6; // fotos más grandes se reducen (los navegadores no dejan lienzos enormes)
const PREVIEW_SIDE = 1400; // lado mayor de la vista previa
const COLOR = '#34d399';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const model = {
  probe: null, // { backend, model, size, cached }
  phase: 'idle', // idle | loading | ready | error
  progress: null, // { stage, done, total }
  error: null, // { reason, message }
  backend: null,
};
const items = [];
let nextId = 1;
let busy = false;
const pending = new Map(); // id de la imagen que está en el modelo → { resolve, reject }

const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });

worker.onmessage = ({ data }) => {
  if (data.type === 'probe') {
    model.probe = data;
  } else if (data.type === 'progress') {
    model.progress = data;
  } else if (data.type === 'ready') {
    model.phase = 'ready';
    model.backend = data.backend;
    model.progress = null;
    items.forEach(renderItem);
    pump();
  } else if (data.type === 'error') {
    model.phase = 'error';
    model.error = data;
    console.error('Modelo:', data.message);
    items.forEach(renderItem);
  } else if (data.type === 'mask' || data.type === 'failed') {
    const waiter = pending.get(data.id);
    pending.delete(data.id);
    if (data.type === 'mask') waiter?.resolve(data);
    else waiter?.reject(new Error(data.message));
  }
  renderStatus();
};
worker.onerror = (event) => {
  console.error('Trabajador:', event.message);
  model.phase = 'error';
  model.error = { reason: 'other', message: event.message || 'worker' };
  renderStatus();
};
// ?cpu en la dirección: sin tarjeta gráfica (para probar cómo va en ordenadores sin WebGPU).
const params = new URLSearchParams(location.search);
worker.postMessage({ type: 'probe', options: { cpu: params.has('cpu') } });

function ensureModel() {
  if (model.phase === 'idle' || model.phase === 'error') {
    model.phase = 'loading';
    model.error = null;
    model.progress = null;
    worker.postMessage({ type: 'load' });
    renderStatus();
  }
}

// ---------------------------------------------------------------------------
// Estado del modelo
// ---------------------------------------------------------------------------
function renderStatus() {
  const box = $('model-status');
  const bar = $('model-bar');
  let text = '';
  let percent = null;
  if (model.phase === 'idle') {
    if (model.probe) text = model.probe.cached ? t('fondo.cached') : t('fondo.firstTime', { size: formatBytes(model.probe.size) });
  } else if (model.phase === 'loading') {
    const p = model.progress;
    if (p?.stage === 'download') {
      text = t('fondo.downloading', { done: formatBytes(p.done), total: formatBytes(p.total) });
      percent = (p.done / p.total) * 100;
    } else if (p?.stage === 'checking') {
      text = t('fondo.checking');
    } else {
      text = t('fondo.preparing');
    }
  } else if (model.phase === 'ready') {
    text = t('fondo.ready');
  } else {
    const reason = { network: t('fondo.netError'), hash: t('fondo.hashError') }[model.error?.reason] || model.error?.message || '';
    text = t('fondo.modelError', { message: reason });
  }
  box.dataset.phase = model.phase;
  $('model-text').textContent = text;
  bar.hidden = percent === null;
  if (percent !== null) bar.firstElementChild.style.width = `${percent.toFixed(1)}%`;
  $('retry').hidden = model.phase !== 'error';

  const backend = model.backend || model.probe?.backend;
  $('backend').hidden = !backend;
  if (backend) {
    $('backend').innerHTML = `<span class="icon">${icon(backend === 'webgpu' ? 'image' : 'tools')}</span>${esc(t(`fondo.backend.${backend}`))}`;
  }
  $('model-slow').hidden = backend !== 'wasm';
}

// ---------------------------------------------------------------------------
// Imágenes
// ---------------------------------------------------------------------------
function fit(width, height, maxArea) {
  const scale = Math.min(1, Math.sqrt(maxArea / (width * height)));
  return { w: Math.max(1, Math.round(width * scale)), h: Math.max(1, Math.round(height * scale)), resized: scale < 1 };
}

function canvasOf(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

function context(canvas, options) {
  const ctx = canvas.getContext('2d', options);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  return ctx;
}

async function addFiles(files) {
  const images = [...files].filter((f) => f.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i.test(f.name));
  if (!images.length) return;
  ensureModel();
  let first = true;
  for (const file of images) {
    const item = { id: nextId++, file, name: file.name || 'imagen', status: 'loading', bg: 'none', color: COLOR, pos: 100 };
    items.push(item);
    createItem(item);
    if (first) {
      item.el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      first = false;
    }
    await prepare(item);
    renderItem(item);
  }
  $('results-head').hidden = items.length < 2;
  pump();
}

// Lee la imagen, hace su vista previa y la entrada del modelo (SIZE×SIZE).
async function prepare(item) {
  let bitmap;
  try {
    bitmap = await createImageBitmap(item.file);
  } catch {
    item.status = 'bad';
    return;
  }
  const { w, h, resized } = fit(bitmap.width, bitmap.height, MAX_PIXELS);
  Object.assign(item, { w, h, resized });
  const preview = fit(w, h, PREVIEW_SIDE * PREVIEW_SIDE * Math.min(w / h, h / w));
  const before = canvasOf(preview.w, preview.h);
  context(before).drawImage(bitmap, 0, 0, preview.w, preview.h);
  const input = canvasOf(SIZE, SIZE);
  const ctx = context(input, { willReadFrequently: true });
  ctx.drawImage(bitmap, 0, 0, SIZE, SIZE);
  item.input = ctx.getImageData(0, 0, SIZE, SIZE).data;
  bitmap.close();
  item.before = before;
  item.status = 'queued';
  const stage = item.el.querySelector('.compare-stage');
  before.className = 'compare-before';
  stage.append(before);
  item.el.querySelector('.compare').style.setProperty('--ratio', `${w / h}`);
}

async function pump() {
  if (busy || model.phase !== 'ready') return;
  const item = items.find((i) => i.status === 'queued');
  if (!item) return;
  busy = true;
  item.status = 'working';
  renderItem(item);
  try {
    const result = await new Promise((resolve, reject) => {
      pending.set(item.id, { resolve, reject });
      const pixels = item.input;
      item.input = null;
      worker.postMessage({ type: 'run', id: item.id, pixels }, [pixels.buffer]);
    });
    if (!item.removed) finish(item, result);
  } catch {
    item.status = 'failed';
  }
  busy = false;
  if (!item.removed) renderItem(item);
  pump();
}

// Con la máscara: lienzo de la máscara y vista previa del resultado.
function finish(item, { mask, ms }) {
  const maskCanvas = canvasOf(SIZE, SIZE);
  const pixels = new ImageData(SIZE, SIZE);
  for (let i = 0; i < mask.length; i++) pixels.data[i * 4 + 3] = mask[i];
  maskCanvas.getContext('2d').putImageData(pixels, 0, 0);
  item.mask = maskCanvas;
  item.ms = ms;

  const after = canvasOf(item.before.width, item.before.height);
  paint(context(after), item.before, item.mask, after.width, after.height, null);
  after.className = 'compare-after';
  item.el.querySelector('.compare-stage').prepend(after);
  item.status = 'done';
  // Se enseña el resultado entero y luego la mitad, para que se vea que se puede comparar.
  setPos(item, 0);
  requestAnimationFrame(() => requestAnimationFrame(() => setPos(item, 50)));
}

// Dibuja la imagen con la máscara como transparencia y, si hay, un color de fondo.
function paint(ctx, image, mask, w, h, background) {
  ctx.drawImage(image, 0, 0, w, h);
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(mask, 0, 0, w, h);
  if (background) {
    ctx.globalCompositeOperation = 'destination-over';
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.globalCompositeOperation = 'source-over';
}

function backgroundOf(item) {
  if (item.bg === 'white') return '#ffffff';
  if (item.bg === 'color') return item.color;
  return null;
}

async function download(item, button) {
  const label = button.querySelector('[data-label]');
  button.disabled = true;
  label.textContent = t('fondo.saving');
  try {
    const bitmap = await createImageBitmap(item.file);
    const canvas = canvasOf(item.w, item.h);
    paint(context(canvas), bitmap, item.mask, item.w, item.h, backgroundOf(item));
    bitmap.close();
    const blob = await new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('png'))), 'image/png'));
    canvas.width = 0;
    canvas.height = 0;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${item.name.replace(/\.[^.]+$/, '') || 'imagen'}-${t('fondo.filename')}.png`;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  } catch (err) {
    console.error(err);
  }
  button.disabled = false;
  label.textContent = t('fondo.download');
}

function removeItem(item) {
  item.removed = true;
  items.splice(items.indexOf(item), 1);
  item.el.remove();
  item.before = item.mask = item.input = null;
  $('results-head').hidden = items.length < 2;
}

// ---------------------------------------------------------------------------
// Tarjetas
// ---------------------------------------------------------------------------
function setPos(item, pos) {
  item.pos = pos;
  item.el.querySelector('.compare').style.setProperty('--pos', `${pos}%`);
  const range = item.el.querySelector('.compare-range');
  if (Number(range.value) !== pos) range.value = String(pos);
}

function createItem(item) {
  const li = document.createElement('li');
  li.className = 'result';
  li.innerHTML = `
    <div class="compare-wrap">
      <div class="compare" style="--pos: 100%">
        <div class="compare-stage"></div>
        <span class="compare-line" aria-hidden="true"><span class="compare-knob">${icon('chevronLeft')}${icon('chevronRight')}</span></span>
        <input class="compare-range" type="range" min="0" max="100" value="100" />
        <div class="result-busy" aria-hidden="true"><span class="spinner"></span></div>
      </div>
    </div>
    <div class="result-body">
      <p class="result-name"></p>
      <p class="result-size mono dim"></p>
      <p class="result-status"></p>
      <div class="bg-picker" role="group">
        <span class="mini-title mono" data-label="bg"></span>
        <div class="bg-options">
          <button type="button" data-bg="none"><span class="swatch swatch--none"></span><span data-label="none"></span></button>
          <button type="button" data-bg="white"><span class="swatch swatch--white"></span><span data-label="white"></span></button>
          <label class="bg-color" data-bg="color"><input type="color" value="${COLOR}" /><span class="swatch swatch--color"></span><span data-label="color"></span></label>
        </div>
      </div>
      <div class="result-actions">
        <button class="btn btn--primary btn--sm" type="button" data-act="download"><span data-label="download"></span><span class="icon">${icon('download')}</span></button>
        <button class="icon-btn" type="button" data-act="remove"><span class="icon">${icon('close')}</span></button>
      </div>
    </div>`;
  item.el = li;

  li.querySelector('.compare-range').addEventListener('input', (e) => setPos(item, Number(e.target.value)));
  li.querySelector('[data-act="download"]').addEventListener('click', (e) => download(item, e.currentTarget));
  li.querySelector('[data-act="remove"]').addEventListener('click', () => removeItem(item));
  li.querySelectorAll('button[data-bg]').forEach((b) => b.addEventListener('click', () => setBackground(item, b.dataset.bg)));
  const colorInput = li.querySelector('.bg-color input');
  colorInput.addEventListener('input', () => {
    item.color = colorInput.value;
    setBackground(item, 'color');
  });
  colorInput.addEventListener('click', () => setBackground(item, 'color'));

  $('results').append(li);
  renderItem(item);
}

function setBackground(item, bg) {
  item.bg = bg;
  renderItem(item);
}

function formatTime(ms) {
  return ms < 1000 ? `${formatNumber(Math.round(ms))} ms` : `${formatNumber(ms / 1000, 1)} s`;
}

function renderItem(item) {
  const li = item.el;
  li.dataset.status = item.status;
  li.querySelector('.result-name').textContent = item.name;
  li.querySelector('.result-size').textContent = item.w
    ? `${item.w} × ${item.h} px${item.resized ? ` · ${t('fondo.resized', { size: `${item.w} × ${item.h}` })}` : ''}`
    : '';
  const status = {
    loading: '',
    queued: model.phase === 'ready' ? t('fondo.queued') : t('fondo.waiting'),
    working: t('fondo.working'),
    done: item.ms != null ? t('fondo.done', { time: formatTime(item.ms) }) : '',
    bad: t('fondo.badImage'),
    failed: t('fondo.failed'),
  }[item.status];
  li.querySelector('.result-status').textContent = status;
  li.querySelectorAll('[data-label]').forEach((el) => {
    const key = el.dataset.label;
    el.textContent = key === 'bg' ? t('fondo.bg') : key === 'download' ? t('fondo.download') : t(`fondo.bg.${key}`);
  });
  li.querySelector('[data-act="remove"]').setAttribute('aria-label', t('fondo.remove'));
  li.querySelector('[data-act="remove"]').title = t('fondo.remove');
  li.querySelector('.compare-range').setAttribute('aria-label', t('fondo.compare'));
  li.querySelector('.bg-picker').setAttribute('aria-label', t('fondo.bg'));

  const done = item.status === 'done';
  li.querySelector('[data-act="download"]').disabled = !done;
  li.querySelector('.compare-range').disabled = !done;
  li.querySelectorAll('[data-bg]').forEach((el) => {
    const on = el.dataset.bg === item.bg;
    el.classList.toggle('is-active', on);
    if (el.tagName === 'BUTTON') el.setAttribute('aria-pressed', String(on));
  });
  const compare = li.querySelector('.compare');
  compare.dataset.bg = item.bg;
  compare.style.setProperty('--bg-color', item.color);
  li.querySelector('.swatch--color').style.background = item.color;
}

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

$('retry').addEventListener('click', ensureModel);
$('clear').addEventListener('click', () => [...items].forEach(removeItem));

function renderCredits() {
  const link = (href, text) => `<a href="${href}" target="_blank" rel="noopener noreferrer">${esc(text)}</a>`;
  $('credits').innerHTML = esc(t('fondo.credits', { model: '\u0001', runtime: '\u0002' }))
    .replace('\u0001', link(MODEL_SOURCE, 'IS-Net (DIS)'))
    .replace('\u0002', link('https://onnxruntime.ai/', 'ONNX Runtime Web'));
}

onLanguage(() => {
  renderStatus();
  renderCredits();
  items.forEach(renderItem);
  fillIcons();
});
startShell({ root: '../../', current: 'fondo', meta: { title: 'fondo.meta', description: 'fondo.metaDesc' } });

// Solo para pruebas automáticas: añadir imágenes sin arrastrarlas.
if (import.meta.env.DEV) window.__fondo = { addFiles, items, model };
