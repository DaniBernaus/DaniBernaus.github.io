// Idiomas: elige el del navegador (o el guardado) y traduce los textos fijos.

import { LANGS, UI } from './content.js';

const KEY = 'danibernaus.lang';
let current = 'es';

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
  const text = UI[current]?.[key] ?? UI.es[key] ?? key;
  return text.replace(/\{(\w+)\}/g, (_, name) => vars[name] ?? '');
}

// Pone el idioma y traduce todo lo que lleva data-i18n / data-i18n-attr.
export function setLanguage(lang) {
  current = LANGS.includes(lang) ? lang : 'es';
  try { localStorage.setItem(KEY, current); } catch { /* da igual */ }
  document.documentElement.lang = current;
  document.title = t('meta.title');
  document.querySelector('meta[name="description"]')?.setAttribute('content', t('meta.description'));
  document.querySelector('meta[property="og:title"]')?.setAttribute('content', t('meta.title'));

  document.querySelectorAll('[data-i18n]').forEach((el) => {
    el.textContent = t(el.dataset.i18n);
  });
  document.querySelectorAll('[data-i18n-attr]').forEach((el) => {
    el.dataset.i18nAttr.split(';').forEach((pair) => {
      const [attr, key] = pair.split(':');
      el.setAttribute(attr, t(key));
    });
  });
  document.querySelectorAll('[data-lang]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.lang === current));
  });
}
