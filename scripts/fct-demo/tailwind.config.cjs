// Tailwind de la demo de Gestió FCT (public/demos/fct/).
//
// L'app original carrega Tailwind des del CDN (genera les classes al navegador).
// La demo porta en canvi un CSS ja fet amb només les classes que fa servir:
// es torna a generar així, des de l'arrel del portafoli, si canvia l'HTML o el JS:
//
//   npx tailwindcss@3 -c scripts/fct-demo/tailwind.config.cjs -i scripts/fct-demo/input.css -o public/demos/fct/css/app.css --minify
//
// Ull: Tailwind només troba les classes escrites senceres al codi (no les que
// es munten amb trossos, com 'bg-' + color + '-600').
module.exports = {
  content: ['./public/demos/fct/**/*.{html,js}'],
  theme: { extend: {} },
  plugins: [],
};
