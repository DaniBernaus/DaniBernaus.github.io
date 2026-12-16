// Ilustración propia en pixel art para la tarjeta de PikSurvivor:
// suelo de hierba, una hoja grande, chispas y barras de HUD.
// Cada dibujo es una lista de filas: cada letra es un color, '.' = vacío.

const PALETTE = {
  o: '#14401c', // contorno
  g: '#3fae3a', // hoja
  l: '#7be067', // brillo
  v: '#24782a', // nervio
  s: '#6b4a2b', // tallo
  y: '#ffe27a', // chispa
  w: '#ffffff',
};

const LEAF = [
  '........oo........',
  '.......olgo.......',
  '......olggvo......',
  '.....olggvggo.....',
  '....olgggvgggo....',
  '...olggggvggggo...',
  '...olgvggvggvgo...',
  '..olgggvgvgvgggo..',
  '..olggggvvvggggo..',
  '..olgvgggvgggvgo..',
  '..olggvggvggvggo..',
  '...olggvgvgvggo...',
  '...olgggvvvgggo...',
  '....olgggvgggo....',
  '.....olggvggo.....',
  '......olgvgo......',
  '.......oovoo......',
  '........ss........',
  '........ss........',
  '.......ss.........',
];

const SPARK = ['.y.', 'ywy', '.y.'];

function pixels(rows, size) {
  let out = '';
  rows.forEach((row, y) => {
    [...row].forEach((ch, x) => {
      if (ch !== '.') out += `<rect x="${x * size}" y="${y * size}" width="${size}" height="${size}" fill="${PALETTE[ch]}"/>`;
    });
  });
  return out;
}

function svg(rows, size, cls) {
  const w = rows[0].length * size;
  const h = rows.length * size;
  return `<svg class="${cls}" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" shape-rendering="crispEdges" aria-hidden="true">${pixels(rows, size)}</svg>`;
}

export function pikSurvivorArt() {
  return `
    <div class="pix-art" aria-hidden="true">
      <div class="pix-sky tilt-layer-0"></div>
      <div class="pix-ground tilt-layer-1"></div>
      <div class="pix-leaf tilt-layer-3">${svg(LEAF, 6, 'pix-leaf-svg')}</div>
      <div class="pix-sparks tilt-layer-2">
        ${svg(SPARK, 5, 'pix-spark pix-spark--1')}
        ${svg(SPARK, 4, 'pix-spark pix-spark--2')}
        ${svg(SPARK, 5, 'pix-spark pix-spark--3')}
      </div>
      <div class="pix-hud tilt-layer-2">
        <span class="pix-bar"><i style="--w: 78%"></i></span>
        <span class="pix-bar pix-bar--xp"><i style="--w: 46%"></i></span>
      </div>
      <p class="pix-title tilt-layer-4">PikSurvivor<span class="pix-beta">BETA</span></p>
      <p class="pix-sub tilt-layer-3">piksurvivor.com</p>
    </div>`;
}
