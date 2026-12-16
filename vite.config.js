import { defineConfig } from 'vite';

// base './': la web funciona igual en danibernaus.github.io, en una
// subcarpeta (usuario.github.io/repo/) o abriendo dist/ con cualquier servidor.
export default defineConfig({
  base: './',
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 800,
  },
});
