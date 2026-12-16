// Trae "Descargar videos.exe" del último Release de https://github.com/Runi4/bajalo
// a public/tools/descarga/, comprobando su huella SHA-256 con la que publica ese Release,
// y escribe al lado bajalo.json (versión, tamaño y huella) para la página /tools/descarga/.
// No va en el repositorio (pesa ~90 MB): lo descarga GitHub Actions antes de publicar.
//
//   npm run fetch:bajalo

import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = 'https://github.com/Runi4/bajalo/releases/latest/download/';
const ASSET = 'Descargar.videos.exe'; // GitHub cambia el espacio del nombre por un punto
const folder = path.join(root, 'public', 'tools', 'descarga');
const dest = path.join(folder, 'Descargar videos.exe');
const infoFile = path.join(folder, 'bajalo.json');
const shown = 'public/tools/descarga/Descargar videos.exe';

async function get(url) {
  const response = await fetch(url, { headers: { 'User-Agent': 'danibernaus-portfolio' } });
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response;
}

// La versión sale de a dónde lleva "latest" (…/releases/download/v1.0.0/…).
async function latestVersion() {
  const response = await fetch(`${BASE}${ASSET}.sha256`, { redirect: 'manual', headers: { 'User-Agent': 'danibernaus-portfolio' } });
  const tag = /\/releases\/download\/([^/]+)\//.exec(response.headers.get('location') || '')?.[1];
  if (!tag) throw new Error('No se encuentra la última versión de Bájalo.');
  return decodeURIComponent(tag).replace(/^v/, '');
}

async function writeInfo(sha256) {
  const size = (await fsp.stat(dest)).size;
  const info = { name: 'Descargar videos.exe', version, size, sha256 };
  await fsp.writeFile(infoFile, `${JSON.stringify(info, null, 2)}\n`);
  return size;
}

const version = await latestVersion();
const sums = await (await get(`${BASE}${ASSET}.sha256`)).text();
const expected = /\b[a-f0-9]{64}\b/i.exec(sums)?.[0].toLowerCase();
if (!expected) throw new Error('El Release no trae la huella SHA-256 del .exe.');

// Si ya está y es el mismo, no se vuelve a descargar.
if (fs.existsSync(dest)) {
  const current = crypto.createHash('sha256').update(await fsp.readFile(dest)).digest('hex');
  if (current === expected) {
    await writeInfo(expected);
    console.log(`OK: ${shown} ya es el último (v${version}, ${expected.slice(0, 12)}...)`);
    process.exit(0);
  }
}

await fsp.mkdir(folder, { recursive: true });
const temp = `${dest}.download`;
const hash = crypto.createHash('sha256');
const response = await get(BASE + ASSET);
const body = Readable.fromWeb(response.body);
body.on('data', (chunk) => hash.update(chunk));
await pipeline(body, fs.createWriteStream(temp));

const actual = hash.digest('hex');
if (actual !== expected) {
  await fsp.rm(temp, { force: true });
  throw new Error(`La huella del .exe no coincide (${actual} y no ${expected}): no se publica.`);
}
await fsp.rename(temp, dest);
const size = await writeInfo(actual);
console.log(`OK: ${shown} (v${version}, ${(size / 1e6).toFixed(1)} MB, SHA-256 ${actual.slice(0, 12)}...)`);
