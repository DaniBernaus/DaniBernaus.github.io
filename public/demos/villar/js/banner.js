/* ============================================================
   BANNER.JS — inyecta la franja "demo estática sin backend" al
   principio de <body> en todas las páginas. Se incluye después
   de mock-data.js (usa window.MOCK.reset si está disponible) y
   funciona igual abriendo el HTML directamente por file:// o
   servido por GitHub Pages / un servidor estático cualquiera.

   ============================================================ */

(function () {
  "use strict";

  var REPO_URL = "https://github.com/mlopezdaw2n25/VillarPracticas";
  // Portafolio: la demo vive en <portafolio>/demos/villar/, y este script en js/.
  var script = document.currentScript;
  var PORTFOLIO_URL = script ? new URL("../../../#project-villar", script.src).href : "../../../";

  function init() {
    if (document.getElementById("demo-static-banner")) return;

    var bar = document.createElement("div");
    bar.id = "demo-static-banner";
    bar.innerHTML =
      '<span class="demo-emoji">🔧</span>' +
      '<strong>Demo estática sin backend</strong>' +
      '<span>&mdash; datos ficticios en memoria, no se guardan de verdad.</span>' +
      '<span class="demo-sep">&middot;</span>' +
      '<a href="' + REPO_URL + '" target="_blank" rel="noopener noreferrer">Ver código completo en GitHub</a>' +
      '<span class="demo-sep">&middot;</span>' +
      '<a href="' + PORTFOLIO_URL + '">Volver al portafolio</a>' +
      '<span class="demo-sep">&middot;</span>' +
      '<button type="button" id="demoResetBtn" title="Borra las reservas/averías creadas en esta sesión y recarga con los datos de ejemplo originales">Reiniciar datos demo</button>';

    document.body.insertBefore(bar, document.body.firstChild);

    var resetBtn = document.getElementById("demoResetBtn");
    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        if (window.MOCK && typeof window.MOCK.reset === "function") {
          window.MOCK.reset();
        } else {
          window.location.reload();
        }
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
