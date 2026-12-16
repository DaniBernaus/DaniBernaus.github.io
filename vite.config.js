import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

const page = (file) => fileURLToPath(new URL(file, import.meta.url));

// base './': la web funciona igual en danibernaus.github.io, en una
// subcarpeta (usuario.github.io/repo/) o abriendo dist/ con cualquier servidor.
export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 800,
    // Cada página es un index.html: la portada y las de /tools/.
    rolldownOptions: {
      input: {
        main: page('./index.html'),
        tools: page('./tools/index.html'),
        fondo: page('./tools/fondo/index.html'),
        descarga: page('./tools/descarga/index.html'),
      },
    },
  },
  // El trabajador de /tools/fondo/ carga ONNX Runtime por partes (import()).
  worker: { format: 'es' },
  // ONNX Runtime busca sus .wasm junto a su propio archivo: no hay que juntarlo.
  optimizeDeps: { exclude: ['onnxruntime-web'] },
});
