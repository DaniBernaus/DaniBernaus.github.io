# Portafolio de Daniel Bernaus Solé

Web personal en español, catalán e inglés, con un fondo 3D (Three.js) que se mueve al bajar por la página, y un apartado de herramientas (`/tools/`).

## Ponerla en marcha

Hace falta Node.js 20 o más nuevo.

```bash
npm install      # solo la primera vez
npm run dev      # abre http://localhost:5173 y se recarga sola al guardar
```

## Cambiar el contenido

Casi todo está en **`src/content.js`**. No hace falta tocar el HTML:

| Qué | Dónde |
| --- | --- |
| Correo y redes | `PROFILE` |
| Textos fijos de la página (menú, títulos, botones...) | `UI` (un bloque por idioma: `es`, `ca`, `en`) |
| Trabajos | `EXPERIENCE` (fechas `AAAA-MM`; sin `end` = "Actualidad") |
| Estudios | `EDUCATION` |
| Idiomas que hablas | `SPOKEN` |
| Habilidades | `SKILL_GROUPS` (las cajas) y `SPHERE_EXTRA` (palabras extra de la esfera) |
| Proyectos | `PROJECTS` (imágenes en `public/img/projects/`) |
| Números de "Sobre mí" | `STATS` |

Cada texto se escribe en los tres idiomas: `{ es: '...', ca: '...', en: '...' }`.

Después de cambiar algo, comprueba que no falta nada:

```bash
npm run check
```

Avisa si a un idioma le falta un texto, si una imagen no existe o si un enlace no empieza por `https://`.

### Fotos

- Tu foto: `public/img/profile.webp` (cuadrada; 640×640 va bien).
- Capturas de proyectos: `public/img/projects/`. Mejor en `.webp` y de unos 1440×900.
- PikSurvivor usa un dibujo hecho con código (`art: 'pixel'`). Para poner capturas en su lugar, guárdalas en `public/img/projects/` y cambia `art: 'pixel'` por una lista `images`, como en los demás proyectos.

### Demo de Centre Villar

`public/demos/villar/` es una copia de la demo estática de la app de reservas (sin servidor: datos de ejemplo en el navegador). Se abre con el botón "Probar la demo" del proyecto. Respecto al original, en la copia:

- los correos de ejemplo usan `@example.com`;
- los enlaces "Ver código" apuntan al repositorio real;
- la franja de arriba tiene "Volver al portafolio".

Si cambias la demo original, vuelve a copiarla aquí y repite esos tres cambios.

## Herramientas (`/tools/`)

Además de la portada, la web tiene un apartado de herramientas con su propio menú:

| Dirección | Qué es | Archivos |
| --- | --- | --- |
| `/tools/` | Lista de todas las herramientas | `tools/index.html`, `src/tools/hub.js` |
| `/tools/fondo/` | Quitar el fondo de una foto, en el navegador | `tools/fondo/index.html`, `src/tools/fondo/` |
| `/tools/comprimir/` | Comprimir imágenes (y cambiar su tamaño), en el navegador | `tools/comprimir/index.html`, `src/tools/comprimir/` |
| `/tools/convertir/` | Convertir imágenes de un formato a otro, en el navegador | `tools/convertir/index.html`, `src/tools/convertir/` |
| `/tools/descarga/` | Página de descarga de Bájalo ("Descargar videos.exe") | `tools/descarga/index.html`, `src/tools/descarga.js` |

- `src/tools/list.js`: la lista de herramientas (nombre, texto, icono y dirección en los tres idiomas). La usan el menú de `/tools/` y la sección "Herramientas" de la portada.
- `src/tools/texts.js`: los textos de las páginas de herramientas, en `es`, `ca` y `en`. El idioma elegido se comparte con la portada.
- `src/tools/shell.js`: la cabecera (con el mini menú y el idioma) y el pie de todas las páginas de herramientas.
- `src/tools/tools.css`: el diseño de esas páginas (usa los colores y piezas de `src/style.css`).

**Añadir una herramienta:** crea `tools/<id>/index.html` (copia uno de los que hay) y su JS en `src/tools/`, añádela a `src/tools/list.js` y a `build.rolldownOptions.input` de `vite.config.js`, y pon sus textos en `src/tools/texts.js`. `npm run check` avisa si falta algo de esto.

### Quitar fondo

Todo pasa en el navegador: las fotos no se suben a ningún sitio.

- Modelo: IS-Net general-use (DIS, licencia Apache 2.0), en formato ONNX, el mismo que usa rembg. Se descarga de Hugging Face la primera vez (88 MB en media precisión o 179 MB completo), se comprueba su huella SHA-256 y se guarda en el navegador (Cache API) para las siguientes veces. Direcciones, tamaños y huellas en `src/tools/fondo/model.js`.
- Motor: ONNX Runtime Web (licencia MIT). Con tarjeta gráfica (WebGPU) tarda unas décimas de segundo por foto; sin ella, con el procesador, unos 10 segundos. Abrir `/tools/fondo/?cpu` fuerza el procesador, para probarlo.
- `src/tools/fondo/worker.js` hace el trabajo pesado aparte (no se congela la página); `src/tools/fondo/main.js` es la página (arrastrar, pegar, comparar antes/después, fondo transparente, blanco o de color y descargar el PNG a tamaño original).

### Comprimir imágenes

También todo en el navegador, sin subir nada.

- Codificadores de [Squoosh](https://github.com/GoogleChromeLabs/squoosh) en WebAssembly, vía [jSquash](https://github.com/jamsinclair/jSquash) (licencia Apache 2.0): MozJPEG (JPG), libwebp (WebP), libavif (AVIF) y Oxipng (PNG sin pérdida). Cada uno se descarga solo la primera vez que se usa (AVIF, unos 3,5 MB; los demás, menos de 400 KB).
- Ajustes para todas las imágenes: formato (mantener, JPG, WebP, AVIF o PNG), calidad (1-100; AVIF usa una escala equivalente) y tamaño máximo del lado más largo. Se guardan en el navegador.
- `src/tools/comprimir/worker.js`: abre la imagen, la reduce si hace falta y la codifica.
- Si al mantener el formato la comprimida pesa más que el original (y no se ha cambiado el tamaño), se queda el original.
- Lo que comparte con "Convertir imágenes" está en `src/tools/images/` (ver abajo).

### Convertir imágenes

También todo en el navegador, sin subir nada.

- Abre lo que sepa abrir el navegador (JPG, PNG, WebP, AVIF, GIF, BMP, ICO...), TIFF con [UTIF.js](https://github.com/photopea/UTIF.js) y SVG (se pasa a píxeles en la página, `svg.js`: los trabajadores no pueden abrirlo; al elegir un tamaño se agranda sin perder calidad). HEIC solo donde el navegador lo abre (Safari); en los demás, un mensaje que lo explica.
- Guarda en PNG, JPG, WebP (también sin pérdida) y AVIF con los codificadores de jSquash; GIF con [gifenc](https://github.com/mattdesl/gifenc) (256 colores, con tramado Floyd-Steinberg opcional); BMP (24 bits, o 32 con transparencia), ICO (16 a 256 px, cada tamaño en PNG RGBA) y TIFF (Deflate con [pako](https://github.com/nodeca/pako)), escritos en `src/tools/convertir/formats.js`.
- Ajustes para todas las imágenes: formato, calidad (JPG, WebP y AVIF), sin pérdida (WebP), tramado (GIF), color de fondo (JPG) y tamaño máximo. Se guardan en el navegador.
- Los TIFF no se ven en el navegador: el trabajador devuelve una copia en PNG para la miniatura y el visor.
- Probado que Windows abre lo que sale (BMP, GIF, ICO, TIFF, WebP...) y que abre los TIFF que hace Windows (LZW, Deflate y sin comprimir).

### Lo que comparten Comprimir y Convertir (`src/tools/images/`)

- `batch.js`: la cola (hasta 3 trabajadores a la vez; si cambian los ajustes, para los que iban con los de antes), la lista con miniaturas, el resumen, el visor y las descargas. Cada herramienta pone lo suyo (qué se manda al trabajador, qué se enseña).
- `viewer.js`: comparar original y resultado con una línea, zoom (botones, doble clic, Ctrl + rueda, pellizcar) y arrastrar para moverse. `zip.js`: el .zip de "Descargar todas" (sin dependencias). `files.js`: elegir, arrastrar, pegar y guardar.
- `pixels.js` y `encoders.js` (para los trabajadores): reducir con buena calidad, transparencia y los codificadores de jSquash.

### Descargar videos.exe

El `.exe` no se guarda en este repositorio: lo hace el repositorio [Runi4/bajalo](https://github.com/Runi4/bajalo) y se publica en sus Releases. `npm run fetch:bajalo` baja el del último Release, comprueba su SHA-256 y lo deja en `public/tools/descarga/` junto con `bajalo.json` (versión, tamaño y huella, que enseña la página). La publicación automática lo hace sola; en local hace falta ejecutarlo una vez para que el botón de descarga funcione con `npm run dev`.

## Publicar

```bash
npm run build    # crea la carpeta dist/ con la web lista
npm run preview  # para verla antes de subirla
```

La carpeta `dist/` funciona en cualquier hosting de archivos estáticos (GitHub Pages, Firebase Hosting, Netlify...). Las rutas son relativas, así que también funciona dentro de una subcarpeta.

Para GitHub Pages está preparado `.github/workflows/deploy.yml`: al subir a la rama `main`, baja "Descargar videos.exe" (`npm run fetch:bajalo`), comprueba el contenido, compila y publica. Si sale una versión nueva de Bájalo, se vuelve a publicar con "Run workflow". En el repositorio hay que ir a **Settings > Pages** y elegir **Source: GitHub Actions**.

## Cómo está hecha

- `index.html`: estructura de la página.
- `src/main.js`: arranca todo y cambia de idioma.
- `src/render.js`: pinta las secciones a partir de `content.js`.
- `src/effects.js`: animaciones al bajar, tarjetas que se inclinan en 3D, parallax, esfera de habilidades, visor de capturas y formulario.
- `src/scene.js`: el fondo 3D (chip, pistas de circuito, partículas y figuras). Se carga aparte, después del resto. Si el navegador no tiene WebGL, se ve un chip hecho con CSS.
- `src/pixelArt.js`: el dibujo en píxeles de la tarjeta de PikSurvivor.
- `src/style.css`: todo el diseño.

Si el sistema tiene activado "reducir movimiento", las animaciones se quitan.

El formulario de contacto no envía nada a ningún servidor: abre el programa de correo con el mensaje ya escrito.
