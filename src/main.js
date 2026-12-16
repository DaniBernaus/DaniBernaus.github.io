// Punto de entrada: fuentes, estilos, idioma, secciones, efectos y escena 3D.

import '@fontsource-variable/space-grotesk';
import '@fontsource-variable/inter';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/pixelify-sans/700.css';
import './style.css';

import { initialLanguage, setLanguage, getLanguage, t } from './i18n.js';
import { renderAll, sphereWords } from './render.js';
import { fillIcons } from './icons.js';
import {
  observeReveals, bindTilt, startScrollEffects, trackActiveSection, bindMenu,
  splitName, createSphere, bindGalleries, bindLightbox, bindContact, reducedMotion,
} from './effects.js';

const sphere = createSphere(document.getElementById('sphere'));
let refreshScroll = () => {};

function applyLanguage(lang) {
  setLanguage(lang);
  renderAll(getLanguage(), t);
  sphere.setWords(sphereWords(getLanguage()));
  fillIcons();
  observeReveals();
  bindTilt();
  bindGalleries();
  refreshScroll();
}

document.getElementById('year').textContent = String(new Date().getFullYear());
splitName();
fillIcons();
applyLanguage(initialLanguage());
bindMenu();
bindLightbox();
bindContact();
trackActiveSection();
refreshScroll = startScrollEffects();

document.querySelectorAll('[data-lang]').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (btn.dataset.lang !== getLanguage()) applyLanguage(btn.dataset.lang);
  });
});

// La portada entra con su animación en cuanto todo está listo.
requestAnimationFrame(() => {
  document.body.classList.add('is-ready');
  setTimeout(() => document.body.classList.add('is-settled'), 1600);
});

// La escena 3D se carga aparte para que el texto salga antes.
const canvas = document.getElementById('scene');
const anchor = document.getElementById('chip-anchor');
document.fonts.ready.then(async () => {
  try {
    const { startScene } = await import('./scene.js');
    const scene = startScene(canvas, anchor);
    if (scene) {
      document.documentElement.classList.add('has-3d');
      if (reducedMotion()) scene.render();
    } else {
      document.documentElement.classList.add('no-3d');
    }
  } catch (err) {
    document.documentElement.classList.add('no-3d');
    console.warn('Sin escena 3D:', err);
  }
});
