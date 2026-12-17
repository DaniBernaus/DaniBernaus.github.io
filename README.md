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
- no hay enlaces al código (el portafolio solo enseña el resultado), y el aviso del inicio de sesión dice que se puede entrar con cualquier correo y cualquier contraseña;
- la franja de arriba tiene "Volver al portafolio".

Si cambias la demo original, vuelve a copiarla aquí y repite esos tres cambios.

### Demo de Gestió FCT

`public/demos/fct/` es la app de Gestió FCT pasada a una página sin servidor (botón "Probar la demo" del proyecto). Cada pantalla es su vista Blade pasada a JavaScript, con el mismo HTML y las mismas clases de Tailwind, y lo que hacían Laravel y MySQL lo hace el navegador:

- `js/data.js`: las tablas con los datos de los seeders, las reglas y los mensajes de validación de los Form Requests y el número de acuerdo automático. Todo se guarda en `sessionStorage`: se borra al cerrar la pestaña o con "Reiniciar dades" de la franja de arriba.
- `js/app.js`: las pantallas (dashboard, alumnos, ciclos, acuerdos con sus sesiones y usuarios) y las acciones de crear, editar y eliminar, con los mismos avisos que la app.
- `index.html`: el inicio de sesión. Se entra con cualquier correo y cualquier contraseña, como administradora.
- `css/app.css`: el Tailwind ya generado (la app original lo carga del CDN). Si cambias el HTML o el JS de la demo, vuelve a generarlo desde la raíz del portafolio:

  ```
  npx tailwindcss@3 -c scripts/fct-demo/tailwind.config.cjs -i scripts/fct-demo/input.css -o public/demos/fct/css/app.css --minify
  ```

  Tailwind solo encuentra las clases escritas enteras en el código (no las que se montan a trozos, como `'bg-' + color + '-600'`).

Los proyectos no tienen botón "Ver el código": el portafolio solo enseña el resultado (jugar, la web, la demo o la descarga).

## Herramientas (`/tools/`)

Además de la portada, la web tiene un apartado de herramientas con su propio menú:

| Dirección | Qué es | Archivos |
| --- | --- | --- |
| `/tools/` | Lista de todas las herramientas | `tools/index.html`, `src/tools/hub.js` |
| `/tools/fondo/` | Quitar el fondo de una foto, en el navegador | `tools/fondo/index.html`, `src/tools/fondo/` |
| `/tools/comprimir/` | Comprimir imágenes (y cambiar su tamaño), en el navegador | `tools/comprimir/index.html`, `src/tools/comprimir/` |
| `/tools/convertir/` | Convertir imágenes de un formato a otro, en el navegador | `tools/convertir/index.html`, `src/tools/convertir/` |
| `/tools/transcribir/` | Pasar a texto un audio o un vídeo (con marcas de tiempo y subtítulos), en el navegador | `tools/transcribir/index.html`, `src/tools/transcribir/` |
| `/tools/metadatos/` | Ver, cambiar y quitar los metadatos de fotos, música, vídeos y PDF, en el navegador | `tools/metadatos/index.html`, `src/tools/metadatos/` |
| `/tools/descarga/` | Página de descarga de Bájalo ("Descargar videos.exe") | `tools/descarga/index.html`, `src/tools/descarga.js` |

- `src/tools/list.js`: la lista de herramientas (nombre, texto, icono y dirección en los tres idiomas). La usan el menú de `/tools/` y la sección "Herramientas" de la portada.
- `src/tools/texts.js`: los textos de las páginas de herramientas, en `es`, `ca` y `en`. El idioma elegido se comparte con la portada.
- `src/tools/shell.js`: la cabecera (con el mini menú y el idioma) y el pie de todas las páginas de herramientas.
- `src/tools/tools.css`: el diseño de esas páginas (usa los colores y piezas de `src/style.css`).
- `src/tools/files.js`: elegir, arrastrar, pegar y guardar archivos (lo usan Comprimir, Convertir, Transcribir y Metadatos).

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
- `viewer.js`: comparar original y resultado con una línea, zoom (botones, doble clic, Ctrl + rueda, pellizcar) y arrastrar para moverse. `zip.js`: el .zip de "Descargar todas" (sin dependencias). Elegir, arrastrar, pegar y guardar está en `src/tools/files.js`.
- `pixels.js` y `encoders.js` (para los trabajadores): reducir con buena calidad, transparencia y los codificadores de jSquash.

### Transcribir audio

También todo en el navegador: el audio no se sube a ningún sitio y no gasta nada de ningún servicio de pago.

- Modelo: Whisper de OpenAI (licencia MIT), en ONNX de [onnx-community](https://huggingface.co/onnx-community), con [Transformers.js](https://github.com/huggingface/transformers.js) (licencia Apache 2.0) y ONNX Runtime Web. Se elige entre dos:
  - **Rápido** (`whisper-base`): 145 MB con tarjeta gráfica, 80 MB con el procesador.
  - **Preciso** (`whisper-small`): 302 MB con tarjeta gráfica, 252 MB con el procesador. Se equivoca menos con ruido, acentos e idiomas menos hablados (como el catalán).
- Cada modelo se descarga de Hugging Face la primera vez y se guarda en el navegador (Cache API, `transformers-cache`). La página dice cuáles están guardados y cuánto ocupan, y tiene un botón para borrarlos. Se fija la revisión (commit) de cada repositorio, y los tamaños están en `src/tools/transcribir/models.js`. Transformers.js también pide 1 byte de algunos archivos de `main` para calcular el progreso; los archivos de verdad se bajan de la revisión fijada.
- Con tarjeta gráfica (WebGPU) usa los archivos `q4` (en una RTX, unos 40 segundos de audio en 5-7 s con cualquiera de los dos); sin ella, los `q8` con el procesador (en este PC, el rápido tarda menos de la mitad de lo que dura el audio y el preciso algo más de lo que dura). Con WebGPU, los `q8` iban mucho más lentos que los `q4`, y los `fp16` pesaban más y daban el mismo texto. Abrir `/tools/transcribir/?cpu` fuerza el procesador, para probarlo.
- El `.wasm` de ONNX Runtime sale de esta misma web (`wasmPaths` en `worker.js`), no de un CDN. Un solo hilo: GitHub Pages no permite el aislamiento entre orígenes que hace falta para usar más.
- En `package.json`, `overrides` cambia `onnxruntime-node` y `sharp` (solo para Node, unos 200 MB) por un paquete pequeño que no se usa: el navegador no los necesita.
- `src/tools/transcribir/worker.js` hace el trabajo pesado aparte:
  - Whisper solo oye trozos de 30 segundos, así que el audio se parte en ventanas de 30 s que se solapan 5 s, como hace Transformers.js por dentro, y las une su tokenizador sin repetir palabras. Va enseñando el texto mientras avanza.
  - Si no se elige idioma, lo detecta antes con un paso del modelo: el idioma más probable de los ~100 que conoce. Transformers.js, sin idioma, transcribe siempre en inglés.
- `audio.js` abre el audio o el vídeo con el navegador (`OfflineAudioContext` a 16 kHz y un canal). `subtitles.js` hace el TXT, el SRT y el VTT.
- `src/tools/transcribir/main.js` es la página:
  - arrastrar, pegar o grabar con el micrófono;
  - elegir modelo e idioma (se guardan en el navegador);
  - cola de archivos;
  - el texto se puede corregir a mano antes de descargarlo;
  - pulsar una marca de tiempo reproduce ese trozo, y el que suena se resalta;
  - copiar y descargar en TXT, SRT o VTT.

### Editor de metadatos

También todo en el navegador, sin subir nada y sin librerías: cada formato tiene su lector y su escritor en `src/tools/metadatos/`.

- Qué lee y escribe:
  - Fotos JPG, PNG y WebP: EXIF (con la ubicación GPS y la miniatura), XMP, IPTC (el bloque de Photoshop), comentarios de JPG, textos de PNG (`tEXt`, `zTXt`, `iTXt`, `tIME`) y lo que algunos móviles ponen detrás de la imagen. `exif.js` cambia el EXIF en su sitio, así que se conserva lo que no entiende (como la MakerNote de la cámara).
  - Música MP3 (ID3v2.2 a 2.4, ID3v1 y APEv2), FLAC (comentarios Vorbis e imágenes) y M4A (etiquetas de iTunes), con la carátula.
  - Vídeos MP4 y MOV: etiquetas de iTunes, claves de QuickTime (las de los iPhone), cajas de `udta` (`©nam`, `©xyz`, `loci` de 3GPP...), el XMP de Adobe y las fechas de `mvhd`, `tkhd` y `mdhd`.
  - PDF: el diccionario `/Info` y el XMP del documento. Los cifrados solo se miran.
  - HEIC y AVIF no (sale un mensaje que lo explica).
- Nunca se vuelve a codificar nada: la imagen, el sonido, el vídeo y las páginas se copian byte a byte. En MP4 y MOV, si cambia el tamaño de algo que va delante de los datos, se corrigen las posiciones (`stco`/`co64`, y `tfhd`/`tfra` en los vídeos por fragmentos).
- Cada dato se cambia donde está, y sus copias se mantienen iguales (EXIF, XMP e IPTC en las fotos; `/Info` y XMP en los PDF; etiquetas de iTunes, claves de QuickTime y `udta` en los vídeos). En la tabla "Todos los datos", las filas que van con un campo del formulario lo dicen; las demás se pueden quitar una a una.
- "Quitar todos los datos" deja en las fotos solo la orientación y el perfil de color (para que se vean igual) y en los PDF la marca de PDF/A (`pdfaid`).
- PDF: los cambios se añaden al final (actualización incremental) y los datos antiguos se tapan en su sitio, también los de versiones anteriores del archivo y los que iban dentro de un bloque comprimido (`ObjStm`: sus demás objetos se copian sueltos). Si el PDF tiene firma digital no se tapa nada, para no romperla, y la página lo avisa.
- Antes de dar un archivo, se vuelve a leer (y las fotos, a abrir con el navegador) para comprobar que ha quedado bien.
- `formats.js` reconoce el formato por sus primeros bytes y elige el lector. `main.js` es la página: la lista, el formulario, el aviso de ubicación (con enlace a OpenStreetMap), la tabla con todos los datos y las descargas, una a una o en .zip (con `src/tools/images/zip.js`, que también da el CRC32 de los PNG).
- En desarrollo (`npm run dev`), `window.__metadatos.process(archivo, cambios)` lee y escribe sin pasar por la página, para probar. No va en la web publicada.
- Probado con archivos hechos con Pillow, mutagen, ffmpeg (PyAV) y pikepdf, comprobando lo que sale con esas mismas librerías, qpdf y pypdf: píxeles, sonido y paquetes de vídeo idénticos, etiquetas legibles y los datos viejos fuera del archivo.

### Descargar videos.exe

El `.exe` no se guarda en Git. Lo monta el repositorio de Bájalo (`Runi4/bajalo`, privado) en sus propios Releases, y una copia va en el Release `bajalo-v<versión>` de este repositorio, que es público. `npm run fetch:bajalo` baja el de ese Release (la versión es `VERSION` en `scripts/fetch-bajalo.js`), comprueba su SHA-256 y lo deja en `public/tools/descarga/` junto con `bajalo.json` (versión, tamaño y huella, que enseña la página). La publicación automática lo hace sola; en local hace falta ejecutarlo una vez para que el botón de descarga funcione con `npm run dev`.

Con una versión nueva de Bájalo: crear aquí un Release `bajalo-v<versión>` con `Descargar.videos.exe` y `Descargar.videos.exe.sha256` (los mismos de su Release en Runi4/bajalo), cambiar `VERSION` y publicar.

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
