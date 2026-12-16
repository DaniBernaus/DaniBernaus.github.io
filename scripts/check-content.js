// Revisa en Node que el contenido está completo en los tres idiomas
// y que existen las imágenes. Uso: npm run check

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LANGS, UI, EXPERIENCE, EDUCATION, SPOKEN, SKILL_GROUPS, SPHERE_EXTRA, PROJECTS, STATS, MONTHS } from '../src/content.js';
import { TOOLS } from '../src/tools/list.js';
import { TEXTS } from '../src/tools/texts.js';
import { icon } from '../src/icons.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const problems = [];
const fail = (msg) => problems.push(msg);

// Mismas claves en todos los idiomas.
const base = Object.keys(UI.es);
for (const lang of LANGS) {
  const keys = Object.keys(UI[lang] || {});
  base.filter((k) => !keys.includes(k)).forEach((k) => fail(`UI.${lang}: falta "${k}"`));
  keys.filter((k) => !base.includes(k)).forEach((k) => fail(`UI.${lang}: sobra "${k}"`));
  if (MONTHS[lang]?.length !== 12) fail(`MONTHS.${lang}: tiene que tener 12 meses`);
}

// Textos con traducciones dentro: { es, ca, en }.
function checkText(value, where) {
  if (typeof value === 'string') return;
  for (const lang of LANGS) {
    if (value?.[lang] == null || value[lang] === '') fail(`${where}: falta "${lang}"`);
  }
}
function checkList(value, where) {
  for (const lang of LANGS) {
    if (!Array.isArray(value?.[lang])) { fail(`${where}: falta "${lang}"`); continue; }
    if (value[lang].length !== value.es.length) fail(`${where}: "${lang}" tiene ${value[lang].length} puntos y "es" ${value.es.length}`);
  }
}

EXPERIENCE.forEach((job, i) => {
  checkText(job.role, `EXPERIENCE[${i}].role`);
  checkList(job.points, `EXPERIENCE[${i}].points`);
  job.tags?.forEach((tag, j) => checkText(tag, `EXPERIENCE[${i}].tags[${j}]`));
  if (!/^\d{4}-\d{2}$/.test(job.start)) fail(`EXPERIENCE[${i}].start: formato AAAA-MM`);
  if (job.end && !/^\d{4}-\d{2}$/.test(job.end)) fail(`EXPERIENCE[${i}].end: formato AAAA-MM o null`);
});
EDUCATION.forEach((ed, i) => {
  checkText(ed.title, `EDUCATION[${i}].title`);
  checkText(ed.text, `EDUCATION[${i}].text`);
  if (!UI.es[`edu.${ed.level}`]) fail(`EDUCATION[${i}].level: no existe edu.${ed.level}`);
});
SPOKEN.forEach((l, i) => { checkText(l.name, `SPOKEN[${i}].name`); checkText(l.level, `SPOKEN[${i}].level`); });
SKILL_GROUPS.forEach((g, i) => { checkText(g.title, `SKILL_GROUPS[${i}].title`); g.items.forEach((it, j) => checkText(it, `SKILL_GROUPS[${i}].items[${j}]`)); });
SPHERE_EXTRA.forEach((it, i) => checkText(it, `SPHERE_EXTRA[${i}]`));
STATS.forEach((s) => { if (!UI.es[s.key]) fail(`STATS: no existe ${s.key}`); });

PROJECTS.forEach((p) => {
  checkText(p.type, `${p.id}.type`);
  checkText(p.summary, `${p.id}.summary`);
  p.groups?.forEach((g, j) => { checkText(g.title, `${p.id}.groups[${j}].title`); checkList(g.items, `${p.id}.groups[${j}].items`); });
  p.tags.forEach((tag, j) => checkText(tag, `${p.id}.tags[${j}]`));
  if (!p.art && !p.images?.length) fail(`${p.id}: necesita "images" o "art"`);
  p.images?.forEach((img) => {
    checkText(img.caption, `${p.id}.images caption`);
    if (!fs.existsSync(path.join(root, 'public', img.src))) fail(`${p.id}: no existe public/${img.src}`);
  });
  p.links.forEach((l) => {
    if (!['play', 'live', 'code', 'demo', 'download'].includes(l.kind)) fail(`${p.id}: tipo de enlace desconocido "${l.kind}"`);
    if (l.kind === 'download') {
      // Lo trae npm run fetch:bajalo (no va en el repositorio). Al publicar tiene que estar.
      if (!l.file) fail(`${p.id}: la descarga necesita "file" (el nombre con el que se guarda)`);
      const file = path.join(root, 'public', decodeURIComponent(l.url));
      if (!fs.existsSync(file)) {
        if (process.env.CI) fail(`${p.id}: no existe public/${decodeURIComponent(l.url)}`);
        else console.warn(`Aviso: falta public/${decodeURIComponent(l.url)} (npm run fetch:bajalo lo descarga).`);
      }
    } else if (l.kind === 'demo') {
      // Las demos van dentro de public/: tiene que existir el archivo.
      if (!fs.existsSync(path.join(root, 'public', l.url))) fail(`${p.id}: no existe public/${l.url}`);
    } else if (!/^https:\/\//.test(l.url)) fail(`${p.id}: el enlace tiene que empezar por https://`);
  });
});

// Herramientas (/tools/): textos en los tres idiomas, su página y su icono.
const placeholders = (text) => [...String(text).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');
const toolKeys = Object.keys(TEXTS.es);
for (const lang of LANGS) {
  const keys = Object.keys(TEXTS[lang] || {});
  toolKeys.filter((k) => !keys.includes(k)).forEach((k) => fail(`TEXTS.${lang}: falta "${k}"`));
  keys.filter((k) => !toolKeys.includes(k)).forEach((k) => fail(`TEXTS.${lang}: sobra "${k}"`));
  keys.filter((k) => toolKeys.includes(k) && placeholders(TEXTS[lang][k]) !== placeholders(TEXTS.es[k]))
    .forEach((k) => fail(`TEXTS.${lang}.${k}: no tiene los mismos {huecos} que en español`));
}
const ids = new Set();
TOOLS.forEach((tool) => {
  if (ids.has(tool.id)) fail(`TOOLS: "${tool.id}" está repetida`);
  ids.add(tool.id);
  ['name', 'short', 'summary', 'tag'].forEach((field) => checkText(tool[field], `TOOLS.${tool.id}.${field}`));
  if (!icon(tool.icon)) fail(`TOOLS.${tool.id}: no existe el icono "${tool.icon}"`);
  if (!/^tools\/[a-z0-9-]+\/$/.test(tool.path)) fail(`TOOLS.${tool.id}: path tiene que ser tools/<carpeta>/`);
  else if (!fs.existsSync(path.join(root, tool.path, 'index.html'))) fail(`TOOLS.${tool.id}: no existe ${tool.path}index.html`);
});
const viteConfig = fs.readFileSync(path.join(root, 'vite.config.js'), 'utf8');
TOOLS.forEach((tool) => {
  if (!viteConfig.includes(`'./${tool.path}index.html'`)) fail(`vite.config.js: falta la página ./${tool.path}index.html`);
});

if (!fs.existsSync(path.join(root, 'public/img/profile.webp'))) fail('Falta public/img/profile.webp');

if (problems.length) {
  console.error(`Hay ${problems.length} problemas:\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
console.log(`OK: contenido completo en ${LANGS.join(', ')} (${base.length} textos, ${PROJECTS.length} proyectos, ${TOOLS.length} herramientas con ${toolKeys.length} textos).`);
