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
