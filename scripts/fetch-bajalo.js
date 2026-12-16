// Trae "Descargar videos.exe" del último Release de https://github.com/Runi4/bajalo
// a public/descargar/, comprobando su huella SHA-256 con la que publica ese Release.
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
const dest = path.join(root, 'public', 'descargar', 'Descargar videos.exe');

async function get(url) {
  const response = await fetch(url, { headers: { 'User-Agent': 'danibernaus-portfolio' } });
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response;
}

const sums = await (await get(`${BASE}${ASSET}.sha256`)).text();
const expected = /\b[a-f0-9]{64}\b/i.exec(sums)?.[0].toLowerCase();
if (!expected) throw new Error('El Release no trae la huella SHA-256 del .exe.');

// Si ya está y es el mismo, no se vuelve a descargar.
if (fs.existsSync(dest)) {
  const current = crypto.createHash('sha256').update(await fsp.readFile(dest)).digest('hex');
  if (current === expected) {
    console.log(`OK: public/descargar/Descargar videos.exe ya es el último (${expected.slice(0, 12)}...)`);
    process.exit(0);
  }
}

await fsp.mkdir(path.dirname(dest), { recursive: true });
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
const size = (await fsp.stat(dest)).size;
console.log(`OK: public/descargar/Descargar videos.exe (${(size / 1e6).toFixed(1)} MB, SHA-256 ${actual.slice(0, 12)}...)`);
