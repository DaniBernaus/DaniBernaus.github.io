// /tools/transcribir/: pasar a texto audios y vídeos en el navegador, con Whisper.
// La página saca el sonido del archivo a 16 kHz (audio.js) y el trabajador
// (worker.js) lo transcribe por trozos de 30 s, avisando de por dónde va. Los
// modelos (models.js) se bajan una vez de Hugging Face y se quedan en el navegador.

import '../fonts.js';
import { startShell } from '../shell.js';
import { onLanguage, t, getLanguage, formatBytes, formatNumber } from '../i18n.js';
import { icon, fillIcons } from '../../icons.js';
import { save, baseName, bindDrop, radioGroup } from '../files.js';
import { MODELS, MODEL_SOURCE, SAMPLE_RATE, CACHE, planOf, isModelUrl } from './models.js';
import { decodeAudio } from './audio.js';
import { tidy, clock, toTxt, toSrt, toVtt } from './subtitles.js';

// Idiomas de la lista (códigos de Whisper; entiende 99, estos son los más usados).
const LANGUAGES = ['es', 'ca', 'en', 'eu', 'gl', 'fr', 'de', 'it', 'pt', 'nl', 'pl', 'ru', 'uk', 'ar', 'tr', 'hi', 'zh', 'ja', 'ko', 'sv'];
const MODEL_IDS = Object.keys(MODELS);
const SETTINGS_KEY = 'danibernaus.transcribir';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const params = new URLSearchParams(location.search);

const settings = loadSettings();

function loadSettings() {
  const base = { model: 'fast', language: '' };
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
    if (MODEL_IDS.includes(saved.model)) base.model = saved.model;
    if (LANGUAGES.includes(saved.language)) base.language = saved.language;
  } catch { /* ajustes por defecto */ }
  return base;
}

function saveSettings() {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch { /* da igual */ }
}

// ---------------------------------------------------------------------------
// Trabajador y modelos
// ---------------------------------------------------------------------------
const engine = {
  backend: null, // 'webgpu' | 'wasm' (cuando lo dice el trabajador)
  models: Object.fromEntries(MODEL_IDS.map((m) => [m, { phase: 'idle', done: 0, fromCache: false, error: null }])),
  stored: {}, // modelo → guardado entero en el navegador
  storedBytes: 0,
};
const items = [];
let nextId = 1;
let busy = null; // el que se está transcribiendo
let worker = null;

function startWorker() {
  worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }) => onWorker(data);
  worker.onerror = (event) => {
    console.error('Trabajador:', event.message);
    for (const m of MODEL_IDS) {
      const state = engine.models[m];
      if (state.phase === 'loading') Object.assign(state, { phase: 'error', error: { reason: 'other', message: event.message || 'worker' } });
    }
    if (busy) finishRun(busy, 'failed');
    renderStatus();
  };
  // ?cpu en la dirección: sin tarjeta gráfica (para probar cómo va en ordenadores sin WebGPU).
  worker.postMessage({ type: 'probe', options: { cpu: params.has('cpu') } });
}

function onWorker(data) {
  const item = data.id != null ? items.find((i) => i.id === data.id) : null;
  if (data.type === 'probe') {
    engine.backend = data.backend;
    refreshStored();
  } else if (data.type === 'progress') {
    const state = engine.models[data.model];
    if (state.phase === 'loading') state.done = data.done;
  } else if (data.type === 'ready') {
    for (const m of MODEL_IDS) {
      if (m !== data.model && engine.models[m].phase === 'ready') engine.models[m].phase = 'idle'; // el trabajador lo ha soltado
    }
    Object.assign(engine.models[data.model], { phase: 'ready', error: null });
    engine.backend = data.backend;
    refreshStored();
    items.forEach(renderItem);
    pump();
  } else if (data.type === 'error') {
    Object.assign(engine.models[data.model], { phase: 'error', error: data });
    items.forEach(renderItem);
  } else if (item && item === busy) {
    if (data.type === 'detected') {
      item.language = data.language;
    } else if (data.type === 'position') {
      item.position = Math.max(item.position, data.time);
      renderProgress(item);
      return;
    } else if (data.type === 'partial') {
      item.position = Math.max(item.position, data.position);
      item.segments = tidy(data.segments, null);
      renderItem(item);
      renderSegments(item);
      return;
    } else if (data.type === 'done') {
      item.segments = tidy(data.segments, item.duration);
      item.language = data.language;
      item.ms = data.ms;
      finishRun(item, item.segments.length ? 'done' : 'empty');
    } else if (data.type === 'failed') {
      console.error('Transcripción:', data.message);
      finishRun(item, 'failed');
    }
  }
  renderStatus();
}

// Pide al trabajador que cargue el modelo elegido (si no está ya o cargándose).
// Mientras transcribe con otro, espera: el trabajador solo tiene uno en memoria.
function prepareModel() {
  const model = settings.model;
  const state = engine.models[model];
  if (busy && busy.model !== model) return;
  if (state.phase === 'idle' || state.phase === 'error') {
    for (const m of MODEL_IDS) {
      if (m !== model && engine.models[m].phase !== 'error') engine.models[m].phase = 'idle'; // el trabajador lo suelta
    }
    Object.assign(state, { phase: 'loading', done: 0, error: null, fromCache: Boolean(engine.stored[model]) });
    worker.postMessage({ type: 'load', model });
    renderStatus();
    items.forEach(renderItem);
  }
}

function pump() {
  if (busy) return;
  const item = items.find((i) => i.status === 'queued');
  if (!item) return;
  const model = settings.model;
  if (engine.models[model].phase !== 'ready') {
    prepareModel();
    return;
  }
  busy = item;
  Object.assign(item, { status: 'working', model, position: 0, segments: [], requested: settings.language || null, language: settings.language || null, ms: null });
  const audio = item.audio;
  item.audio = null;
  worker.postMessage({ type: 'run', id: item.id, model, audio, language: item.requested }, [audio.buffer]);
  renderItem(item);
  renderSegments(item);
}

function finishRun(item, status) {
  item.status = status;
  busy = null;
  renderItem(item);
  renderSegments(item);
  pump();
}

// Qué modelos están guardados enteros en el navegador y cuánto ocupa todo.
async function refreshStored() {
  let cache;
  try {
    cache = await caches.open(CACHE);
  } catch {
    return; // sin Cache API: se descarga cada vez
  }
  const backend = engine.backend || 'wasm';
  for (const m of MODEL_IDS) {
    const found = await Promise.all(planOf(m, backend).urls.map((url) => cache.match(url)));
    engine.stored[m] = found.every(Boolean);
  }
  let bytes = 0;
  for (const request of await cache.keys()) {
    if (!isModelUrl(request.url)) continue;
    const response = await cache.match(request);
    bytes += Number(response?.headers.get('content-length')) || (await response?.blob())?.size || 0;
  }
  engine.storedBytes = bytes;
  renderStatus();
  renderStored();
}

async function forgetModels() {
  const button = $('forget');
  button.disabled = true;
  try {
    const cache = await caches.open(CACHE);
    for (const request of await cache.keys()) {
      if (isModelUrl(request.url)) await cache.delete(request);
    }
  } catch (err) {
    console.error(err);
  }
  button.disabled = false;
  await refreshStored();
}

// ---------------------------------------------------------------------------
// Estado del modelo y ajustes
// ---------------------------------------------------------------------------
function modelSize(model) {
  return planOf(model, engine.backend || 'wasm').size;
}

function renderStatus() {
  const model = settings.model;
  const state = engine.models[model];
  const box = $('model-status');
  const bar = $('model-bar');
  let text = '';
  let percent = null;
  if (state.phase === 'loading') {
    const total = modelSize(model);
    if (state.done < total * 0.995) {
      text = state.fromCache
        ? t('transcribir.loadingCached')
        : t('transcribir.downloading', { done: formatBytes(Math.min(state.done, total)), total: formatBytes(total) });
      percent = Math.min(100, (state.done / total) * 100);
    } else {
      text = t('transcribir.preparing');
    }
  } else if (state.phase === 'ready') {
    text = t('transcribir.ready', { model: t(`transcribir.${model}`) });
  } else if (state.phase === 'error') {
    const reason = state.error?.reason === 'network' ? t('transcribir.netError') : state.error?.message || '';
    text = t('transcribir.modelError', { message: reason });
  } else if (engine.backend) {
    text = engine.stored[model] ? t('transcribir.cached') : t('transcribir.firstTime', { size: formatBytes(modelSize(model)) });
  }
  box.dataset.phase = state.phase;
  $('model-text').textContent = text;
  bar.hidden = percent === null;
  if (percent !== null) bar.firstElementChild.style.width = `${percent.toFixed(1)}%`;
  $('retry').hidden = state.phase !== 'error';

  const backend = engine.backend;
  $('backend').hidden = !backend;
  if (backend) {
    $('backend').innerHTML = `<span class="icon">${icon(backend === 'webgpu' ? 'image' : 'tools')}</span>${esc(t(`transcribir.backend.${backend}`))}`;
  }
  $('model-slow').hidden = backend !== 'wasm';
  renderSizes();
}

function renderSizes() {
  for (const m of MODEL_IDS) {
    const el = document.querySelector(`[data-size="${m}"]`);
    const size = formatBytes(modelSize(m));
    el.textContent = engine.stored[m] ? t('transcribir.sizeStored', { size }) : t('transcribir.size', { size });
    el.classList.toggle('is-stored', Boolean(engine.stored[m]));
  }
}

function renderStored() {
  const names = MODEL_IDS.filter((m) => engine.stored[m]).map((m) => t(`transcribir.${m}`));
  const show = engine.storedBytes > 0;
  $('stored').hidden = !show;
  if (!show) return;
  const list = new Intl.ListFormat(getLanguage(), { type: 'conjunction' }).format(names);
  $('stored-text').textContent = names.length
    ? t('transcribir.stored', { models: list, size: formatBytes(engine.storedBytes) })
    : t('transcribir.storedPart', { size: formatBytes(engine.storedBytes) });
}

function renderModelPicker() {
  document.querySelectorAll('#model [data-value]').forEach((b) => {
    const on = b.dataset.value === settings.model;
    b.setAttribute('aria-checked', String(on));
    b.tabIndex = on ? 0 : -1;
  });
}

function languageName(code) {
  try {
    const name = new Intl.DisplayNames([getLanguage()], { type: 'language' }).of(code);
    if (name && name !== code) return name.charAt(0).toLocaleUpperCase(getLanguage()) + name.slice(1);
  } catch { /* sin Intl.DisplayNames */ }
  return code.toUpperCase();
}

function renderLanguages() {
  const select = $('language');
  const collator = new Intl.Collator(getLanguage());
  const options = LANGUAGES.map((code) => ({ code, name: languageName(code) })).sort((a, b) => collator.compare(a.name, b.name));
  select.innerHTML = `<option value="">${esc(t('transcribir.auto'))}</option>${options
    .map((o) => `<option value="${o.code}">${esc(o.name)}</option>`)
    .join('')}`;
  select.value = settings.language;
}

radioGroup($('model'), (value) => {
  if (value === settings.model) return;
  settings.model = value;
  saveSettings();
  renderModelPicker();
  renderStatus();
  // Si hay algo esperando, se va preparando el nuevo.
  if (items.some((i) => i.status === 'queued' || i.status === 'reading')) prepareModel();
  items.forEach(renderItem);
});
$('language').addEventListener('change', (e) => {
  settings.language = e.target.value;
  saveSettings();
});
$('forget').addEventListener('click', forgetModels);
$('retry').addEventListener('click', () => {
  prepareModel();
  pump();
});

// ---------------------------------------------------------------------------
// Archivos
// ---------------------------------------------------------------------------
async function addFiles(files) {
  if (!files.length) return;
  prepareModel();
  let first = true;
  for (const file of files) {
    const item = { id: nextId++, file, name: file.name || t('transcribir.recName'), status: 'reading', segments: [], position: 0, duration: 0 };
    items.push(item);
    createItem(item);
    if (first) {
      item.el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      first = false;
    }
  }
  $('results-head').hidden = items.length < 2;
  // De uno en uno: el sonido de un vídeo largo ocupa bastante.
  for (const item of items.filter((i) => i.status === 'reading' && !i.reading)) await read(item);
}

async function read(item) {
  item.reading = true;
  try {
    item.audio = await decodeAudio(item.file);
    item.duration = item.audio.length / SAMPLE_RATE;
    item.status = item.duration >= 0.1 ? 'queued' : 'empty';
    if (item.status === 'empty') item.audio = null;
  } catch (err) {
    console.warn('No se puede leer el audio:', err);
    item.status = 'bad';
  }
  item.reading = false;
  if (item.removed) return;
  renderItem(item);
  pump();
}

function removeItem(item) {
  item.removed = true;
  items.splice(items.indexOf(item), 1);
  item.el.remove();
  URL.revokeObjectURL(item.url);
  item.audio = null;
  if (item === busy) {
    // Para parar a Whisper a medias hay que cerrar el trabajador; el modelo se
    // vuelve a cargar (del navegador) para lo siguiente.
    worker.terminate();
    busy = null;
    for (const m of MODEL_IDS) Object.assign(engine.models[m], { phase: 'idle', done: 0, error: null });
    startWorker();
    renderStatus();
    pump();
  }
  $('results-head').hidden = items.length < 2;
}

async function again(item) {
  if (item.status !== 'done' && item.status !== 'failed' && item.status !== 'empty') return;
  item.status = 'reading';
  item.segments = [];
  renderItem(item);
  renderSegments(item);
  prepareModel();
  await read(item);
}

function textOf(item) {
  return toTxt(item.segments).trim();
}

function download(item, format) {
  const make = { txt: toTxt, srt: toSrt, vtt: toVtt }[format];
  const type = { txt: 'text/plain', srt: 'application/x-subrip', vtt: 'text/vtt' }[format];
  save(new Blob([make(item.segments)], { type: `${type};charset=utf-8` }), `${baseName(item.name, 'audio')}.${format}`);
}

async function copy(item, button) {
  try {
    await navigator.clipboard.writeText(textOf(item));
    item.copied = true;
    renderItem(item);
    clearTimeout(item.copiedTimer);
    item.copiedTimer = setTimeout(() => {
      item.copied = false;
      if (!item.removed) renderItem(item);
    }, 1800);
  } catch {
    // Sin permiso para el portapapeles: se selecciona el texto para copiarlo a mano.
    const range = document.createRange();
    range.selectNodeContents(item.el.querySelector('.tr-segments'));
    getSelection().removeAllRanges();
    getSelection().addRange(range);
    button.focus();
  }
}

// ---------------------------------------------------------------------------
// Tarjetas
// ---------------------------------------------------------------------------
const PLAINTEXT = (() => {
  const probe = document.createElement('span');
  try {
    probe.contentEditable = 'plaintext-only';
    return probe.contentEditable === 'plaintext-only' ? 'plaintext-only' : 'true';
  } catch {
    return 'true';
  }
})();

function createItem(item) {
  const li = document.createElement('li');
  li.className = 'tr-item';
  li.innerHTML = `
    <div class="tr-head">
      <div class="tr-info">
        <p class="tr-name"></p>
        <p class="tr-meta mono"></p>
      </div>
      <button class="icon-btn" type="button" data-act="remove"><span class="icon">${icon('close')}</span></button>
    </div>
    <div class="tr-progress">
      <div class="bar"><span></span></div>
      <p class="tr-status"></p>
    </div>
    <audio class="tr-player" controls preload="metadata"></audio>
    <p class="tr-tip"></p>
    <ol class="tr-segments"></ol>
    <div class="tr-actions">
      <button class="btn btn--primary btn--sm" type="button" data-act="copy"><span class="icon">${icon('copy')}</span><span data-label="copy"></span></button>
      <div class="tr-formats" role="group">
        <span class="tr-formats-label" data-label="download"></span>
        <button type="button" data-act="txt">TXT</button>
        <button type="button" data-act="srt">SRT</button>
        <button type="button" data-act="vtt">VTT</button>
      </div>
      <button class="btn btn--ghost btn--sm" type="button" data-act="again"><span class="icon">${icon('repeat')}</span><span data-label="again"></span></button>
    </div>`;
  item.el = li;

  const player = li.querySelector('.tr-player');
  item.url = URL.createObjectURL(item.file);
  player.src = item.url;
  player.addEventListener('error', () => {
    player.hidden = true;
    item.noPlayer = true;
    renderItem(item);
  });
  player.addEventListener('timeupdate', () => markNow(item));

  li.addEventListener('click', (e) => {
    const time = e.target.closest('.tr-time');
    if (time && !item.noPlayer) {
      player.currentTime = Number(time.dataset.time);
      player.play().catch(() => {});
      return;
    }
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'remove') removeItem(item);
    else if (act === 'copy') copy(item, e.target.closest('button'));
    else if (act === 'again') again(item);
    else if (act === 'txt' || act === 'srt' || act === 'vtt') download(item, act);
  });
  // Correcciones a mano: se guardan en el trozo y salen en las descargas.
  li.querySelector('.tr-segments').addEventListener('input', (e) => {
    const text = e.target.closest('.tr-text');
    const segment = text && item.segments[Number(text.dataset.i)];
    if (segment) segment.text = text.textContent;
  });

  $('results').append(li);
  renderItem(item);
  renderSegments(item);
}

// Lo que ha tardado: "0,8 s", "12 s", "1:05".
function formatTime(ms) {
  const s = ms / 1000;
  if (s < 10) return `${formatNumber(s, 1)} s`;
  if (s < 60) return `${formatNumber(Math.round(s))} s`;
  return clock(Math.round(s));
}

function renderItem(item) {
  const li = item.el;
  if (!li) return;
  const { status } = item;
  li.dataset.status = status;
  li.querySelector('.tr-name').textContent = item.name;

  const meta = [];
  if (item.duration) meta.push(clock(item.duration));
  meta.push(formatBytes(item.file.size));
  if (item.language && (status === 'working' || status === 'done')) {
    const name = languageName(item.language);
    meta.push(item.requested ? name : t('transcribir.detected', { language: name }));
  }
  if (item.model && status !== 'reading' && status !== 'queued') meta.push(t(`transcribir.${item.model}`));
  li.querySelector('.tr-meta').innerHTML = meta.map((m) => `<span>${esc(m)}</span>`).join(' · ');

  const phase = engine.models[settings.model].phase;
  const statusText = {
    reading: t('transcribir.reading'),
    queued: phase === 'ready' ? t('transcribir.queued') : t('transcribir.waiting'),
    working: '',
    done: item.ms != null ? t('transcribir.done', { time: formatTime(item.ms) }) : '',
    empty: t('transcribir.empty'),
    bad: t('transcribir.bad'),
    failed: t('transcribir.failed'),
  }[status];
  if (status !== 'working') li.querySelector('.tr-status').textContent = statusText;
  renderProgress(item);

  const finished = status === 'done';
  li.querySelector('.tr-tip').textContent = finished ? t(item.noPlayer ? 'transcribir.tipEdit' : 'transcribir.tip') : '';
  li.querySelectorAll('[data-label]').forEach((el) => {
    const key = el.dataset.label;
    el.textContent = key === 'copy' && item.copied ? t('transcribir.copied') : t(`transcribir.${key}`);
  });
  const remove = li.querySelector('[data-act="remove"]');
  remove.setAttribute('aria-label', t(status === 'working' ? 'transcribir.cancel' : 'transcribir.remove'));
  remove.title = remove.getAttribute('aria-label');
  li.querySelector('.tr-player').setAttribute('aria-label', t('transcribir.player'));
  li.querySelector('.tr-segments').setAttribute('aria-label', t('transcribir.transcript'));
  li.querySelector('.tr-formats').setAttribute('aria-label', t('transcribir.download'));
  li.querySelectorAll('.tr-formats button').forEach((b) => {
    b.disabled = !finished;
    b.title = t('transcribir.downloadAs', { format: b.textContent });
  });
  li.querySelector('[data-act="copy"]').disabled = !finished;
  li.querySelector('[data-act="again"]').disabled = !(finished || status === 'failed' || status === 'empty');
  li.querySelectorAll('.tr-time').forEach((b) => b.setAttribute('aria-label', t('transcribir.listen', { time: b.textContent })));
}

function renderProgress(item) {
  const li = item.el;
  if (!li || item.status !== 'working') return;
  const share = item.duration ? Math.min(1, item.position / item.duration) : 0;
  li.querySelector('.tr-progress .bar span').style.width = `${(share * 100).toFixed(1)}%`;
  li.querySelector('.tr-status').textContent = item.position > 0
    ? t('transcribir.workingAt', { done: clock(item.position), total: clock(item.duration) })
    : t('transcribir.working');
}

function renderSegments(item) {
  const list = item.el?.querySelector('.tr-segments');
  if (!list) return;
  const editable = item.status === 'done';
  list.innerHTML = item.segments
    .map((s, i) => `<li class="tr-seg"><button class="tr-time mono" type="button" data-time="${s.start}"${item.noPlayer ? ' disabled' : ''}>${clock(s.start)}</button><span class="tr-text" data-i="${i}"${editable ? ` contenteditable="${PLAINTEXT}" spellcheck="false"` : ''}>${esc(s.text)}</span></li>`)
    .join('');
  list.hidden = !item.segments.length;
  if (item.status === 'working') list.scrollTop = list.scrollHeight;
  list.querySelectorAll('.tr-time').forEach((b) => b.setAttribute('aria-label', t('transcribir.listen', { time: b.textContent })));
}

// Mientras suena, se marca el trozo que se está oyendo.
function markNow(item) {
  const time = item.el.querySelector('.tr-player').currentTime;
  const index = item.segments.findIndex((s) => time >= s.start && time < s.end);
  item.el.querySelectorAll('.tr-seg').forEach((li, i) => li.classList.toggle('is-now', i === index));
}

// ---------------------------------------------------------------------------
// Grabar con el micrófono
// ---------------------------------------------------------------------------
const rec = { recorder: null, started: 0, timer: 0, error: null };

function renderRecord() {
  const recording = Boolean(rec.recorder);
  $('record').classList.toggle('is-recording', recording);
  $('record').setAttribute('aria-pressed', String(recording));
  $('record-label').textContent = recording
    ? t('transcribir.recording', { time: clock((performance.now() - rec.started) / 1000) })
    : t('transcribir.record');
  $('record').querySelector('.icon').innerHTML = icon(recording ? 'stop' : 'mic');
  $('record-error').hidden = !rec.error;
  if (rec.error) $('record-error').textContent = t(`transcribir.${rec.error}`);
}

async function toggleRecord() {
  if (rec.recorder) {
    rec.recorder.stop();
    return;
  }
  rec.error = null;
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
    rec.error = 'recUnsupported';
    renderRecord();
    return;
  }
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  } catch (err) {
    rec.error = err?.name === 'NotFoundError' || err?.name === 'OverconstrainedError' ? 'recNoMic' : 'recDenied';
    renderRecord();
    return;
  }
  const type = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'].find((m) => MediaRecorder.isTypeSupported?.(m));
  const recorder = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
  const chunks = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size) chunks.push(e.data);
  };
  recorder.onstop = () => {
    stream.getTracks().forEach((track) => track.stop());
    clearInterval(rec.timer);
    rec.recorder = null;
    renderRecord();
    const mime = recorder.mimeType || type || 'audio/webm';
    const ext = mime.includes('mp4') ? 'm4a' : mime.includes('ogg') ? 'ogg' : 'webm';
    const now = new Date();
    const stamp = `${String(now.getHours()).padStart(2, '0')}-${String(now.getMinutes()).padStart(2, '0')}-${String(now.getSeconds()).padStart(2, '0')}`;
    if (chunks.length) addFiles([new File(chunks, `${t('transcribir.recName')} ${stamp}.${ext}`, { type: mime.split(';')[0] })]);
  };
  rec.recorder = recorder;
  rec.started = performance.now();
  rec.timer = setInterval(renderRecord, 250);
  recorder.start(1000);
  renderRecord();
  prepareModel(); // así está listo al parar
}

$('record').addEventListener('click', (e) => {
  e.stopPropagation(); // no abrir el selector de archivos de la zona
  toggleRecord();
});
$('record-error').addEventListener('click', (e) => e.stopPropagation());

// ---------------------------------------------------------------------------
// Entrada, idioma y créditos
// ---------------------------------------------------------------------------
bindDrop({ dropzone: $('dropzone'), input: $('file-input'), pick: $('pick'), onFiles: addFiles });
$('clear').addEventListener('click', () => [...items].forEach(removeItem));

function renderCredits() {
  const link = (href, text) => `<a href="${href}" target="_blank" rel="noopener noreferrer">${esc(text)}</a>`;
  const parts = {
    model: link(MODEL_SOURCE, 'Whisper'),
    onnx: link('https://huggingface.co/onnx-community', 'onnx-community'),
    library: link('https://huggingface.co/docs/transformers.js', 'Transformers.js'),
    runtime: link('https://onnxruntime.ai/', 'ONNX Runtime Web'),
  };
  const keys = Object.keys(parts);
  let html = esc(t('transcribir.credits', Object.fromEntries(keys.map((k, i) => [k, String.fromCharCode(1 + i)]))));
  keys.forEach((k, i) => {
    html = html.replace(String.fromCharCode(1 + i), parts[k]);
  });
  $('credits').innerHTML = html;
}

onLanguage(() => {
  renderLanguages();
  renderModelPicker();
  renderStatus();
  renderStored();
  renderRecord();
  renderCredits();
  items.forEach(renderItem);
  fillIcons();
});
startWorker();
startShell({ root: '../../', current: 'transcribir', meta: { title: 'transcribir.meta', description: 'transcribir.metaDesc' } });

// Solo para pruebas automáticas: añadir archivos sin arrastrarlos.
if (import.meta.env.DEV) window.__transcribir = { addFiles, items, engine, settings };
