// Cabecera y pie de las páginas de /tools/: logo (vuelve al portafolio),
// el menú de herramientas y los botones de idioma.

import { TOOLS } from './list.js';
import { t, pick, setLanguage, getLanguage, initialLanguage, onLanguage } from './i18n.js';
import { icon, fillIcons } from '../icons.js';

export { toolCard } from './card.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// root: camino hasta la raíz de la web desde esta página ('../' en /tools/, '../../' en /tools/fondo/).
// current: id de la herramienta de esta página, o 'hub' en el menú.
// meta: claves del título y la descripción de la página.
export function startShell({ root, current, meta }) {
  const header = document.getElementById('tools-header');
  const footer = document.getElementById('tools-footer');

  const draw = () => {
    // Al redibujar la cabecera, el foco vuelve al mismo botón de idioma (si estaba en uno).
    const focusedLang = header.contains(document.activeElement) ? document.activeElement.dataset.lang : null;
    const links = [{ id: 'hub', href: `${root}tools/`, icon: 'tools', label: t('shell.tools') }]
      .concat(TOOLS.map((tool) => ({ id: tool.id, href: root + tool.path, icon: tool.icon, label: pick(tool.short), title: pick(tool.name) })));
    header.innerHTML = `
      <div class="container header-inner">
        <a class="logo" href="${root}" title="${esc(t('shell.home'))}" aria-label="${esc(t('shell.home'))}">
          <span class="logo-chip" aria-hidden="true">DB</span>
          <span class="logo-text">Daniel Bernaus</span>
        </a>
        <nav class="tools-nav" aria-label="${esc(t('shell.nav'))}">
          ${links.map((l) => `
            <a href="${esc(l.href)}"${l.id === current ? ' aria-current="page" class="is-active"' : ''}${l.title ? ` title="${esc(l.title)}"` : ''}>
              <span class="icon">${icon(l.icon)}</span><span>${esc(l.label)}</span>
            </a>`).join('')}
        </nav>
        <div class="lang" role="group" aria-label="${esc(t('shell.lang'))}">
          ${['es', 'ca', 'en'].map((l) => `<button type="button" data-lang="${l}" aria-pressed="${l === getLanguage()}">${l.toUpperCase()}</button>`).join('')}
        </div>
      </div>`;
    footer.innerHTML = `
      <div class="container footer-inner">
        <p><span>${esc(t('shell.made'))}</span> <span class="dim">${esc(t('shell.free'))}</span></p>
        <a class="to-top" href="${root}"><span class="icon">${icon('arrowLeft')}</span><span>${esc(t('shell.home'))}</span></a>
      </div>`;
    header.querySelectorAll('[data-lang]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.lang !== getLanguage()) setLanguage(btn.dataset.lang, meta);
      });
    });
    if (focusedLang) header.querySelector(`[data-lang="${focusedLang}"]`)?.focus();
  };

  onLanguage(() => {
    draw();
    fillIcons();
  });
  setLanguage(initialLanguage(), meta);
}
