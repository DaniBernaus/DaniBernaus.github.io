// Herramientas que salen en /tools/ (el menú de herramientas) y en la portada.
// Para añadir una: una entrada aquí, su carpeta tools/<id>/index.html y su
// entrada en vite.config.js. JS puro (lo revisa npm run check en Node).

export const TOOLS = [
  {
    id: 'fondo',
    path: 'tools/fondo/',
    icon: 'eraser',
    name: { es: 'Quitar fondo', ca: 'Treure el fons', en: 'Background remover' },
    short: { es: 'Fondo', ca: 'Fons', en: 'Background' },
    summary: {
      es: 'Borra el fondo de tus fotos con inteligencia artificial, en tu propio navegador: las imágenes no salen de tu ordenador.',
      ca: 'Esborra el fons de les teves fotos amb intel·ligència artificial, al teu propi navegador: les imatges no surten del teu ordinador.',
      en: 'Remove the background from your photos with AI, right in your browser: your images never leave your computer.',
    },
    tag: { es: 'En el navegador', ca: 'Al navegador', en: 'In your browser' },
  },
  {
    id: 'comprimir',
    path: 'tools/comprimir/',
    icon: 'compress',
    name: { es: 'Comprimir imágenes', ca: 'Comprimir imatges', en: 'Image compressor' },
    short: { es: 'Comprimir', ca: 'Comprimir', en: 'Compress' },
    summary: {
      es: 'Reduce el peso de tus fotos en JPG, WebP, AVIF o PNG, y cambia su tamaño si quieres. Muchas a la vez y sin subirlas a ningún sitio.',
      ca: 'Redueix el pes de les teves fotos en JPG, WebP, AVIF o PNG, i canvia’n la mida si vols. Moltes alhora i sense pujar-les enlloc.',
      en: 'Shrink your photos as JPG, WebP, AVIF or PNG, and resize them if you like. Many at once, without uploading them anywhere.',
    },
    tag: { es: 'En el navegador', ca: 'Al navegador', en: 'In your browser' },
  },
  {
    id: 'convertir',
    path: 'tools/convertir/',
    icon: 'convert',
    name: { es: 'Convertir imágenes', ca: 'Convertir imatges', en: 'Image converter' },
    short: { es: 'Convertir', ca: 'Convertir', en: 'Convert' },
    summary: {
      es: 'Pasa tus imágenes a otro formato: JPG, PNG, WebP, AVIF, GIF, BMP, ICO o TIFF, también desde SVG. Muchas a la vez y sin subirlas a ningún sitio.',
      ca: 'Passa les teves imatges a un altre format: JPG, PNG, WebP, AVIF, GIF, BMP, ICO o TIFF, també des de SVG. Moltes alhora i sense pujar-les enlloc.',
      en: 'Turn your images into another format: JPG, PNG, WebP, AVIF, GIF, BMP, ICO or TIFF, SVG included. Many at once, without uploading them anywhere.',
    },
    tag: { es: 'En el navegador', ca: 'Al navegador', en: 'In your browser' },
  },
  {
    id: 'transcribir',
    path: 'tools/transcribir/',
    icon: 'transcribe',
    name: { es: 'Transcribir audio', ca: 'Transcriure àudio', en: 'Transcribe audio' },
    short: { es: 'Transcribir', ca: 'Transcriure', en: 'Transcribe' },
    summary: {
      es: 'Pasa a texto audios y vídeos con inteligencia artificial (Whisper), con marcas de tiempo y subtítulos SRT y VTT. En tu navegador: el audio no sale de tu ordenador.',
      ca: "Passa a text àudios i vídeos amb intel·ligència artificial (Whisper), amb marques de temps i subtítols SRT i VTT. Al teu navegador: l'àudio no surt del teu ordinador.",
      en: 'Turn audio and video into text with AI (Whisper), with timestamps and SRT and VTT subtitles. In your browser: your audio never leaves your computer.',
    },
    tag: { es: 'En el navegador', ca: 'Al navegador', en: 'In your browser' },
  },
  {
    id: 'metadatos',
    path: 'tools/metadatos/',
    icon: 'tag',
    name: { es: 'Editor de metadatos', ca: 'Editor de metadades', en: 'Metadata editor' },
    short: { es: 'Metadatos', ca: 'Metadades', en: 'Metadata' },
    summary: {
      es: 'Mira, cambia o borra los datos ocultos de fotos, música, vídeos y PDF: ubicación GPS, cámara, autor, etiquetas, carátula... Sin subirlos a ningún sitio.',
      ca: 'Mira, canvia o esborra les dades ocultes de fotos, música, vídeos i PDF: ubicació GPS, càmera, autor, etiquetes, caràtula... Sense pujar-los enlloc.',
      en: 'See, change or remove the hidden data in photos, music, videos and PDFs: GPS location, camera, author, tags, cover art... Without uploading them anywhere.',
    },
    tag: { es: 'En el navegador', ca: 'Al navegador', en: 'In your browser' },
  },
  {
    id: 'descarga',
    path: 'tools/descarga/',
    icon: 'download',
    name: { es: 'Descargar vídeos', ca: 'Descarregar vídeos', en: 'Video downloader' },
    short: { es: 'Vídeos', ca: 'Vídeos', en: 'Videos' },
    summary: {
      es: 'Descarga vídeos de YouTube, Instagram Reels, TikTok y X en MP4 con la calidad original, o solo el audio en MP3. Un solo .exe para Windows, sin anuncios.',
      ca: "Descarrega vídeos de YouTube, Instagram Reels, TikTok i X en MP4 amb la qualitat original, o només l'àudio en MP3. Un sol .exe per a Windows, sense anuncis.",
      en: 'Download videos from YouTube, Instagram Reels, TikTok and X as MP4 in their original quality, or just the audio as MP3. A single .exe for Windows, no ads.',
    },
    tag: { es: 'Para Windows', ca: 'Per a Windows', en: 'For Windows' },
  },
];
