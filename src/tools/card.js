// Tarjeta de una herramienta, para el menú de /tools/ y para la portada.
// Solo usa los iconos: la portada la puede importar sin cargar nada más de /tools/.

import { icon } from '../icons.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// href: el enlace ya hecho desde la página en la que sale.
export function toolCard(tool, lang, href, openLabel) {
  const text = (v) => esc(v?.[lang] ?? v?.es ?? v);
  return `
    <a class="tool-card" href="${esc(href)}">
      <span class="tool-card-icon">${icon(tool.icon)}</span>
      <span class="tool-card-body">
        <span class="tool-card-name">${text(tool.name)}</span>
        <span class="tool-card-tag mono">${text(tool.tag)}</span>
        <span class="tool-card-text">${text(tool.summary)}</span>
      </span>
      <span class="tool-card-go"><span>${esc(openLabel)}</span><span class="icon">${icon('arrowRight')}</span></span>
    </a>`;
}
