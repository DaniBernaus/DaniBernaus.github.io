// /tools/metadatos/: ver, cambiar y quitar los metadatos de fotos, música,
// vídeos y PDF, en el navegador. Cada formato tiene su lector y su escritor
// (formats.js y los demás de esta carpeta); esta página hace la lista, el
// formulario, la tabla con todos los datos y las descargas. Antes de dar un
// archivo, se vuelve a leer para comprobar que ha quedado bien.

import '../fonts.js';
import { startShell } from '../shell.js';
import { onLanguage, t, getLanguage, formatBytes, formatNumber } from '../i18n.js';
import { icon, fillIcons } from '../../icons.js';
import { save, bindDrop } from '../files.js';
import { makeZip, uniqueNames } from '../images/zip.js';
import { readFile, Unsupported } from './formats.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const items = [];
let nextId = 1;
let selected = null;
let zipping = false;

// Nombre de cada campo (algunos cambian según el tipo de archivo).
const LABEL = { photo: { title: 'caption', date: 'date' }, video: { artist: 'author', year: 'when' } };
const fieldLabel = (kind, key) => t(`metadatos.field.${LABEL[kind]?.[key] || key}`);
const INPUT = { date: 'datetime', created: 'datetime', modified: 'datetime', comment: 'textarea' };
const HINT = { track: 'metadatos.hint.track', disc: 'metadatos.hint.track', keywords: 'metadatos.hint.keywords' };
const WIDE = new Set(['comment', 'title', 'keywords', 'subject']);

const sizeText = (bytes) => (bytes < 1000 ? `${formatNumber(bytes)} B` : formatBytes(bytes));
const ready = () => items.filter((i) => i.status === 'ready');

// ---------------------------------------------------------------------------
// Archivos
// ---------------------------------------------------------------------------
async function addFiles(files) {
  const added = files.map((file) => ({
    id: nextId++,
    file,
    name: file.name || 'archivo',
    status: 'reading',
    edits: {},
    gps: undefined, // undefined: igual · null: quitar · { lat, lon }: nueva
    gpsText: '',
    gpsBad: false,
    cover: undefined, // undefined: igual · null: quitar · { data, mime, url }: nueva
    remove: new Set(),
    strip: false,
    urls: {},
    allOpen: false,
  }));
  if (!added.length) return;
  const first = !items.length;
  items.push(...added);
  selected = added[0];
  renderAll();
  if (first) $('results').scrollIntoView({ behavior: 'smooth', block: 'start' });
  for (const item of added) await read(item);
}

async function read(item) {
  try {
    item.meta = await readFile(item.file);
    item.status = item.meta.readonly || 'ready';
    item.gpsText = gpsText(item.meta.gps);
  } catch (err) {
    console.warn(`No se puede leer ${item.name}:`, err);
    item.status = err instanceof Unsupported ? err.reason : 'bad';
  }
  if (item.gone) return;
  renderList();
  renderTotal();
  if (item === selected) renderEditor();
}

function removeItem(item) {
  item.gone = true;
  revoke(item);
  const index = items.indexOf(item);
  items.splice(index, 1);
  if (selected === item) selected = items[index] || items[index - 1] || null;
  renderAll();
}

function revoke(item) {
  for (const url of Object.values(item.urls).flat()) URL.revokeObjectURL(url);
  item.urls = {};
}

const fileUrl = (item) => (item.urls.file ||= URL.createObjectURL(item.file));
function coverUrl(item) {
  if (item.cover) return item.cover.url;
  if (item.cover === null || !item.meta?.cover) return '';
  return (item.urls.cover ||= URL.createObjectURL(new Blob([item.meta.cover.data], { type: item.meta.cover.mime })));
}

// ---------------------------------------------------------------------------
// Cambios
// ---------------------------------------------------------------------------
function changesOf(item) {
  const fields = {};
  for (const [key, value] of Object.entries(item.edits)) fields[key] = value.trim();
  const cover = item.cover ? { data: item.cover.data, mime: item.cover.mime } : item.cover;
  return { fields, gps: item.gps, cover, remove: new Set(item.remove), strip: item.strip };
}

const hasChanges = (item) => item.status === 'ready'
  && (item.strip || Object.keys(item.edits).length > 0 || item.gps !== undefined || item.cover !== undefined || item.remove.size > 0);

function resetItem(item) {
  item.edits = {};
  item.gps = undefined;
  item.gpsText = gpsText(item.meta.gps);
  item.gpsBad = false;
  if (item.cover?.url) URL.revokeObjectURL(item.cover.url);
  item.cover = undefined;
  item.remove.clear();
  item.strip = false;
  item.error = '';
}

// Hace el archivo nuevo y lo vuelve a leer para comprobar que está bien.
async function build(item) {
  const blob = await item.meta.write(changesOf(item));
  const again = await readFile(new File([blob], item.name, { type: item.file.type }));
  if (again.format !== item.meta.format) throw new Error('El archivo nuevo no se puede leer');
  if (item.meta.kind === 'photo') {
    try {
      (await createImageBitmap(blob)).close();
    } catch (err) {
      // Si el original tampoco lo abre este navegador, no es culpa del cambio.
      let original = true;
      try {
        (await createImageBitmap(item.file)).close();
      } catch {
        original = false;
      }
      if (original) throw err;
    }
  }
  return blob;
}

async function download(item) {
  if (!hasChanges(item) || item.saving || item.gpsBad) return;
  item.saving = true;
  item.error = '';
  updateEditor(item);
  try {
    save(await build(item), item.name);
  } catch (err) {
    console.error(`No se ha podido guardar ${item.name}:`, err);
    item.error = t('metadatos.failed');
  }
  item.saving = false;
  updateEditor(item);
  renderList();
}

async function downloadAll() {
  if (zipping) return;
  zipping = true;
  renderTotal();
  try {
    const files = [];
    for (const item of ready()) {
      if (!hasChanges(item)) {
        files.push({ name: item.name, blob: item.file });
        continue;
      }
      try {
        item.error = '';
        files.push({ name: item.name, blob: await build(item) });
      } catch (err) {
        console.error(`No se ha podido guardar ${item.name}:`, err);
        item.error = t('metadatos.failed');
      }
    }
    const names = uniqueNames(files.map((f) => f.name));
    save(await makeZip(files.map((f, i) => ({ name: names[i], blob: f.blob }))), `${t('metadatos.zipName')}.zip`);
  } catch (err) {
    console.error('ZIP:', err);
  }
  zipping = false;
  renderAll();
}

// ---------------------------------------------------------------------------
// Ubicación
// ---------------------------------------------------------------------------
const fixed = (n) => Number(n.toFixed(6)).toString();
const gpsText = (gps) => (gps ? `${fixed(gps.lat)}, ${fixed(gps.lon)}` : '');
const mapUrl = ({ lat, lon }) => `https://www.openstreetmap.org/?mlat=${fixed(lat)}&mlon=${fixed(lon)}#map=16/${fixed(lat)}/${fixed(lon)}`;

// '41.38250, 2.17690', '41,3825 2,1769' o '41.3825° N, 2.1769° E' → { lat, lon }
function parseGps(s) {
  const parts = s.replace(/°/g, ' ').match(/[-+]?\d+(?:[.,]\d+)?\s*[NSEWnsew]?/g);
  if (!parts || parts.length !== 2 || /[^\d\s.,°+\-NSEWnsew]/.test(s)) return null;
  const [lat, lon] = parts.map((p) => {
    const value = Number.parseFloat(p.replace(',', '.'));
    return /[SWsw]/.test(p) ? -value : value;
  });
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  return { lat, lon };
}

function onGpsInput(item, value) {
  item.gpsText = value;
  const original = item.meta.gps;
  item.gpsBad = false;
  if (!value.trim()) item.gps = original ? null : undefined;
  else {
    const gps = parseGps(value);
    if (!gps) item.gpsBad = true;
    else if (original && Math.abs(gps.lat - original.lat) < 1e-7 && Math.abs(gps.lon - original.lon) < 1e-7) item.gps = undefined;
    else item.gps = gps;
  }
}

// ---------------------------------------------------------------------------
// Pintar
// ---------------------------------------------------------------------------
function renderAll() {
  renderList();
  renderEditor();
  renderTotal();
}

function renderTotal() {
  const changed = items.filter(hasChanges).length;
  const total = t(items.length === 1 ? 'metadatos.total.one' : 'metadatos.total.many', { count: formatNumber(items.length) });
  $('total').textContent = changed ? t('metadatos.total.changed', { total, count: formatNumber(changed) }) : total;
  $('results').hidden = !items.length;
  const many = items.length > 1;
  $('grid').classList.toggle('is-single', !many);
  const list = ready();
  $('strip-all').hidden = !many || !list.length;
  $('download-all').hidden = !many;
  $('strip-all-label').textContent = t(list.length && list.every((i) => i.strip) ? 'metadatos.keepAll' : 'metadatos.stripAll');
  $('download-all').disabled = zipping || !changed;
  $('download-all-label').textContent = t(zipping ? 'metadatos.preparing' : 'metadatos.downloadAll');
}

function renderList() {
  $('list').innerHTML = items.map((item) => {
    const m = item.meta;
    let thumb = `<span class="md-thumb-icon">${icon(item.status === 'ready' || item.status === 'encrypted' ? kindIcon(m.kind) : 'file')}</span>`;
    if (item.status === 'ready' && m.kind === 'photo') thumb = `<img src="${fileUrl(item)}" alt="" loading="lazy" decoding="async">`;
    else if (item.status === 'ready' && m.kind === 'audio' && coverUrl(item)) thumb = `<img src="${coverUrl(item)}" alt="" loading="lazy">`;
    let info;
    if (item.status === 'reading') info = `<span>${esc(t('metadatos.reading'))}</span>`;
    else if (item.status !== 'ready') info = `<span class="md-bad-text">${esc(statusText(item.status))}</span>`;
    else {
      const parts = [m.label, sizeText(item.file.size), countText(m.entries.length)];
      info = parts.map((p) => `<span>${esc(p)}</span>`).join(' · ');
      if (item.error) info += `<br><span class="md-bad-text">${esc(item.error)}</span>`;
    }
    const chips = [];
    if (item.status === 'ready') {
      if (m.gps && item.gps === undefined && !item.strip) chips.push(`<span class="md-chip md-chip--warn" title="${esc(t('metadatos.chip.gpsTitle'))}">${icon('pin')}GPS</span>`);
      if (item.strip) chips.push(`<span class="md-chip md-chip--ok">${esc(t('metadatos.chip.strip'))}</span>`);
      else if (hasChanges(item)) chips.push(`<span class="md-chip md-chip--ok">${esc(t('metadatos.chip.changed'))}</span>`);
    }
    const current = item === selected;
    return `
      <li class="cz-item md-item${current ? ' is-selected' : ''}" data-id="${item.id}" data-status="${item.status}">
        <button class="cz-row" type="button" data-act="select"${current ? ' aria-current="true"' : ''}>
          <span class="cz-thumb md-thumb">${thumb}</span>
          <span class="cz-info">
            <span class="cz-name">${esc(item.name)}</span>
            <span class="cz-meta mono">${info}</span>
          </span>
          <span class="md-chips">${chips.join('')}</span>
        </button>
        <button class="icon-btn" type="button" data-act="remove" title="${esc(t('metadatos.remove'))}" aria-label="${esc(`${t('metadatos.remove')}: ${item.name}`)}"><span class="icon">${icon('close')}</span></button>
      </li>`;
  }).join('');
}

const kindIcon = (kind) => ({ photo: 'image', audio: 'music', video: 'play', pdf: 'file' })[kind] || 'file';
const countText = (n) => (n === 1 ? t('metadatos.count.one') : n ? t('metadatos.count.many', { count: formatNumber(n) }) : t('metadatos.count.none'));
const statusText = (status) => t(`metadatos.${status === 'format' ? 'unsupported' : status}`);

function renderEditor() {
  const box = $('editor');
  const item = selected;
  if (item?.urls.entries) {
    item.urls.entries.forEach((url) => URL.revokeObjectURL(url));
    item.urls.entries = [];
  }
  if (!item) {
    box.innerHTML = '';
    return;
  }
  box.dataset.id = item.id;
  box.dataset.status = item.status;
  if (item.status === 'reading') {
    box.innerHTML = `<div class="md-wait"><span class="spinner"></span><p>${esc(t('metadatos.reading'))}</p></div>`;
    return;
  }
  if (item.status !== 'ready') {
    box.innerHTML = `
      <div class="md-message">
        <span class="md-message-icon">${icon(item.status === 'encrypted' ? 'shield' : 'file')}</span>
        <h2 class="md-name">${esc(item.name)}</h2>
        <p>${esc(statusText(item.status))}</p>
      </div>`;
    return;
  }
  const m = item.meta;
  box.innerHTML = `
    ${headHtml(item)}
    ${gpsAlertHtml(item)}
    <p class="md-strip-note"${item.strip ? '' : ' hidden'}><span class="icon">${icon('eraser')}</span><span>${esc(t(`metadatos.strip.${m.kind}`))}</span></p>
    <section class="md-section" aria-labelledby="md-main-title">
      <h3 class="mini-title mono" id="md-main-title">${esc(t('metadatos.main'))}</h3>
      <div class="md-fields">${m.fieldKeys.map((key) => fieldHtml(item, key)).join('')}${m.canGps ? gpsFieldHtml(item) : ''}</div>
      ${m.canCover ? coverHtml(item) : ''}
    </section>
    ${allHtml(item)}
    ${m.notes.map((note) => `<p class="md-note"><span class="icon">${icon('shield')}</span><span>${esc(t(`metadatos.note.${note}`))}</span></p>`).join('')}
    <div class="md-actions">
      <button class="btn btn--primary" type="button" data-act="download"><span class="icon">${icon('download')}</span><span data-label="download"></span></button>
      <button class="btn btn--ghost" type="button" data-act="strip" aria-pressed="${item.strip}"><span class="icon">${icon('eraser')}</span><span>${esc(t(item.strip ? 'metadatos.keep' : 'metadatos.strip'))}</span></button>
      <button class="btn btn--ghost" type="button" data-act="reset"><span class="icon">${icon('repeat')}</span><span>${esc(t('metadatos.reset'))}</span></button>
    </div>
    <p class="md-status" role="status" aria-live="polite"></p>`;
  box.querySelectorAll('img[data-entry-image]').forEach((img) => {
    const e = m.entries.find((x) => x.id === img.dataset.entryImage);
    const url = URL.createObjectURL(new Blob([e.value.image]));
    item.urls.entries = (item.urls.entries || []).concat(url);
    img.src = url;
  });
  updateEditor(item);
}

function headHtml(item) {
  const m = item.meta;
  const sub = [m.tagLabel ? `${m.label} · ${m.tagLabel}` : m.label, sizeText(item.file.size)];
  if (m.width && m.height) sub.push(`${formatNumber(m.width)} × ${formatNumber(m.height)} px`);
  let preview;
  if (m.kind === 'photo') preview = `<img src="${fileUrl(item)}" alt="${esc(t('metadatos.preview'))}" decoding="async">`;
  else if (m.kind === 'video') preview = `<video src="${fileUrl(item)}" controls preload="metadata" playsinline></video>`;
  else if (m.kind === 'audio') {
    const cover = coverUrl(item);
    preview = `${cover ? `<img src="${cover}" alt="${esc(t('metadatos.cover'))}">` : `<span class="md-preview-icon">${icon('music')}</span>`}
      <audio src="${fileUrl(item)}" controls preload="metadata"></audio>`;
  } else preview = `<span class="md-preview-icon">${icon('file')}</span>`;
  return `
    <div class="md-head">
      <div class="md-preview md-preview--${m.kind}">${preview}</div>
      <div class="md-head-info">
        <h2 class="md-name">${esc(item.name)}</h2>
        <p class="md-sub mono">${sub.map(esc).join(' · ')}</p>
        ${summaryHtml(item)}
      </div>
    </div>`;
}

function summaryHtml(item) {
  const rows = item.meta.summary.map((s) => {
    let value = s.value;
    if (s.date) value = formatDate(s.date, s.utc);
    if (s.seconds != null) value = clock(s.seconds);
    if (s.number != null) value = formatNumber(s.number);
    if (s.yes) value = t('metadatos.sum.yes');
    return value ? `<div><dt>${esc(t(`metadatos.sum.${s.key}`))}</dt><dd>${esc(value)}</dd></div>` : '';
  }).join('');
  return rows ? `<dl class="md-summary">${rows}</dl>` : '';
}

function formatDate(value, utc) {
  const date = new Date(utc ? `${value}Z` : value);
  if (Number.isNaN(date.getTime())) return value;
  const locale = { es: 'es-ES', ca: 'ca-ES', en: 'en-GB' }[getLanguage()];
  return new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeStyle: 'short' }).format(date);
}

function clock(seconds) {
  const s = Math.round(seconds);
  const two = (n) => String(n).padStart(2, '0');
  return s >= 3600 ? `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}` : `${Math.floor(s / 60)}:${two(s % 60)}`;
}

function gpsAlertHtml(item) {
  const { gps, kind } = item.meta;
  if (!gps || item.gps !== undefined || item.strip) return '';
  return `
    <div class="md-alert">
      <span class="icon">${icon('pin')}</span>
      <div>
        <p>${esc(t(kind === 'video' ? 'metadatos.gps.alertVideo' : 'metadatos.gps.alert'))} <span class="mono md-alert-coords">${esc(gpsText(gps))}</span></p>
        <p class="md-alert-actions">
          <a class="btn btn--ghost btn--sm" href="${esc(mapUrl(gps))}" target="_blank" rel="noopener noreferrer"><span class="icon">${icon('external')}</span><span>${esc(t('metadatos.gps.map'))}</span></a>
          <button class="btn btn--ghost btn--sm" type="button" data-act="gps-remove"><span class="icon">${icon('trash')}</span><span>${esc(t('metadatos.gps.remove'))}</span></button>
        </p>
      </div>
    </div>`;
}

function fieldHtml(item, key) {
  const m = item.meta;
  const type = INPUT[key] || 'text';
  const value = Object.hasOwn(item.edits, key) ? item.edits[key] : m.fields[key] || '';
  const id = `md-field-${key}`;
  const off = item.strip ? ' disabled' : '';
  const control = type === 'textarea'
    ? `<textarea class="md-input" id="${id}" rows="2" data-field="${key}"${off}>${esc(value)}</textarea>`
    : `<input class="md-input" id="${id}" type="${type === 'datetime' ? 'datetime-local' : 'text'}"${type === 'datetime' ? ' step="1"' : ''} value="${esc(value)}" data-field="${key}" autocomplete="off"${off} />`;
  const hint = HINT[key] ? `<span class="md-hint">${esc(t(HINT[key]))}</span>` : '';
  return `
    <div class="md-field${WIDE.has(key) ? ' md-field--wide' : ''}" data-key="${key}">
      <label class="md-label" for="${id}">${esc(fieldLabel(m.kind, key))}<span class="md-dot" title="${esc(t('metadatos.changed'))}"></span></label>
      ${control}${hint}
    </div>`;
}

function gpsFieldHtml(item) {
  const off = item.strip ? ' disabled' : '';
  return `
    <div class="md-field md-field--wide" data-key="gps">
      <label class="md-label" for="md-gps">${esc(t('metadatos.gps.label'))}<span class="md-dot" title="${esc(t('metadatos.changed'))}"></span></label>
      <div class="md-gps-row">
        <input class="md-input mono" id="md-gps" type="text" inputmode="decimal" placeholder="41.38250, 2.17690" value="${esc(item.gpsText)}" data-gps autocomplete="off" spellcheck="false"${off} />
        <a class="btn btn--ghost btn--sm md-gps-map" target="_blank" rel="noopener noreferrer" data-map><span class="icon">${icon('external')}</span><span>${esc(t('metadatos.gps.map'))}</span></a>
      </div>
      <span class="md-hint" data-gps-help></span>
    </div>`;
}

function coverHtml(item) {
  const url = coverUrl(item);
  const off = item.strip ? ' disabled' : '';
  return `
    <div class="md-cover" data-key="cover">
      <p class="md-label">${esc(t('metadatos.cover'))}<span class="md-dot" title="${esc(t('metadatos.changed'))}"></span></p>
      <div class="md-cover-row">
        <span class="md-cover-image">${url ? `<img src="${url}" alt="">` : `<span class="md-preview-icon">${icon('music')}</span>`}</span>
        <div class="md-cover-actions">
          <p class="md-hint">${esc(url ? (item.cover ? `${item.cover.mime.replace('image/', '').toUpperCase()} · ${sizeText(item.cover.data.length)}` : `${item.meta.cover.mime.replace('image/', '').toUpperCase()} · ${sizeText(item.meta.cover.data.length)}`) : t('metadatos.cover.none'))}</p>
          <div class="md-cover-buttons">
            <button class="btn btn--ghost btn--sm" type="button" data-act="cover-pick"${off}><span class="icon">${icon('image')}</span><span>${esc(t(url ? 'metadatos.cover.change' : 'metadatos.cover.add'))}</span></button>
            ${url ? `<button class="btn btn--ghost btn--sm" type="button" data-act="cover-remove"${off}><span class="icon">${icon('trash')}</span><span>${esc(t('metadatos.cover.remove'))}</span></button>` : ''}
          </div>
          <p class="md-hint md-bad-text" data-cover-error hidden>${esc(t('metadatos.cover.bad'))}</p>
        </div>
      </div>
    </div>`;
}

function linkedName(item, field) {
  if (field === 'gps') return t('metadatos.gps.title');
  if (field === 'cover') return t('metadatos.cover');
  return fieldLabel(item.meta.kind, field);
}

function allHtml(item) {
  const { entries } = item.meta;
  if (!entries.length) return `<p class="md-none"><span class="icon">${icon('check')}</span><span>${esc(t('metadatos.allNone'))}</span></p>`;
  const groups = new Map();
  for (const e of entries) {
    if (!groups.has(e.group)) groups.set(e.group, []);
    groups.get(e.group).push(e);
  }
  const body = [...groups].map(([name, list]) => `
    <div class="md-group">
      <h4 class="md-group-title mono">${esc(name)} <span>${formatNumber(list.length)}</span></h4>
      <table class="md-table"><tbody>${list.map((e) => rowHtml(item, e)).join('')}</tbody></table>
    </div>`).join('');
  return `
    <details class="md-all"${item.allOpen ? ' open' : ''}>
      <summary><span>${esc(t('metadatos.all', { count: formatNumber(entries.length) }))}</span><span class="icon">${icon('arrowDown')}</span></summary>
      <p class="md-hint md-all-hint">${esc(t('metadatos.allHint'))}</p>
      ${body}
    </details>`;
}

function rowHtml(item, e) {
  let value;
  if (typeof e.value === 'string') value = e.value.trim() ? esc(e.value) : '<span class="md-empty">—</span>';
  else if (e.value?.image?.length) value = `<span class="md-entry-image"><img data-entry-image="${esc(e.id)}" alt=""><span>${esc(t('metadatos.entry.image', { size: sizeText(e.value.size) }))}</span></span>`;
  else value = `<span class="md-empty">${esc(t('metadatos.entry.binary', { size: sizeText(e.value?.size || 0) }))}</span>`;
  let action = '';
  if (e.linked) {
    const field = linkedName(item, e.linked);
    action = `<span class="md-link" title="${esc(t('metadatos.entry.linked', { field }))}">${esc(field)}</span>`;
  } else if (!e.fixed) action = entryButton(item, e);
  const gone = item.strip || item.remove.has(e.id);
  return `<tr class="${gone ? 'is-removed' : ''}" data-entry="${esc(e.id)}"><th scope="row" class="mono">${esc(e.key)}</th><td>${value}</td><td class="md-row-act">${action}</td></tr>`;
}

function entryButton(item, e) {
  const gone = item.remove.has(e.id);
  const label = t(gone ? 'metadatos.entry.restore' : 'metadatos.entry.remove', { name: e.key });
  return `<button class="md-x" type="button" data-act="entry" data-id="${esc(e.id)}" aria-pressed="${gone}" title="${esc(label)}" aria-label="${esc(label)}"${item.strip ? ' disabled' : ''}><span class="icon">${icon(gone ? 'repeat' : 'trash')}</span></button>`;
}

// Lo que cambia mientras se escribe (sin volver a pintar todo el formulario).
function updateEditor(item) {
  const box = $('editor');
  if (item !== selected || item.status !== 'ready' || !box.querySelector('.md-actions')) return;
  const m = item.meta;
  box.querySelectorAll('.md-field[data-key]').forEach((field) => {
    const key = field.dataset.key;
    const changed = key === 'gps' ? item.gps !== undefined : Object.hasOwn(item.edits, key);
    field.classList.toggle('is-changed', changed && !item.strip);
  });
  box.querySelector('.md-cover')?.classList.toggle('is-changed', item.cover !== undefined && !item.strip);

  const help = box.querySelector('[data-gps-help]');
  if (help) {
    const map = box.querySelector('[data-map]');
    const gps = item.gps || (item.gps === undefined ? m.gps : null);
    map.hidden = !gps || item.gpsBad;
    if (gps) map.href = mapUrl(gps);
    help.classList.toggle('md-bad-text', item.gpsBad);
    help.textContent = item.gpsBad ? t('metadatos.gps.bad') : item.gps === null ? t('metadatos.gps.removed') : item.gps ? t('metadatos.gps.new') : t('metadatos.gps.help');
  }

  const changed = hasChanges(item);
  const button = box.querySelector('[data-act="download"]');
  button.disabled = !changed || item.saving || item.gpsBad;
  button.querySelector('[data-label]').textContent = t(item.saving ? 'metadatos.preparing' : changed ? 'metadatos.downloadChanged' : 'metadatos.download');
  box.querySelector('[data-act="reset"]').disabled = !changed;
  const status = box.querySelector('.md-status');
  status.classList.toggle('md-bad-text', Boolean(item.error));
  status.textContent = item.error || (changed ? '' : t('metadatos.noChanges'));
}

// ---------------------------------------------------------------------------
// Eventos
// ---------------------------------------------------------------------------
const itemOf = (el) => items.find((i) => i.id === Number(el.closest('[data-id]')?.dataset.id));

$('list').addEventListener('click', (e) => {
  const act = e.target.closest('[data-act]')?.dataset.act;
  const item = itemOf(e.target);
  if (!item) return;
  if (act === 'remove') removeItem(item);
  else if (act === 'select' && item !== selected) {
    selected = item;
    renderList();
    renderEditor();
    $('editor').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
});

const editor = $('editor');
editor.addEventListener('input', (e) => {
  const item = selected;
  if (!item || item.status !== 'ready') return;
  const field = e.target.dataset.field;
  if (field) {
    const original = item.meta.fields[field] || '';
    if (e.target.value.trim() === original.trim()) delete item.edits[field];
    else item.edits[field] = e.target.value;
  } else if (e.target.matches('[data-gps]')) onGpsInput(item, e.target.value);
  else return;
  updateEditor(item);
  renderList();
  renderTotal();
});

editor.addEventListener('click', (e) => {
  const button = e.target.closest('[data-act]');
  const item = selected;
  if (!button || !item || item.status !== 'ready') return;
  const act = button.dataset.act;
  if (act === 'download') download(item);
  else if (act === 'strip') {
    item.strip = !item.strip;
    renderAll();
    editor.querySelector('[data-act="strip"]')?.focus();
  } else if (act === 'reset') {
    resetItem(item);
    renderAll();
    editor.querySelector('[data-act="download"]')?.focus();
  } else if (act === 'gps-remove') {
    item.gps = null;
    item.gpsText = '';
    item.gpsBad = false;
    renderAll();
    editor.querySelector('#md-gps')?.focus();
  } else if (act === 'cover-pick') {
    $('cover-input').click();
  } else if (act === 'cover-remove') {
    if (item.cover?.url) URL.revokeObjectURL(item.cover.url);
    item.cover = item.meta.cover ? null : undefined;
    renderAll();
  } else if (act === 'entry') {
    const id = button.dataset.id;
    if (item.remove.has(id)) item.remove.delete(id);
    else item.remove.add(id);
    const entry = item.meta.entries.find((x) => x.id === id);
    const row = button.closest('tr');
    row.classList.toggle('is-removed', item.remove.has(id));
    row.querySelector('.md-row-act').innerHTML = entryButton(item, entry);
    row.querySelector('.md-x').focus();
    updateEditor(item);
    renderList();
    renderTotal();
  }
});

editor.addEventListener('toggle', (e) => {
  if (e.target.matches('.md-all') && selected) selected.allOpen = e.target.open;
}, true);

// Carátula nueva (JPG o PNG, mirando sus bytes).
$('cover-input').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  const item = selected;
  if (!file || !item || item.status !== 'ready') return;
  const data = new Uint8Array(await file.arrayBuffer());
  const mime = data[0] === 0xff && data[1] === 0xd8 ? 'image/jpeg' : data[0] === 0x89 && data[1] === 0x50 ? 'image/png' : '';
  if (!mime) {
    const error = editor.querySelector('[data-cover-error]');
    if (error) error.hidden = false;
    return;
  }
  if (item.cover?.url) URL.revokeObjectURL(item.cover.url);
  item.cover = { data, mime, url: URL.createObjectURL(new Blob([data], { type: mime })) };
  renderAll();
});

// Si el navegador no puede enseñar la foto, se queda el icono.
editor.addEventListener('error', (e) => {
  if (e.target.matches('.md-preview img')) e.target.replaceWith(Object.assign(document.createElement('span'), { className: 'md-preview-icon', innerHTML: icon('image') }));
}, true);

$('strip-all').addEventListener('click', () => {
  const list = ready();
  const all = list.every((i) => i.strip);
  list.forEach((i) => {
    i.strip = !all;
  });
  renderAll();
});
$('download-all').addEventListener('click', downloadAll);
$('clear').addEventListener('click', () => {
  items.forEach((item) => {
    item.gone = true;
    revoke(item);
  });
  items.length = 0;
  selected = null;
  renderAll();
});

bindDrop({ dropzone: $('dropzone'), input: $('file-input'), pick: $('pick'), onFiles: addFiles });

onLanguage(() => {
  renderAll();
  fillIcons();
});
startShell({ root: '../../', current: 'metadatos', meta: { title: 'metadatos.meta', description: 'metadatos.metaDesc' } });

// Solo para pruebas automáticas: leer y escribir sin pasar por la página.
if (import.meta.env.DEV) {
  window.__metadatos = {
    readFile,
    addFiles,
    items,
    async process(file, changes = {}) {
      const meta = await readFile(file);
      const blob = await meta.write({ fields: {}, gps: undefined, cover: undefined, strip: false, ...changes, remove: new Set(changes.remove || []) });
      return { meta, blob };
    },
  };
}
