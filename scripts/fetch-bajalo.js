// Trae "Descargar videos.exe" del Release bajalo-v<versión> de este mismo repositorio
// (https://github.com/DaniBernaus/DaniBernaus.github.io/releases) a public/tools/descarga/,
// comprobando su huella SHA-256 con la que va en ese Release, y escribe al lado bajalo.json
// (versión, tamaño y huella) para la página /tools/descarga/.
// No va en Git (pesa ~90 MB): lo descarga GitHub Actions antes de publicar.
//
// El código de Bájalo (Runi4/bajalo) es privado: su GitHub Actions monta el .exe en sus
// propios Releases y, con cada versión nueva, hay que subir el .exe y su .sha256 a un Release
// bajalo-v<versión> de este repositorio y cambiar VERSION aquí abajo.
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
const VERSION = '1.0.0';
const BASE = `https://github.com/DaniBernaus/DaniBernaus.github.io/releases/download/bajalo-v${VERSION}/`;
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

async function writeInfo(sha256) {
  const size = (await fsp.stat(dest)).size;
  const info = { name: 'Descargar videos.exe', version: VERSION, size, sha256 };
  await fsp.writeFile(infoFile, `${JSON.stringify(info, null, 2)}\n`);
  return size;
}

const sums = await (await get(`${BASE}${ASSET}.sha256`)).text();
const expected = /\b[a-f0-9]{64}\b/i.exec(sums)?.[0].toLowerCase();
if (!expected) throw new Error('El Release no trae la huella SHA-256 del .exe.');

// Si ya está y es el mismo, no se vuelve a descargar.
if (fs.existsSync(dest)) {
  const current = crypto.createHash('sha256').update(await fsp.readFile(dest)).digest('hex');
  if (current === expected) {
    await writeInfo(expected);
    console.log(`OK: ${shown} ya es el último (v${VERSION}, ${expected.slice(0, 12)}...)`);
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
console.log(`OK: ${shown} (v${VERSION}, ${(size / 1e6).toFixed(1)} MB, SHA-256 ${actual.slice(0, 12)}...)`);
