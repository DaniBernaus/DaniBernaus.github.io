/* ============================================================
   BANNER.JS — posa la franja "demo amb dades d'exemple" al
   principi de <body>. Va després de data.js (fa servir
   FCT.db.reset per tornar a les dades de fàbrica).
   ============================================================ */

(function () {
  'use strict';

  // La demo és a <portafoli>/demos/fct/ i aquest fitxer a js/.
  var script = document.currentScript;
  var PORTFOLIO_URL = script ? new URL('../../../#project-gestiofct', script.src).href : '../../../';

  function init() {
    if (document.getElementById('demo-static-banner')) return;

    var bar = document.createElement('div');
    bar.id = 'demo-static-banner';
    bar.innerHTML =
      '<strong>Demo sense servidor</strong>' +
      '<span>&mdash; dades d\'exemple, no es guarda res de veritat.</span>' +
      '<span class="demo-sep">&middot;</span>' +
      '<a href="' + PORTFOLIO_URL + '">Tornar al portafoli</a>' +
      '<span class="demo-sep">&middot;</span>' +
      '<button type="button" id="demoResetBtn" title="Esborra el que has creat o canviat i torna a les dades d\'exemple">Reiniciar dades</button>';

    document.body.insertBefore(bar, document.body.firstChild);

    document.getElementById('demoResetBtn').addEventListener('click', function () {
      if (window.FCT) window.FCT.db.reset();
      location.reload();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
