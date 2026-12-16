// Idioma de las páginas de /tools/. Comparte con el portafolio el idioma
// guardado (danibernaus.lang): si lo cambias en un sitio, sale igual en el otro.

import { TEXTS } from './texts.js';

export const LANGS = ['es', 'ca', 'en'];
const KEY = 'danibernaus.lang';
let current = 'es';
const listeners = new Set();

export function initialLanguage() {
  try {
    const saved = localStorage.getItem(KEY);
    if (LANGS.includes(saved)) return saved;
  } catch { /* sin localStorage */ }
  for (const l of navigator.languages || [navigator.language]) {
    const code = String(l).slice(0, 2).toLowerCase();
    if (LANGS.includes(code)) return code;
  }
  return 'en';
}

export function getLanguage() {
  return current;
}

export function t(key, vars = {}) {
  const text = TEXTS[current]?.[key] ?? TEXTS.es[key] ?? key;
  return text.replace(/\{(\w+)\}/g, (_, name) => vars[name] ?? '');
}

// Texto con sus traducciones dentro ({ es, ca, en }) o texto suelto.
export function pick(value) {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  return value[current] ?? value.es ?? '';
}

// Se llama cada vez que cambia el idioma (y una vez al empezar).
export function onLanguage(fn) {
  listeners.add(fn);
}

// Pone el idioma y traduce lo que lleva data-t (texto) o data-t-attr ("atributo:clave;...").
export function setLanguage(lang, { title, description } = {}) {
  current = LANGS.includes(lang) ? lang : 'es';
  try { localStorage.setItem(KEY, current); } catch { /* da igual */ }
  document.documentElement.lang = current;
  if (title) document.title = t(title);
  if (description) document.querySelector('meta[name="description"]')?.setAttribute('content', t(description));

  document.querySelectorAll('[data-t]').forEach((el) => {
    el.textContent = t(el.dataset.t);
  });
  document.querySelectorAll('[data-t-attr]').forEach((el) => {
    el.dataset.tAttr.split(';').forEach((pair) => {
      const [attr, key] = pair.split(':');
      el.setAttribute(attr, t(key));
    });
  });
  document.querySelectorAll('[data-lang]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.lang === current));
  });
  listeners.forEach((fn) => fn(current));
}

// Números con el formato del idioma (1,5 MB / 1.5 MB).
export function formatNumber(value, digits = 0) {
  const locale = { es: 'es-ES', ca: 'ca-ES', en: 'en-GB' }[current];
  return new Intl.NumberFormat(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value);
}

export function formatBytes(bytes) {
  if (bytes >= 1e9) return `${formatNumber(bytes / 1e9, 1)} GB`;
  if (bytes >= 1e6) return `${formatNumber(bytes / 1e6, bytes >= 1e8 ? 0 : 1)} MB`;
  return `${formatNumber(Math.max(1, Math.round(bytes / 1e3)))} KB`;
}
