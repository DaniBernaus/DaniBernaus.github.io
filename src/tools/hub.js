// /tools/: el menú con todas las herramientas.

import './fonts.js';
import { TOOLS } from './list.js';
import { startShell, toolCard } from './shell.js';
import { onLanguage, t } from './i18n.js';

onLanguage((lang) => {
  document.getElementById('tool-cards').innerHTML = TOOLS
    .map((tool) => toolCard(tool, lang, tool.path.replace(/^tools\//, ''), t('hub.open')))
    .join('');
});

startShell({ root: '../', current: 'hub', meta: { title: 'hub.meta', description: 'hub.metaDesc' } });
