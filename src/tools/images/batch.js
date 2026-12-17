// Cola de imágenes de /tools/comprimir/ y /tools/convertir/: la lista con
// miniaturas, los trabajadores (varios a la vez), el visor, las descargas (una
// o todas en .zip) y la entrada de archivos (elegir, arrastrar y pegar).
// Lo que cambia de una herramienta a otra lo pone ella con "tool":
//
//   prefix          claves de texto: `${prefix}.queued`, `${prefix}.download`...
//   createWorker()  new Worker(new URL('./worker.js', import.meta.url), { type: 'module' })
//   accepts(file)   si el archivo vale
//   item(file)      campos propios de cada imagen (p. ej. { source: 'jpeg' })
//   request(item)   { data, transfer } (o una promesa): lo que se manda al
//                   trabajador. Si falla, la imagen no se puede abrir.
//   result(item, data)  con la respuesta del trabajador: { blob, name, format,
//                   width, height, preview? (Blob para el visor si el
//                   navegador no sabe enseñar blob), ...lo que quiera }
//   describe(item)  { meta: [textos], badge, tone } de una imagen ya hecha
//   badText(item)   (opcional) por qué no se puede abrir
//   summary(ready)  texto del total (ready: las que están hechas)
//   beforeTag(item) etiqueta del original en el visor
//   view(item)      { afterTag, note } del resultado en el visor
//
// El trabajador recibe { type: 'encode', job, ...data } y responde
// { type: 'done', job, ... } o { type: 'failed', job, reason: 'decode' | 'encode' }.
// Con sourcePreview (Blob) da una vista del original que el navegador sí sabe
// enseñar (TIFF).
// Si cambian los ajustes, restart() para a los trabajadores que estaban con los
// de antes y vuelve a empezar.

import { t, formatBytes, formatNumber } from '../i18n.js';
import { icon } from '../../icons.js';
import { createViewer } from './viewer.js';
import { makeZip, uniqueNames } from './zip.js';
import { save, bindDrop } from '../files.js';

const POOL = Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 2) - 1));
const THUMB = 96;
const $ = (id) => document.getElementById(id);

export function createBatch(tool) {
  const p = tool.prefix;
  let version = 1; // sube cada vez que cambian los ajustes
  const items = [];
  let nextId = 1;
  let selected = null;
  const pool = []; // { worker, job }
  let nextJob = 1;

  const fresh = (item) => item.status === 'done' && item.resultVersion === version;

  // -------------------------------------------------------------------------
  // Trabajadores
  // -------------------------------------------------------------------------
  function spawn() {
    const slot = { worker: tool.createWorker(), job: null };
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
      start(slot, item);
    }
    renderSummary();
    refreshViewer();
  }

  function start(slot, item) {
    const job = { id: nextJob++, item, version };
    slot.job = job;
    item.job = job;
    item.status = 'working';
    renderItem(item);
    Promise.resolve()
      .then(() => tool.request(item))
      .then(
        ({ data, transfer = [] }) => {
          if (slot.job === job) slot.worker.postMessage({ ...data, type: 'encode', job: job.id }, transfer);
        },
        (err) => {
          if (slot.job !== job) return;
          console.warn('No se puede preparar la imagen:', err);
          onResult(slot, { type: 'failed', job: job.id, reason: 'decode' });
        },
      );
  }

  function onResult(slot, data) {
    const job = slot.job;
    if (!job || job.id !== data.job) return;
    slot.job = null;
    job.item.job = null;
    const item = job.item;
    if (!item.removed && data.sourcePreview && !item.previewUrl) {
      item.previewUrl = URL.createObjectURL(data.sourcePreview);
      if (!item.thumbReady) makeThumb(item);
    }
    if (!item.removed && job.version === version) {
      if (data.type === 'done') {
        setResult(item, data);
      } else if (data.reason === 'decode') {
        item.status = 'bad';
      } else {
        console.error(`${p}:`, data.message);
        item.status = 'failed';
        item.failedVersion = version;
      }
      renderItem(item);
    }
    pump();
  }

  function setResult(item, data) {
    const old = item.result;
    const r = tool.result(item, data);
    r.size = r.blob.size;
    r.url = r.blob === item.file ? originalUrl(item) : URL.createObjectURL(r.blob);
    r.viewUrl = r.preview ? URL.createObjectURL(r.preview) : r.url;
    item.result = r;
    item.resultVersion = version;
    item.status = 'done';
    if (old) dropUrls(item, old);
  }

  function dropUrls(item, r) {
    setTimeout(() => {
      if (r.url !== item.originalUrl) URL.revokeObjectURL(r.url);
      if (r.viewUrl !== r.url) URL.revokeObjectURL(r.viewUrl);
    }, 1000);
  }

  function originalUrl(item) {
    if (!item.originalUrl) item.originalUrl = URL.createObjectURL(item.file);
    return item.originalUrl;
  }

  // -------------------------------------------------------------------------
  // Imágenes
  // -------------------------------------------------------------------------
  async function addFiles(files) {
    const images = [...files].filter(tool.accepts);
    if (!images.length) return;
    const added = images.map((file) => {
      const item = {
        id: nextId++,
        file,
        name: file.name || 'imagen',
        size: file.size,
        status: 'queued',
        result: null,
        resultVersion: 0,
        job: null,
        ...tool.item(file),
      };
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
    const image = await openThumb(item);
    if (!image) return;
    if (item.removed || item.thumbReady) return image.close?.();
    const w0 = image.naturalWidth || image.width;
    const h0 = image.naturalHeight || image.height;
    const canvas = item.el.querySelector('.cz-thumb');
    const ctx = canvas.getContext('2d');
    const k = w0 && h0 ? Math.max(THUMB / w0, THUMB / h0) : 0;
    const w = k ? w0 * k : THUMB;
    const h = k ? h0 * k : THUMB;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, (THUMB - w) / 2, (THUMB - h) / 2, w, h);
    image.close?.();
    item.thumbReady = true;
    canvas.classList.add('is-ready');
  }

  // Lo que el navegador sepa abrir: el archivo o, si no (SVG, TIFF), su vista.
  async function openThumb(item) {
    if (!item.previewUrl) {
      try {
        return await createImageBitmap(item.file, { resizeWidth: THUMB * 2, resizeQuality: 'medium' });
      } catch { /* sigue */ }
      try {
        return await createImageBitmap(item.file);
      } catch { /* sigue */ }
    }
    try {
      const img = new Image();
      img.src = item.previewUrl || originalUrl(item);
      await img.decode();
      return img;
    } catch {
      return null;
    }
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
      if (item.result) dropUrls(item, item.result);
      if (item.originalUrl) URL.revokeObjectURL(item.originalUrl);
      if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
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

  // Los ajustes han cambiado: todo se vuelve a hacer.
  function restart() {
    version++;
    for (const slot of [...pool]) if (slot.job && slot.job.version !== version) kill(slot);
    for (const item of items) if (item.status !== 'bad') item.status = 'queued';
    items.forEach(renderItem);
    pump();
  }

  // -------------------------------------------------------------------------
  // Lista, resumen y visor
  // -------------------------------------------------------------------------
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

  const badText = (item) => tool.badText?.(item) || t(`${p}.bad`);

  function renderItem(item) {
    const li = item.el;
    if (!li) return;
    li.dataset.status = item.status;
    li.classList.toggle('is-selected', selected === item);
    li.querySelector('.cz-row').setAttribute('aria-pressed', String(selected === item));
    li.querySelector('.cz-name').textContent = item.name;

    let meta;
    const badge = li.querySelector('.cz-saving');
    badge.className = 'cz-saving';
    badge.textContent = '';
    if (item.status === 'bad') {
      meta = [badText(item)];
    } else if (item.status === 'failed') {
      meta = [t(`${p}.failed`)];
    } else if (fresh(item)) {
      const d = tool.describe(item);
      meta = d.meta;
      badge.textContent = d.badge;
      if (d.tone) badge.classList.add(`is-${d.tone}`);
    } else {
      meta = [formatBytes(item.size), item.status === 'working' ? t(`${p}.working`) : t(`${p}.queued`)];
      if (item.status === 'working') badge.innerHTML = '<span class="spinner spinner--sm"></span>';
    }
    // Cada dato en un trozo que no se parte (para que «8 KB» no quede en dos líneas).
    const metaEl = li.querySelector('.cz-meta');
    metaEl.replaceChildren();
    meta.forEach((text, i) => {
      if (i) metaEl.append(' · ');
      const part = document.createElement('span');
      part.textContent = text;
      metaEl.append(part);
    });

    const download = li.querySelector('[data-act="download"]');
    download.disabled = !fresh(item);
    download.title = t(`${p}.download`);
    download.setAttribute('aria-label', t(`${p}.download`));
    const remove = li.querySelector('[data-act="remove"]');
    remove.title = t(`${p}.remove`);
    remove.setAttribute('aria-label', t(`${p}.remove`));

    if (selected === item) refreshViewer();
    renderSummary();
  }

  function renderSummary() {
    const total = items.filter((i) => i.status !== 'bad');
    const ready = total.filter(fresh);
    const busy = total.some((i) => !fresh(i) && i.status !== 'failed');
    let text = '';
    if (busy) text = t(`${p}.totalWorking`, { done: formatNumber(ready.length), total: formatNumber(total.length) });
    else if (ready.length) text = tool.summary(ready);
    $('total').textContent = text;
    const all = $('download-all');
    all.disabled = busy || !ready.length || all.dataset.busy === '1';
    if (all.dataset.busy !== '1') $('download-all-label').textContent = ready.length > 1 ? t(`${p}.downloadAll`) : t(`${p}.downloadOne`);
    all.querySelector('.icon').innerHTML = icon(ready.length > 1 ? 'archive' : 'download');
  }

  function refreshViewer() {
    const item = selected;
    if (!item) return viewer.clear();
    const r = item.result;
    const ok = fresh(item);
    const busy = !ok && item.status !== 'bad' && item.status !== 'failed';
    const view = r ? tool.view(item) : null;
    let note = '';
    if (item.status === 'bad') note = badText(item);
    else if (item.status === 'failed') note = t(`${p}.failed`);
    else if (ok) note = view.note || '';
    viewer.show({
      key: item.id,
      before: item.previewUrl || originalUrl(item),
      after: r ? r.viewUrl : null,
      w: r ? r.width : 0,
      h: r ? r.height : 0,
      beforeTag: tool.beforeTag(item),
      afterTag: view?.afterTag || '',
      busy,
      note,
    });
  }

  const viewer = createViewer($('viewer'), {
    formatPercent: (value) => t(`${p}.percent`, { value: formatNumber(Math.round(value)) }),
    texts: Object.fromEntries(
      ['fit', 'zoomIn', 'zoomOut', 'actual', 'hint', 'compare', 'stage', 'cannotShow'].map((key) => [key, () => t(`${p}.viewer.${key}`)]),
    ),
  });

  // -------------------------------------------------------------------------
  // Descargas y entrada
  // -------------------------------------------------------------------------
  $('download-all').addEventListener('click', async () => {
    const ready = items.filter(fresh);
    if (!ready.length) return;
    if (ready.length === 1) return save(ready[0].result.blob, ready[0].result.name);
    const button = $('download-all');
    button.dataset.busy = '1';
    button.disabled = true;
    $('download-all-label').textContent = t(`${p}.preparing`);
    try {
      const names = uniqueNames(ready.map((i) => i.result.name));
      const zip = await makeZip(ready.map((i, n) => ({ name: names[n], blob: i.result.blob })));
      save(zip, `${t(`${p}.zipName`)}.zip`);
    } catch (err) {
      console.error(err);
    }
    delete button.dataset.busy;
    renderSummary();
  });
  $('clear').addEventListener('click', () => [...items].forEach(removeItem));

  bindDrop({ dropzone: $('dropzone'), input: $('file-input'), pick: $('pick'), onFiles: addFiles });

  // Al cambiar de idioma.
  function refresh() {
    items.forEach(renderItem);
    renderSummary();
    viewer.relabel();
    refreshViewer();
  }

  return {
    items,
    pool,
    addFiles,
    restart,
    refresh,
    fresh,
    get version() {
      return version;
    },
  };
}
