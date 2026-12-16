# Portafolio de Daniel Bernaus Solé

Web personal de una sola página, en español, catalán e inglés, con un fondo 3D (Three.js) que se mueve al bajar por la página.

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

## Publicar

```bash
npm run build    # crea la carpeta dist/ con la web lista
npm run preview  # para verla antes de subirla
```

La carpeta `dist/` funciona en cualquier hosting de archivos estáticos (GitHub Pages, Firebase Hosting, Netlify...). Las rutas son relativas, así que también funciona dentro de una subcarpeta.

Para GitHub Pages está preparado `.github/workflows/deploy.yml`: al subir a la rama `main`, compila y publica. En el repositorio hay que ir a **Settings > Pages** y elegir **Source: GitHub Actions**.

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
