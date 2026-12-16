// /tools/descarga/: página de descarga de Bájalo ("Descargar videos.exe").
// bajalo.json (versión, tamaño y huella) lo escribe scripts/fetch-bajalo.js al publicar.

import './fonts.js';
import { startShell } from './shell.js';
import { onLanguage, t, formatBytes } from './i18n.js';

let info = null;

function showInfo() {
  const version = document.getElementById('get-version');
  if (!info) { version.textContent = ''; return; }
  version.textContent = ` · ${t('descarga.version', { version: info.version, size: formatBytes(info.size) })}`;
  const hash = document.getElementById('get-hash');
  hash.querySelector('code').textContent = info.sha256;
  hash.hidden = false;
}

onLanguage(showInfo);
startShell({ root: '../../', current: 'descarga', meta: { title: 'descarga.meta', description: 'descarga.metaDesc' } });

fetch('bajalo.json', { cache: 'no-cache' })
  .then((r) => (r.ok ? r.json() : null))
  .then((data) => {
    if (data?.version && data?.sha256) { info = data; showInfo(); }
  })
  .catch(() => { /* sin datos: se enseña sin versión */ });
