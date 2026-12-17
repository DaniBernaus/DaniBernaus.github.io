// Iconos SVG (trazo de 24×24 salvo los de marca). Se ponen en cualquier
// elemento con data-icon="nombre" o se piden con icon('nombre').

const stroke = (d) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

const ICONS = {
  github:
    '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/></svg>',
  linkedin:
    '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="2.5" y="9" width="4" height="12.5" rx="0.6"/><circle cx="4.5" cy="4.8" r="2.3"/><path d="M9.3 9h3.8v1.8c.6-1.1 2-2.1 4.1-2.1 3.6 0 4.3 2.3 4.3 5.4v7.4h-4v-6.5c0-1.6-.1-3.4-2.1-3.4-2.1 0-2.4 1.6-2.4 3.3v6.6h-4z"/></svg>',
  instagram: stroke('<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.4" cy="6.6" r="0.9" fill="currentColor" stroke="none"/>'),
  x: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3.2 3h5.1l4.3 6 5.2-6h2.4l-6.5 7.5L21 21h-5.1l-4.6-6.4L5.7 21H3.3l6.9-7.9zm3 1.6 10.6 14.8h1.7L7.9 4.6z"/></svg>',
  mail: stroke('<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m4 7 8 6 8-6"/>'),
  copy: stroke('<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>'),
  check: stroke('<path d="m5 12.5 4.5 4.5L19 7.5"/>'),
  pin: stroke('<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/>'),
  arrowDown: stroke('<path d="M12 5v14M6 13l6 6 6-6"/>'),
  arrowUp: stroke('<path d="M12 19V5M6 11l6-6 6 6"/>'),
  external: stroke('<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"/>'),
  play: stroke('<path d="M7 4.5v15l12-7.5z"/>'),
  download: stroke('<path d="M12 4v11M7 10.5l5 5 5-5M5 19.5h14"/>'),
  send: stroke('<path d="M21 3 10 14M21 3l-7 18-4-7-7-4z"/>'),
  close: stroke('<path d="M6 6l12 12M18 6 6 18"/>'),
  chevronLeft: stroke('<path d="m15 5-7 7 7 7"/>'),
  chevronRight: stroke('<path d="m9 5 7 7-7 7"/>'),
  expand: stroke('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
  drag: stroke('<path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/>'),
  briefcase: stroke('<rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M8 7V5.5A1.5 1.5 0 0 1 9.5 4h5A1.5 1.5 0 0 1 16 5.5V7M3 12.5h18"/>'),
  cap: stroke('<path d="m2 9 10-5 10 5-10 5z"/><path d="M6 11v5c0 1.5 2.7 3 6 3s6-1.5 6-3v-5M22 9v6"/>'),
  globe: stroke('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/>'),
  tools: stroke('<rect x="3.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.8"/><path d="M17 13.5v7M13.5 17h7"/>'),
  eraser: stroke('<path d="m7.5 20-4-4a2 2 0 0 1 0-2.8l9.7-9.7a2 2 0 0 1 2.8 0l4.5 4.5a2 2 0 0 1 0 2.8L12 19.3a2 2 0 0 1-1.4.7z"/><path d="m9 10.5 6.5 6.5M7.5 20H20"/>'),
  upload: stroke('<path d="M12 16V4M7 8.5l5-5 5 5M5 19.5h14"/>'),
  image: stroke('<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="9.5" r="1.8"/><path d="m21 15.5-5-5L5 20"/>'),
  shield: stroke('<path d="M12 3 4.5 6v5.5c0 4.6 3.1 8.2 7.5 9.5 4.4-1.3 7.5-4.9 7.5-9.5V6z"/><path d="m8.8 12 2.3 2.3 4.2-4.6"/>'),
  convert: stroke('<path d="M4 8h15M15.5 4.5 19 8l-3.5 3.5M20 16H5M8.5 12.5 5 16l3.5 3.5"/>'),
  transcribe: stroke('<path d="M3 10v4M6.5 7v10M10 9.5v5M14 6h7M14 10.5h7M14 15h5M14 19.5h7"/>'),
  mic: stroke('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/>'),
  stop: stroke('<rect x="6" y="6" width="12" height="12" rx="2.5"/>'),
  repeat: stroke('<path d="M20 11a8 8 0 0 0-14.6-4.5M4.5 3v4h4M4 13a8 8 0 0 0 14.6 4.5M19.5 21v-4h-4"/>'),
  trash: stroke('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'),
  compress: stroke('<path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7"/>'),
  zoomIn: stroke('<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4M11 8v6M8 11h6"/>'),
  zoomOut: stroke('<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4M8 11h6"/>'),
  archive: stroke('<rect x="3" y="4" width="18" height="5" rx="1.5"/><path d="M5 9v9.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V9M10 13h4"/>'),
  tag: stroke('<path d="M3.5 12.2V4.8a1.3 1.3 0 0 1 1.3-1.3h7.4l8.3 8.3a1.8 1.8 0 0 1 0 2.6l-6.2 6.2a1.8 1.8 0 0 1-2.6 0z"/><circle cx="8.3" cy="8.3" r="1.6"/>'),
  music: stroke('<path d="M9 18V5.5l11-2v12.5"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>'),
  file: stroke('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>'),
  arrowLeft: stroke('<path d="M19 12H5M11 6l-6 6 6 6"/>'),
  arrowRight: stroke('<path d="M5 12h14M13 6l6 6-6 6"/>'),
  windows: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 5.3 10.4 4.3v7.1H3zM11.4 4.1 21 2.8v8.6h-9.6zM3 12.5h7.4v7.2L3 18.7zM11.4 12.5H21v8.7l-9.6-1.3z"/></svg>',
};

export function icon(name) {
  return ICONS[name] || '';
}

// Rellena los elementos con data-icon dentro de `root`.
export function fillIcons(root = document) {
  root.querySelectorAll('[data-icon]').forEach((el) => {
    if (!el.firstElementChild) el.innerHTML = icon(el.dataset.icon);
  });
}
