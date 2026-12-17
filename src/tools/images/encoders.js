// Codificadores de Squoosh (WebAssembly, vía jSquash) para los trabajadores de
// /tools/comprimir/ y /tools/convertir/. Cada uno se carga solo la primera vez
// que se usa. image: ImageData. Devuelven un ArrayBuffer.

export const MIME = { jpeg: 'image/jpeg', webp: 'image/webp', avif: 'image/avif', png: 'image/png' };
export const EXT = { jpeg: 'jpg', webp: 'webp', avif: 'avif', png: 'png' };

// options: { quality (1-100), lossless (solo WebP; ahí quality es el esfuerzo, no la calidad) }
export const ENCODERS = {
  jpeg: async (image, { quality }) => (await import('@jsquash/jpeg/encode.js')).default(image, { quality }),
  webp: async (image, { quality, lossless }) =>
    (await import('@jsquash/webp/encode.js')).default(image, lossless ? { lossless: 1, quality: 75 } : { quality }),
  avif: async (image, { quality }) =>
    (await import('@jsquash/avif/encode.js')).default(image, { quality: avifQuality(quality), speed: image.width * image.height > 8e6 ? 8 : 6 }),
  png: async (image, { level = 2 } = {}) => (await import('@jsquash/oxipng/optimise.js')).default(image, { level, optimiseAlpha: true }),
};

// AVIF a calidad 50 se ve más o menos como JPG a 75: la barra va de 1 a 100 para todos.
export function avifQuality(q) {
  return Math.round(q <= 75 ? (q * 50) / 75 : 50 + (q - 75) * 2);
}
