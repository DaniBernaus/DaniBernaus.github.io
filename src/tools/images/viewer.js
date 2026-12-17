// Visor de /tools/comprimir/ y /tools/convertir/: el original a la izquierda de
// la línea y el resultado a la derecha, con zoom (botones, Ctrl + rueda, pellizcar, doble
// clic) y arrastrar para moverse. Las dos imágenes se ven del mismo tamaño
// (el del resultado), así se pueden comparar píxel a píxel.

import { icon } from '../../icons.js';

const MAX_SCALE = 8;
const NEAR_LINE = 24; // px alrededor de la línea que sirven para arrastrarla

export function createViewer(root, { texts, formatPercent }) {
  root.innerHTML = `
    <div class="viewer-stage" tabindex="0">
      <div class="viewer-layer viewer-after"><img alt="" draggable="false" /></div>
      <div class="viewer-layer viewer-before"><img alt="" draggable="false" /></div>
      <div class="viewer-line" aria-hidden="true"><span class="compare-knob">${icon('chevronLeft')}${icon('chevronRight')}</span></div>
      <span class="viewer-tag viewer-tag--before"></span>
      <span class="viewer-tag viewer-tag--after"></span>
      <p class="viewer-note"></p>
      <div class="viewer-busy" aria-hidden="true"><span class="spinner"></span></div>
    </div>
    <div class="viewer-bar">
      <input class="viewer-range sr-only" type="range" min="0" max="100" value="50" />
      <div class="viewer-zoom">
        <button class="viewer-btn" type="button" data-zoom="out"><span class="icon">${icon('zoomOut')}</span></button>
        <span class="viewer-scale mono"></span>
        <button class="viewer-btn" type="button" data-zoom="in"><span class="icon">${icon('zoomIn')}</span></button>
        <button class="viewer-btn viewer-btn--text" type="button" data-zoom="fit"><span class="icon">${icon('expand')}</span><span data-text="fit"></span></button>
        <button class="viewer-btn viewer-btn--text" type="button" data-zoom="one">1:1</button>
      </div>
      <p class="viewer-hint"></p>
    </div>`;

  const stage = root.querySelector('.viewer-stage');
  const afterImg = root.querySelector('.viewer-after img');
  const beforeImg = root.querySelector('.viewer-before img');
  const range = root.querySelector('.viewer-range');
  const scaleLabel = root.querySelector('.viewer-scale');

  const view = { key: null, w: 0, h: 0, s: 1, tx: 0, ty: 0, pos: 50, fitted: true };
  let shown = null; // lo que se está enseñando: { key, before, after, w, h, ... }

  // ---------------------------------------------------------------------
  // Posición y zoom
  // ---------------------------------------------------------------------
  const size = () => ({ cw: stage.clientWidth, ch: stage.clientHeight });

  function fitScale() {
    const { cw, ch } = size();
    if (!view.w || !view.h || !cw || !ch) return 1;
    return Math.min(cw / view.w, ch / view.h, 1);
  }

  function clamp() {
    const { cw, ch } = size();
    const sw = view.w * view.s;
    const sh = view.h * view.s;
    view.tx = sw <= cw ? (cw - sw) / 2 : Math.min(0, Math.max(cw - sw, view.tx));
    view.ty = sh <= ch ? (ch - sh) / 2 : Math.min(0, Math.max(ch - sh, view.ty));
  }

  const canPan = () => {
    const { cw, ch } = size();
    return view.w * view.s > cw + 0.5 || view.h * view.s > ch + 0.5;
  };

  function apply() {
    clamp();
    const w = `${view.w * view.s}px`;
    const h = `${view.h * view.s}px`;
    const move = `translate(${view.tx}px, ${view.ty}px)`;
    for (const img of [afterImg, beforeImg]) {
      img.style.width = w;
      img.style.height = h;
      img.style.transform = move;
    }
    stage.classList.toggle('is-pixelated', view.s >= 2);
    stage.classList.toggle('can-pan', canPan());
    stage.style.touchAction = canPan() ? 'none' : 'pan-y';
    stage.style.setProperty('--pos', `${view.pos}%`);
    if (Number(range.value) !== Math.round(view.pos)) range.value = String(Math.round(view.pos));
    scaleLabel.textContent = view.w ? formatPercent(view.s * 100) : '';
    root.querySelector('[data-zoom="out"]').disabled = !view.w || view.s <= fitScale() + 1e-6;
    root.querySelector('[data-zoom="in"]').disabled = !view.w || view.s >= MAX_SCALE - 1e-6;
  }

  function fit() {
    view.s = fitScale();
    view.fitted = true;
    apply();
  }

  // Zoom manteniendo quieto el punto (x, y) de la pantalla.
  function zoomTo(scale, x, y) {
    if (!view.w) return;
    const { cw, ch } = size();
    if (x == null) { x = cw / 2; y = ch / 2; }
    const next = Math.min(MAX_SCALE, Math.max(fitScale(), scale));
    view.tx = x - ((x - view.tx) * next) / view.s;
    view.ty = y - ((y - view.ty) * next) / view.s;
    view.s = next;
    view.fitted = next <= fitScale() + 1e-6;
    apply();
  }

  function setPos(pos) {
    view.pos = Math.min(100, Math.max(0, pos));
    apply();
  }

  new ResizeObserver(() => (view.fitted ? fit() : apply())).observe(stage);

  // ---------------------------------------------------------------------
  // Ratón, dedos y teclado
  // ---------------------------------------------------------------------
  const pointers = new Map();
  let mode = null;
  let last = null;
  let pinch = null;

  const local = (e) => {
    const rect = stage.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };
  const nearLine = (x) => Math.abs(x - (view.pos / 100) * size().cw) <= NEAR_LINE;

  stage.addEventListener('pointerdown', (e) => {
    if (!shown || (e.pointerType === 'mouse' && e.button !== 0)) return;
    stage.setPointerCapture(e.pointerId);
    const p = local(e);
    pointers.set(e.pointerId, p);
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = { dist: Math.hypot(a.x - b.x, a.y - b.y), s: view.s };
      mode = 'pinch';
      return;
    }
    mode = nearLine(p.x) || !canPan() ? 'line' : 'pan';
    if (mode === 'line') setPos((p.x / size().cw) * 100);
    last = p;
    stage.classList.toggle('is-panning', mode === 'pan');
  });

  stage.addEventListener('pointermove', (e) => {
    const p = local(e);
    if (!pointers.has(e.pointerId)) {
      stage.classList.toggle('near-line', !!shown && (nearLine(p.x) || !canPan()));
      return;
    }
    pointers.set(e.pointerId, p);
    if (mode === 'pinch' && pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      zoomTo((pinch.s * dist) / Math.max(1, pinch.dist), (a.x + b.x) / 2, (a.y + b.y) / 2);
    } else if (mode === 'line') {
      setPos((p.x / size().cw) * 100);
    } else if (mode === 'pan') {
      view.tx += p.x - last.x;
      view.ty += p.y - last.y;
      apply();
    }
    last = p;
  });

  const release = (e) => {
    pointers.delete(e.pointerId);
    if (pointers.size === 1 && mode === 'pinch') {
      mode = canPan() ? 'pan' : null;
      last = [...pointers.values()][0];
    } else if (!pointers.size) {
      mode = null;
      stage.classList.remove('is-panning');
    }
  };
  stage.addEventListener('pointerup', release);
  stage.addEventListener('pointercancel', release);

  stage.addEventListener('dblclick', (e) => {
    if (!shown) return;
    const p = local(e);
    if (view.s > fitScale() + 1e-6) fit();
    else zoomTo(Math.max(1, fitScale() * 2.5), p.x, p.y);
  });

  // Ctrl + rueda (y pellizcar en el panel táctil del portátil): zoom. La rueda sola mueve la página.
  stage.addEventListener('wheel', (e) => {
    if (!shown || !(e.ctrlKey || e.metaKey)) return;
    e.preventDefault();
    const p = local(e);
    zoomTo(view.s * Math.exp(-e.deltaY * 0.0025), p.x, p.y);
  }, { passive: false });

  stage.addEventListener('keydown', (e) => {
    if (!shown) return;
    const step = 60;
    const keys = {
      '+': () => zoomTo(view.s * 1.5),
      '=': () => zoomTo(view.s * 1.5),
      '-': () => zoomTo(view.s / 1.5),
      0: () => fit(),
      1: () => zoomTo(1),
      ArrowLeft: () => (canPan() ? ((view.tx += step), apply()) : setPos(view.pos - 5)),
      ArrowRight: () => (canPan() ? ((view.tx -= step), apply()) : setPos(view.pos + 5)),
      ArrowUp: () => canPan() && ((view.ty += step), apply()),
      ArrowDown: () => canPan() && ((view.ty -= step), apply()),
    };
    const action = keys[e.key];
    if (!action) return;
    e.preventDefault();
    action();
  });

  range.addEventListener('input', () => setPos(Number(range.value)));
  root.querySelectorAll('[data-zoom]').forEach((button) => {
    button.addEventListener('click', () => {
      const kind = button.dataset.zoom;
      if (kind === 'fit') fit();
      else if (kind === 'one') zoomTo(1);
      else zoomTo(view.s * (kind === 'in' ? 1.5 : 1 / 1.5));
    });
  });

  // Si aún no se sabe el tamaño de la comprimida, se usa el del original.
  beforeImg.addEventListener('load', () => {
    if (shown && !shown.w && beforeImg.naturalWidth) {
      view.w = beforeImg.naturalWidth;
      view.h = beforeImg.naturalHeight;
      fit();
    }
  });
  afterImg.addEventListener('error', () => {
    if (shown?.after && afterImg.getAttribute('src') === shown.after) {
      shown.cannotShow = true;
      relabel();
    }
  });

  // ---------------------------------------------------------------------
  // Qué se enseña
  // ---------------------------------------------------------------------
  // data: { key, before (url), after (url o null), w, h, beforeTag, afterTag, busy, note }
  function show(data) {
    const changed = !shown || shown.key !== data.key;
    const sameAfter = shown && shown.after === data.after && !changed;
    shown = { ...data, cannotShow: sameAfter ? shown.cannotShow : false };
    root.classList.remove('is-empty');
    if (beforeImg.getAttribute('src') !== data.before) beforeImg.src = data.before;
    if (data.after) {
      if (afterImg.getAttribute('src') !== data.after) afterImg.src = data.after;
    } else {
      afterImg.removeAttribute('src');
    }
    stage.classList.toggle('has-after', !!data.after);
    stage.classList.toggle('is-busy', !!data.busy);

    if (changed) {
      view.pos = 50;
      view.w = data.w || 0;
      view.h = data.h || 0;
      fit();
    } else if (data.w && (data.w !== view.w || data.h !== view.h)) {
      // Otro tamaño (se ha cambiado "Tamaño máximo"): se mantiene el zoom relativo.
      const k = view.w ? data.w / view.w : 1;
      view.w = data.w;
      view.h = data.h;
      if (view.fitted) fit();
      else zoomTo(view.s / k);
    }
    relabel();
  }

  function clear() {
    shown = null;
    root.classList.add('is-empty');
    beforeImg.removeAttribute('src');
    afterImg.removeAttribute('src');
    view.w = view.h = 0;
    apply();
  }

  function relabel() {
    root.querySelector('[data-text="fit"]').textContent = texts.fit();
    root.querySelector('[data-zoom="out"]').title = texts.zoomOut();
    root.querySelector('[data-zoom="out"]').setAttribute('aria-label', texts.zoomOut());
    root.querySelector('[data-zoom="in"]').title = texts.zoomIn();
    root.querySelector('[data-zoom="in"]').setAttribute('aria-label', texts.zoomIn());
    root.querySelector('[data-zoom="one"]').title = texts.actual();
    root.querySelector('[data-zoom="one"]').setAttribute('aria-label', texts.actual());
    root.querySelector('.viewer-hint').textContent = texts.hint();
    range.setAttribute('aria-label', texts.compare());
    stage.setAttribute('aria-label', texts.stage());
    root.querySelector('.viewer-tag--before').textContent = shown?.beforeTag || '';
    root.querySelector('.viewer-tag--after').textContent = shown?.after ? shown.afterTag || '' : '';
    const note = shown?.cannotShow ? texts.cannotShow() : shown?.note || '';
    root.querySelector('.viewer-note').textContent = note;
    root.querySelector('.viewer-note').hidden = !note;
    apply();
  }

  clear();
  relabel();
  return { show, clear, relabel, get key() { return shown?.key ?? null; } };
}
