// Efectos de la página: aparición al bajar, inclinación 3D, parallax,
// cinta, línea de la experiencia, contadores, esfera de habilidades,
// menú, visor de capturas y formulario.

import { PROJECTS, PROFILE, pick } from './content.js';
import { getLanguage, t } from './i18n.js';
import { icon } from './icons.js';

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches;

// ---------------------------------------------------------------------------
// Aparecer al entrar en pantalla
// ---------------------------------------------------------------------------
let revealObserver = null;
export function observeReveals(root = document) {
  const items = root.querySelectorAll('.reveal:not(.in)');
  if (reducedMotion() || !('IntersectionObserver' in window)) {
    items.forEach((el) => el.classList.add('in'));
    return;
  }
  if (!revealObserver) {
    revealObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('in');
        revealObserver.unobserve(entry.target);
        entry.target.querySelectorAll('[data-count]').forEach(countUp);
        if (entry.target.matches('[data-count]')) countUp(entry.target);
      });
    // Umbral 0: los elementos muy altos (tarjetas largas en el móvil) también
    // aparecen en cuanto su parte de arriba pasa del 90 % de la pantalla.
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0 });
  }
  items.forEach((el) => {
    // Lo que ya está por encima de la pantalla (al cambiar de idioma) se ve sin animar.
    if (el.getBoundingClientRect().top < window.innerHeight * 0.9) {
      el.classList.add('in');
      return;
    }
    revealObserver.observe(el);
  });
}

function countUp(el) {
  const target = Number(el.dataset.count);
  if (reducedMotion() || !target) return;
  const start = performance.now();
  const dur = 900;
  const step = (now) => {
    const p = Math.min(1, (now - start) / dur);
    el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
    if (p < 1) requestAnimationFrame(step);
  };
  el.textContent = '0';
  requestAnimationFrame(step);
}

// ---------------------------------------------------------------------------
// Inclinación 3D con el ratón (.tilt fuerte, .tilt-soft suave)
// ---------------------------------------------------------------------------
export function bindTilt(root = document) {
  if (!finePointer() || reducedMotion()) return;
  root.querySelectorAll('.tilt, .tilt-soft').forEach((el) => {
    if (el.dataset.tiltBound) return;
    el.dataset.tiltBound = '1';
    const strength = el.classList.contains('tilt-soft') ? 4 : 10;
    let frame = 0;
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        el.style.setProperty('--rx', `${(0.5 - py) * strength}deg`);
        el.style.setProperty('--ry', `${(px - 0.5) * strength * 1.2}deg`);
        el.style.setProperty('--gx', `${px * 100}%`);
        el.style.setProperty('--gy', `${py * 100}%`);
        el.classList.add('is-tilting');
      });
    });
    el.addEventListener('pointerleave', () => {
      cancelAnimationFrame(frame);
      el.classList.remove('is-tilting');
      el.style.setProperty('--rx', '0deg');
      el.style.setProperty('--ry', '0deg');
    });
  });
}

// ---------------------------------------------------------------------------
// Todo lo que depende del scroll, en un solo bucle.
// ---------------------------------------------------------------------------
export function startScrollEffects() {
  const header = document.querySelector('.site-header');
  const bar = document.querySelector('.progress span');
  const blobs = [...document.querySelectorAll('.blob')];
  const tags = [...document.querySelectorAll('.float-tag')];
  const pointer = { x: 0, y: 0 };
  let ticking = false;

  window.addEventListener('pointermove', (e) => {
    pointer.x = e.clientX / window.innerWidth - 0.5;
    pointer.y = e.clientY / window.innerHeight - 0.5;
    request();
  }, { passive: true });

  function update() {
    ticking = false;
    const y = window.scrollY;
    const vh = window.innerHeight;
    const max = document.documentElement.scrollHeight - vh;
    header.classList.toggle('is-scrolled', y > 24);
    bar.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
    if (reducedMotion()) return;

    blobs.forEach((b) => {
      const d = Number(b.dataset.depth);
      b.style.transform = `translate3d(${pointer.x * d * -260}px, ${-y * d}px, 0)`;
    });
    tags.forEach((tag) => {
      const m = Number(tag.dataset.mouse);
      tag.style.setProperty('--mx', `${pointer.x * m}px`);
      tag.style.setProperty('--my', `${pointer.y * m - y * 0.12}px`);
    });
    document.querySelectorAll('[data-parallax]').forEach((el) => {
      const r = el.parentElement.getBoundingClientRect();
      const offset = (r.top + r.height / 2 - vh / 2) * Number(el.dataset.parallax);
      el.style.transform = `translate3d(0, ${offset}px, 0)`;
    });
    document.querySelectorAll('[data-band]').forEach((row) => {
      const r = row.parentElement.getBoundingClientRect();
      const dirn = Number(row.dataset.band);
      const shift = (r.top - vh) * 0.35 * dirn;
      row.style.transform = `translate3d(${(dirn > 0 ? -600 : -1200) + shift}px, 0, 0)`;
    });
    const tl = document.getElementById('timeline');
    if (tl) {
      const r = tl.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (vh * 0.6 - r.top) / r.height));
      tl.style.setProperty('--p', p.toFixed(3));
    }
  }
  function request() {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(update);
    }
  }
  window.addEventListener('scroll', request, { passive: true });
  window.addEventListener('resize', request);
  update();
  return request;
}

// ---------------------------------------------------------------------------
// Sección activa en el menú
// ---------------------------------------------------------------------------
export function trackActiveSection() {
  const links = [...document.querySelectorAll('.nav a')];
  const sections = links.map((a) => document.querySelector(a.getAttribute('href'))).filter(Boolean);
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      links.forEach((a) => a.classList.toggle('is-active', a.getAttribute('href') === `#${entry.target.id}`));
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  sections.forEach((s) => io.observe(s));
}

// ---------------------------------------------------------------------------
// Menú del móvil
// ---------------------------------------------------------------------------
export function bindMenu() {
  const toggle = document.querySelector('.menu-toggle');
  const nav = document.getElementById('nav');
  const close = () => {
    document.body.classList.remove('menu-open');
    toggle.setAttribute('aria-expanded', 'false');
  };
  toggle.addEventListener('click', () => {
    const open = !document.body.classList.contains('menu-open');
    document.body.classList.toggle('menu-open', open);
    toggle.setAttribute('aria-expanded', String(open));
  });
  nav.addEventListener('click', (e) => { if (e.target.closest('a')) close(); });
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
}

// ---------------------------------------------------------------------------
// Nombre de la portada: cada letra entra girando en 3D.
// ---------------------------------------------------------------------------
export function splitName() {
  const h1 = document.querySelector('[data-split]');
  let i = 0;
  const wrap = (node) => {
    [...node.childNodes].forEach((child) => {
      if (child.nodeType === Node.TEXT_NODE) {
        const frag = document.createDocumentFragment();
        [...child.textContent].forEach((ch) => {
          if (ch === ' ') { frag.append(' '); return; }
          const s = document.createElement('span');
          s.className = 'char';
          s.style.setProperty('--i', i++);
          s.textContent = ch;
          frag.append(s);
        });
        child.replaceWith(frag);
      } else {
        wrap(child);
      }
    });
  };
  h1.setAttribute('aria-label', h1.textContent.replace(/\s+/g, ' ').trim());
  wrap(h1);
  [...h1.children].forEach((c) => c.setAttribute('aria-hidden', 'true'));
}

// ---------------------------------------------------------------------------
// Esfera 3D de habilidades (palabras en una esfera que gira; se puede arrastrar)
// ---------------------------------------------------------------------------
// Giro en reposo (por fotograma) y cuánto gira por cada píxel arrastrado.
const IDLE_X = 0.0016;
const IDLE_Y = 0.0042;
const DRAG_SPEED = 0.004;

export function createSphere(el) {
  let items = [];
  // Giro de cada fotograma: rotY > 0 lleva lo de delante a la derecha y rotX > 0, hacia abajo
  // (igual que el ratón). En reposo, hacia la izquierda y hacia arriba.
  let idleX = -IDLE_X;
  let idleY = -IDLE_Y;
  let rotX = idleX;
  let rotY = idleY;
  let drag = null;
  const moved = { x: 0, y: 0 }; // lo arrastrado desde el último fotograma
  const speed = { x: 0, y: 0 }; // velocidad del arrastre, para que siga girando al soltar
  let visible = false;
  let raf = 0;

  function setWords(words) {
    el.innerHTML = '';
    const n = words.length;
    items = words.map((w, i) => {
      const span = document.createElement('span');
      span.className = 'sphere-tag';
      span.textContent = w;
      el.append(span);
      const phi = Math.acos(1 - (2 * (i + 0.5)) / n);
      const theta = Math.PI * (1 + Math.sqrt(5)) * (i + 0.5);
      return { el: span, x: Math.cos(theta) * Math.sin(phi), y: Math.sin(theta) * Math.sin(phi), z: Math.cos(phi) };
    });
    place();
  }

  // En pantalla x va a la derecha, y hacia abajo y z hacia quien mira (z = 1 es lo de delante).
  function rotate(ax, ay) {
    const cx = Math.cos(ax), sx = Math.sin(ax), cy = Math.cos(ay), sy = Math.sin(ay);
    for (const p of items) {
      const x1 = p.x * cy + p.z * sy;
      const z1 = p.z * cy - p.x * sy;
      const y2 = p.y * cx + z1 * sx;
      const z2 = z1 * cx - p.y * sx;
      p.x = x1; p.y = y2; p.z = z2;
    }
  }

  function place() {
    const r = el.clientWidth * 0.4;
    for (const p of items) {
      const depth = (p.z + 1) / 2;
      p.el.style.transform = `translate(-50%, -50%) translate3d(${(p.x * r).toFixed(1)}px, ${(p.y * r).toFixed(1)}px, ${(p.z * r).toFixed(1)}px)`;
      p.el.style.opacity = (0.25 + depth * 0.75).toFixed(2);
      p.el.style.zIndex = String(Math.round(depth * 100));
      p.el.classList.toggle('is-front', p.z > 0.55);
    }
  }

  function frame() {
    raf = 0;
    if (!visible) return;
    if (drag) {
      // Gira justo lo arrastrado: con el ratón quieto, la esfera también se queda quieta.
      rotX = moved.y * DRAG_SPEED;
      rotY = moved.x * DRAG_SPEED;
      moved.x = moved.y = 0;
      speed.x = speed.x * 0.6 + rotY * 0.4;
      speed.y = speed.y * 0.6 + rotX * 0.4;
    } else {
      rotX += (idleX - rotX) * 0.02;
      rotY += (idleY - rotY) * 0.02;
    }
    rotate(rotX, rotY);
    place();
    raf = requestAnimationFrame(frame);
  }

  if (!reducedMotion()) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !raf) raf = requestAnimationFrame(frame);
    }).observe(el);

    el.addEventListener('pointerdown', (e) => {
      drag = { x: e.clientX, y: e.clientY };
      moved.x = moved.y = speed.x = speed.y = 0;
      el.setPointerCapture(e.pointerId);
      el.classList.add('is-dragging');
    });
    el.addEventListener('pointermove', (e) => {
      if (!drag) return;
      moved.x += e.clientX - drag.x;
      moved.y += e.clientY - drag.y;
      drag = { x: e.clientX, y: e.clientY };
    });
    const end = () => {
      if (!drag) return;
      drag = null;
      el.classList.remove('is-dragging');
      // Al soltar sigue con el impulso del arrastre y luego gira solo hacia ese mismo lado.
      rotY = speed.x;
      rotX = speed.y;
      if (Math.abs(speed.x) > 0.001) idleY = Math.sign(speed.x) * IDLE_Y;
      if (Math.abs(speed.y) > 0.001) idleX = Math.sign(speed.y) * IDLE_X;
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  }
  window.addEventListener('resize', place);

  return { setWords };
}

// ---------------------------------------------------------------------------
// Galería de capturas: miniaturas que cambian la imagen (con giro 3D) y visor.
// ---------------------------------------------------------------------------
export function bindGalleries() {
  document.querySelectorAll('.project-media').forEach((media) => {
    const shot = media.querySelector('.shot');
    if (!shot || media.dataset.bound) return;
    media.dataset.bound = '1';
    const project = PROJECTS.find((p) => p.id === shot.dataset.gallery);
    media.querySelectorAll('.thumb').forEach((thumb) => {
      thumb.addEventListener('click', () => showShot(media, project, Number(thumb.dataset.index)));
    });
    shot.addEventListener('click', () => openLightbox(project, Number(shot.dataset.index)));
  });
}

function showShot(media, project, index) {
  const shot = media.querySelector('.shot');
  const img = shot.querySelector('img');
  const lang = getLanguage();
  const data = project.images[index];
  shot.dataset.index = String(index);
  media.querySelectorAll('.thumb').forEach((b) => {
    const on = Number(b.dataset.index) === index;
    b.classList.toggle('is-active', on);
    b.setAttribute('aria-pressed', String(on));
  });
  const apply = () => {
    img.src = data.src;
    img.alt = pick(data.caption, lang);
    shot.querySelector('.shot-caption').textContent = pick(data.caption, lang);
    shot.setAttribute('aria-label', `${t('projects.open')}: ${pick(data.caption, lang)}`);
  };
  if (reducedMotion()) return apply();
  shot.classList.add('is-flipping');
  setTimeout(() => {
    apply();
    shot.classList.remove('is-flipping');
  }, 220);
}

let lightboxState = null;
function openLightbox(project, index) {
  const dialog = document.getElementById('lightbox');
  lightboxState = { project, index };
  updateLightbox();
  dialog.showModal();
}
function updateLightbox() {
  const dialog = document.getElementById('lightbox');
  const { project, index } = lightboxState;
  const data = project.images[index];
  const lang = getLanguage();
  dialog.querySelector('img').src = data.src;
  dialog.querySelector('img').alt = pick(data.caption, lang);
  dialog.querySelector('figcaption').textContent = `${pick(data.caption, lang)} · ${index + 1}/${project.images.length}`;
  const many = project.images.length > 1;
  dialog.querySelector('.lb-prev').hidden = !many;
  dialog.querySelector('.lb-next').hidden = !many;
}
export function bindLightbox() {
  const dialog = document.getElementById('lightbox');
  const move = (d) => {
    if (!lightboxState) return;
    const n = lightboxState.project.images.length;
    lightboxState.index = (lightboxState.index + d + n) % n;
    updateLightbox();
  };
  dialog.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-lb]');
    if (btn) {
      if (btn.dataset.lb === 'close') dialog.close();
      else move(btn.dataset.lb === 'next' ? 1 : -1);
    } else if (e.target === dialog) {
      dialog.close();
    }
  });
  dialog.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') move(1);
    if (e.key === 'ArrowLeft') move(-1);
  });
}

// ---------------------------------------------------------------------------
// Contacto: copiar el correo y formulario que abre la aplicación de correo.
// ---------------------------------------------------------------------------
export function bindContact() {
  const btn = document.getElementById('copy-email');
  btn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(PROFILE.email);
    } catch {
      const area = document.createElement('textarea');
      area.value = PROFILE.email;
      document.body.append(area);
      area.select();
      document.execCommand('copy');
      area.remove();
    }
    const label = btn.querySelector('[data-i18n]');
    const iconEl = btn.querySelector('.icon');
    label.textContent = t('contact.copied');
    iconEl.innerHTML = icon('check');
    btn.classList.add('is-done');
    setTimeout(() => {
      label.textContent = t('contact.copy');
      iconEl.innerHTML = icon('copy');
      btn.classList.remove('is-done');
    }, 1800);
  });

  const form = document.getElementById('contact-form');
  const error = document.getElementById('form-error');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = form.elements.name.value.trim();
    const message = form.elements.message.value.trim();
    if (!name || !message) {
      error.textContent = t('contact.error');
      error.hidden = false;
      (name ? form.elements.message : form.elements.name).focus();
      return;
    }
    error.hidden = true;
    const subject = t('contact.subject', { name });
    const body = `${message}\n\n${name}`;
    window.location.href = `mailto:${PROFILE.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  });
}
