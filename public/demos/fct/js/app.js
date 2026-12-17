/* ============================================================================
   APP.JS — pantalles de la demo de Gestió FCT
   ============================================================================
   Cada pantalla és la seva vista Blade passada a JavaScript (mateix HTML i
   mateixes classes de Tailwind) i les rutes de Laravel són rutes amb # :

     #/dashboard
     #/alumnes  #/alumnes/nou  #/alumnes/3  #/alumnes/3/editar
     #/cicles   #/cicles/nou   #/cicles/2   #/cicles/2/editar
     #/acords   #/acords/nou   #/acords/5   #/acords/5/editar
     #/acords/5/sessions/nova  #/acords/5/sessions/9/editar
     #/usuaris  #/usuaris/nou  #/usuaris/2/editar

   Les dades i la validació són a data.js (window.FCT).
   ============================================================================ */

(function () {
  'use strict';

  var FCT = window.FCT;
  var db = FCT.db, model = FCT.model, validate = FCT.validate;

  if (!FCT.auth.check()) { location.replace('index.html'); return; }

  /* ================== UTILITATS ================== */

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmtDate(iso) {
    if (!iso) return '—';
    var p = String(iso).slice(0, 10).split('-');
    return p[2] + '/' + p[1] + '/' + p[0];
  }
  function plain(s) { return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }
  function byText(a, b) { return a.localeCompare(b, 'ca'); }
  function diffForHumans(iso) {
    var s = Math.max(0, (Date.now() - new Date(iso)) / 1000);
    var units = [[2592000, 'mes', 'mesos'], [86400, 'dia', 'dies'], [3600, 'hora', 'hores'], [60, 'minut', 'minuts']];
    for (var i = 0; i < units.length; i++) {
      var n = Math.floor(s / units[i][0]);
      if (n >= 1) return 'fa ' + n + ' ' + (n === 1 ? units[i][1] : units[i][2]);
    }
    return 'fa uns segons';
  }
  function svg(paths, cls, width) {
    return '<svg class="' + cls + '" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="' + (width || 2) + '">' + paths + '</svg>';
  }
  function p(d) { return '<path stroke-linecap="round" stroke-linejoin="round" d="' + d + '"/>'; }

  var ICON = {
    plus: p('M12 4v16m8-8H4'),
    eye: p('M15 12a3 3 0 11-6 0 3 3 0 016 0z') + p('M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z'),
    edit: p('M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z'),
    trash: p('M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16'),
    search: p('M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z'),
    home: p('M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6'),
    group: p('M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z'),
    layers: p('M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10'),
    doc: p('M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z'),
    cog: p('M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z') + p('M15 12a3 3 0 11-6 0 3 3 0 016 0z'),
    user: p('M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z'),
    logout: p('M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1'),
    ok: p('M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z'),
    no: p('M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z'),
    alert: p('M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z'),
    check: p('M4.5 12.75l6 6 9-13.5'),
    shield: p('M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z'),
    gear: p('M10.343 3.94c.09-.542.56-.94 1.11-.94h1.093c.55 0 1.02.398 1.11.94l.149.894c.07.424.384.764.78.93.398.164.855.142 1.205-.108l.737-.527a1.125 1.125 0 011.45.12l.773.774c.39.389.44 1.002.12 1.45l-.527.737c-.25.35-.272.806-.107 1.204.165.397.505.71.93.78l.893.15c.543.09.94.56.94 1.109v1.094c0 .55-.397 1.02-.94 1.11l-.893.149c-.425.07-.765.383-.93.78-.165.398-.143.854.107 1.204l.527.738c.32.447.269 1.06-.12 1.45l-.774.773a1.125 1.125 0 01-1.449.12l-.738-.527c-.35-.25-.806-.272-1.203-.107-.397.165-.71.505-.781.929l-.149.894c-.09.542-.56.94-1.11.94h-1.094c-.55 0-1.019-.398-1.11-.94l-.148-.894c-.071-.424-.384-.764-.781-.93-.398-.164-.854-.142-1.204.108l-.738.527c-.447.32-1.06.269-1.45-.12l-.773-.774a1.125 1.125 0 01-.12-1.45l.527-.737c.25-.35.273-.806.108-1.204-.165-.397-.505-.71-.93-.78l-.894-.15c-.542-.09-.94-.56-.94-1.109v-1.094c0-.55.398-1.02.94-1.11l.894-.149c.424-.07.765-.383.93-.78.165-.398.143-.854-.108-1.204l-.526-.738a1.125 1.125 0 01.12-1.45l.773-.773a1.125 1.125 0 011.45-.12l.737.527c.35.25.807.272 1.204.107.397-.165.71-.505.78-.929l.15-.894z') + p('M15 12a3 3 0 11-6 0 3 3 0 016 0z'),
    cap: p('M4.26 10.147a60.436 60.436 0 00-.491 6.347A48.627 48.627 0 0112 20.904a48.627 48.627 0 018.232-4.41 60.46 60.46 0 00-.491-6.347m-15.482 0a50.57 50.57 0 00-2.658-.813A59.905 59.905 0 0112 3.493a59.902 59.902 0 0110.399 5.84c-.896.248-1.783.52-2.658.814m-15.482 0A50.697 50.697 0 0112 13.489a50.702 50.702 0 017.74-3.342M6.75 15a.75.75 0 100-1.5.75.75 0 000 1.5zm0 0v-3.675A55.378 55.378 0 0112 8.443m-7.007 11.55A5.981 5.981 0 006.75 15.75v-1.5'),
  };

  /* ================== PECES REPETIDES ================== */

  var BTN_PRIMARY = 'inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors shadow-sm';
  var BTN_EDIT = 'inline-flex items-center gap-2 bg-amber-500 hover:bg-amber-600 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors';
  var BTN_DELETE = 'inline-flex items-center gap-2 bg-red-50 hover:bg-red-100 text-red-700 text-sm font-medium px-4 py-2 rounded-lg border border-red-200 transition-colors';
  var BTN_SAVE = 'bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-6 py-2.5 rounded-lg text-sm transition-colors shadow-sm';
  var BTN_CANCEL = 'px-6 py-2.5 border border-gray-300 text-gray-700 font-medium rounded-lg text-sm hover:bg-gray-50 transition-colors';
  var CARD = 'bg-white rounded-xl border border-gray-200';
  var TH = 'px-5 py-3.5 font-semibold text-gray-600';
  var TD = 'px-5 py-3.5';
  var FIELD = 'w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500';
  var SELECT = 'w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500';
  var LABEL = 'block text-sm font-medium text-gray-700 mb-1.5';
  var REQ = ' <span class="text-red-500">*</span>';

  function crumbs(items) {
    return items.map(function (it, i) {
      var last = i === items.length - 1;
      var html = last ? '<span class="text-gray-600 font-medium">' + esc(it[0]) + '</span>'
        : it[1] ? '<a href="' + it[1] + '" class="text-gray-400 hover:text-gray-600">' + esc(it[0]) + '</a>'
          : '<span class="text-gray-400">' + esc(it[0]) + '</span>';
      return html + (last ? '' : '<span class="text-gray-300">/</span>');
    }).join('');
  }
  function newButton(href, text) {
    return '<a href="' + href + '" class="' + BTN_PRIMARY + '">' + svg(ICON.plus, 'w-4 h-4') + esc(text) + '</a>';
  }
  function rowActions(base, id, kind, canDelete) {
    return '<div class="flex items-center justify-end gap-2">' +
      (base.view ? '<a href="' + base.view + '" class="text-gray-500 hover:text-emerald-600 transition-colors" title="Veure">' + svg(ICON.eye, 'w-4 h-4') + '</a>' : '') +
      '<a href="' + base.edit + '" class="text-gray-500 hover:text-amber-600 transition-colors" title="Editar">' + svg(ICON.edit, 'w-4 h-4') + '</a>' +
      (canDelete === false ? '' : '<button type="button" data-delete="' + kind + '" data-id="' + id + '" class="text-gray-500 hover:text-red-600 transition-colors" title="Eliminar">' + svg(ICON.trash, 'w-4 h-4') + '</button>') +
      '</div>';
  }
  function emptyRow(cols, icon, title, text, href, link) {
    return '<tr><td colspan="' + cols + '" class="px-5 py-12 text-center text-gray-400">' +
      svg(icon, 'w-10 h-10 mx-auto mb-3 text-gray-300', 1.5) +
      '<p class="font-medium text-gray-500">' + esc(title) + '</p>' +
      (text ? '<p class="text-sm mt-1">' + esc(text) + '</p>' : '') +
      (href ? '<a href="' + href + '" class="inline-flex items-center gap-1.5 mt-4 text-emerald-600 hover:text-emerald-800 text-sm font-medium">' + esc(link) + '</a>' : '') +
      '</td></tr>';
  }
  function table(head, body, extra) {
    return '<div class="' + CARD + ' overflow-hidden"><div class="overflow-x-auto"><table class="w-full text-sm">' +
      '<thead><tr class="bg-gray-50 border-b border-gray-200 text-left">' + head + '</tr></thead>' +
      '<tbody class="divide-y divide-gray-100"' + (extra || '') + '>' + body + '</tbody></table></div></div>';
  }
  function qualBadge(q, big) {
    return '<span class="inline-flex items-center ' + (big ? 'px-2.5 py-1 font-semibold' : 'px-2 py-0.5 font-medium') + ' rounded-full text-xs ' +
      (q === 'EMPRESA' ? 'bg-blue-50 text-blue-700' : 'bg-purple-50 text-purple-700') + '">' + esc(q) + '</span>';
  }
  function tornBadge(t) {
    return '<span class="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ' +
      (t === 'MAT' ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-600') + '">' + esc(t) + '</span>';
  }
  function grupBadge(g) {
    return '<span class="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700">' + esc(g) + '</span>';
  }
  function rolBadge(rol, size) {
    var cls = rol === 'ADMIN' ? 'bg-red-50 text-red-700' : rol === 'AUX_ADMIN' ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700';
    return '<span class="inline-flex items-center ' + (size || 'px-2.5 py-0.5') + ' rounded-full text-xs font-semibold ' + cls + '">' + esc(rol) + '</span>';
  }
  function tick(on) {
    return on
      ? '<span class="inline-block w-5 h-5 bg-green-100 text-green-700 rounded-full text-xs leading-5 text-center">✓</span>'
      : '<span class="inline-block w-5 h-5 bg-gray-100 text-gray-400 rounded-full text-xs leading-5 text-center">—</span>';
  }
  function err(errors, field) {
    return errors && errors[field] ? '<p class="text-red-500 text-xs mt-1">' + esc(errors[field]) + '</p>' : '';
  }
  function bad(errors, field) { return errors && errors[field] ? ' border-red-400' : ''; }
  function value(ctx, field, fallback) {
    if (ctx.old && field in ctx.old) return ctx.old[field];
    return fallback == null ? '' : fallback;
  }
  function textInput(o, ctx) {
    return '<div' + (o.wrap ? ' class="' + o.wrap + '"' : '') + '><label for="' + o.name + '" class="' + LABEL + '">' + o.label + (o.req ? REQ : '') + '</label>' +
      (o.suffix ? '<div class="relative">' : '') +
      '<input type="' + (o.type || 'text') + '" id="' + o.name + '" name="' + o.name + '" value="' + esc(value(ctx, o.name, o.value)) + '"' +
      (o.req ? ' required' : '') + (o.attrs || '') + (o.placeholder ? ' placeholder="' + esc(o.placeholder) + '"' : '') +
      ' class="' + FIELD + (o.cls ? ' ' + o.cls : '') + bad(ctx.errors, o.name) + '">' +
      (o.suffix ? '<span class="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 text-xs">' + o.suffix + '</span></div>' : '') +
      err(ctx.errors, o.name) + '</div>';
  }
  function selectInput(o, ctx) {
    var current = String(value(ctx, o.name, o.value));
    return '<div' + (o.wrap ? ' class="' + o.wrap + '"' : '') + '><label for="' + o.name + '" class="' + LABEL + '">' + o.label + REQ + '</label>' +
      '<select id="' + o.name + '" name="' + o.name + '" required class="' + SELECT + bad(ctx.errors, o.name) + '">' +
      (o.empty ? '<option value="">' + esc(o.empty) + '</option>' : '') +
      o.options.map(function (op) {
        return '<option value="' + esc(op[0]) + '"' + (String(op[0]) === current ? ' selected' : '') + '>' + esc(op[1]) + '</option>';
      }).join('') + '</select>' + err(ctx.errors, o.name) + '</div>';
  }
  function formButtons(save, cancelHref) {
    return '<div class="flex items-center gap-3 mt-5"><button type="submit" class="' + BTN_SAVE + '">' + esc(save) + '</button>' +
      '<a href="' + cancelHref + '" class="' + BTN_CANCEL + '">Cancel·lar</a></div>';
  }

  /* ================== PANTALLES ================== */

  var filters = { alumnes: '', acords: '', curs: '', qual: '' };
  var V = {};

  // ---------- Dashboard ----------
  V.dashboard = function () {
    var user = FCT.auth.user();
    var stats = { alumnes: db.all('alumnes').length, acords: db.all('acords').length, cicles: db.all('cicles').length, users: db.all('users').length };
    var latest = function (rows) { return rows.sort(function (a, b) { return (b.created_at > a.created_at) - (b.created_at < a.created_at) || b.id - a.id; }).slice(0, 5); };
    var stat = function (href, icon, color, n, text) {
      return '<a href="' + href + '" class="' + CARD + ' p-5 flex items-center gap-4 hover:border-' + color + '-300 transition-colors">' +
        '<div class="w-12 h-12 bg-' + color + '-50 rounded-xl flex items-center justify-center flex-shrink-0">' + svg(icon, 'w-6 h-6 text-' + color + '-600', 1.8) + '</div>' +
        '<div><p class="text-2xl font-bold text-gray-800">' + n + '</p><p class="text-sm text-gray-500">' + text + '</p></div></a>';
    };
    // (clases completes perquè Tailwind les trobi: hover:border-emerald-300 bg-emerald-50 text-emerald-600
    //  hover:border-amber-300 bg-amber-50 text-amber-600 hover:border-purple-300 bg-purple-50 text-purple-600)
    var quick = function (href, color, text) {
      return '<a href="' + href + '" class="inline-flex items-center gap-2 bg-' + color + '-600 hover:bg-' + color + '-700 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors">' + svg(ICON.plus, 'w-4 h-4') + text + '</a>';
    };
    // (bg-emerald-600 hover:bg-emerald-700 bg-amber-600 hover:bg-amber-700 bg-purple-600 hover:bg-purple-700)
    var recentAlumnes = latest(db.all('alumnes')).map(function (a) {
      return '<div class="flex items-center justify-between py-2 border-b border-gray-50 last:border-0"><div>' +
        '<p class="text-sm font-medium text-gray-800">' + esc(model.nomComplet(a)) + '</p><p class="text-xs text-gray-400 font-mono">' + esc(a.dni) + '</p></div>' +
        '<a href="#/alumnes/' + a.id + '" class="text-xs text-emerald-600 hover:text-emerald-800">Veure →</a></div>';
    }).join('') || '<p class="text-sm text-gray-400 italic">Sense alumnes registrats.</p>';
    var recentAcords = latest(db.all('acords')).map(function (a) {
      return '<div class="flex items-center justify-between py-2 border-b border-gray-50 last:border-0"><div>' +
        '<p class="text-sm font-mono font-medium text-gray-800">' + esc(a.num_acord) + '</p>' +
        '<p class="text-xs text-gray-400">' + esc(model.nomComplet(db.find('alumnes', a.alumne_id))) + ' · ' + esc(a.curs_academic) + '</p></div>' +
        '<a href="#/acords/' + a.id + '" class="text-xs text-emerald-600 hover:text-emerald-800">Veure →</a></div>';
    }).join('') || '<p class="text-sm text-gray-400 italic">Sense acords registrats.</p>';

    return {
      title: 'Dashboard', pageTitle: 'Dashboard',
      content:
        '<div class="mb-6"><p class="text-gray-500 text-sm">Benvingut/da, <span class="font-semibold text-gray-700">' + esc(user.name) + '</span> — ' +
        '<span class="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-red-100 text-red-700">ADMIN</span></p></div>' +
        '<div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 mb-8">' +
        stat('#/alumnes', ICON.group, 'emerald', stats.alumnes, 'Total alumnes') +
        stat('#/acords', ICON.doc, 'emerald', stats.acords, 'Acords totals') +
        stat('#/cicles', ICON.layers, 'amber', stats.cicles, 'Cicles formatius') +
        stat('#/usuaris', ICON.user, 'purple', stats.users, 'Usuaris del sistema') +
        '</div>' +
        '<div class="' + CARD + ' p-6 mb-6"><h2 class="text-base font-semibold text-gray-800 mb-4">Accions ràpides</h2><div class="flex flex-wrap gap-3">' +
        quick('#/alumnes/nou', 'emerald', 'Nou alumne') + quick('#/acords/nou', 'emerald', 'Nou acord FCT') +
        quick('#/cicles/nou', 'amber', 'Nou cicle') + quick('#/usuaris/nou', 'purple', 'Nou usuari') +
        '</div></div>' +
        '<div class="grid grid-cols-1 md:grid-cols-2 gap-5">' +
        '<div class="' + CARD + ' p-6"><h2 class="text-base font-semibold text-gray-800 mb-3">Alumnes recents</h2>' + recentAlumnes +
        '<a href="#/alumnes" class="inline-flex items-center gap-1 text-emerald-600 hover:text-emerald-800 text-sm font-medium mt-4 transition-colors">Veure tots els alumnes →</a></div>' +
        '<div class="' + CARD + ' p-6"><h2 class="text-base font-semibold text-gray-800 mb-3">Acords recents</h2>' + recentAcords +
        '<a href="#/acords" class="inline-flex items-center gap-1 text-emerald-600 hover:text-emerald-800 text-sm font-medium mt-4 transition-colors">Veure tots els acords →</a></div>' +
        '</div>',
    };
  };

  // ---------- Alumnes ----------
  function alumneRows() {
    var q = plain(filters.alumnes.trim());
    var rows = db.all('alumnes')
      .filter(function (a) { return !q || plain(a.nom + ' ' + a.cognoms).indexOf(q) !== -1 || plain(a.dni).indexOf(q) !== -1; })
      .sort(function (a, b) { return byText(a.cognoms, b.cognoms) || byText(a.nom, b.nom); });
    if (!rows.length) {
      return q ? emptyRow(8, ICON.group, 'Cap alumne coincideix amb la cerca', 'Prova amb un altre nom, cognom o DNI.')
        : emptyRow(8, ICON.group, 'Sense alumnes', 'Crea el primer alumne per començar.', '#/alumnes/nou', '+ Afegir alumne');
    }
    return rows.map(function (a) {
      return '<tr class="hover:bg-gray-50 transition-colors">' +
        '<td class="' + TD + ' font-mono text-gray-700">' + esc(a.dni) + '</td>' +
        '<td class="' + TD + '"><div class="font-medium text-gray-800">' + esc(model.nomComplet(a)) + '</div></td>' +
        '<td class="' + TD + ' text-gray-600 font-mono">' + esc(a.nass) + '</td>' +
        '<td class="' + TD + ' text-center">' + tick(a.pa) + '</td>' +
        '<td class="' + TD + ' text-center">' + tick(a.admiss) + '</td>' +
        '<td class="' + TD + ' text-center">' + tick(a.autiss) + '</td>' +
        '<td class="' + TD + '"><span class="inline-flex items-center bg-emerald-50 text-emerald-700 text-xs font-medium px-2 py-0.5 rounded-full">' + model.acordsOf(a.id).length + '</span></td>' +
        '<td class="' + TD + ' text-right">' + rowActions({ view: '#/alumnes/' + a.id, edit: '#/alumnes/' + a.id + '/editar' }, a.id, 'alumne') + '</td></tr>';
    }).join('');
  }
  V.alumnes = function () {
    return {
      title: 'Alumnes', pageTitle: 'Alumnes',
      breadcrumb: crumbs([['Inici'], ['Alumnes']]),
      actions: newButton('#/alumnes/nou', 'Nou alumne'),
      content:
        '<form data-filter="alumnes" class="' + CARD + ' p-4 mb-5 flex gap-3"><div class="flex-1 relative">' +
        svg(ICON.search, 'absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400') +
        '<input type="text" name="cerca" value="' + esc(filters.alumnes) + '" placeholder="Cerca per nom, cognoms o DNI…" class="w-full pl-9 pr-4 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"></div>' +
        '<button class="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm font-medium rounded-lg transition-colors">Filtrar</button></form>' +
        table('<th class="' + TH + '">DNI</th><th class="' + TH + '">Nom i cognoms</th><th class="' + TH + '">NASS</th>' +
          '<th class="' + TH + ' text-center">PA</th><th class="' + TH + ' text-center">Admiss.</th><th class="' + TH + ' text-center">Autiss.</th>' +
          '<th class="' + TH + '">Acords</th><th class="' + TH + ' text-right">Accions</th>', alumneRows(), ' id="rows"'),
      mount: function (root) {
        var form = root.querySelector('[data-filter]');
        var update = function () { filters.alumnes = form.cerca.value; root.querySelector('#rows').innerHTML = alumneRows(); };
        form.addEventListener('submit', function (e) { e.preventDefault(); update(); });
        form.cerca.addEventListener('input', update);
      },
    };
  };

  V.alumne = function (id) {
    var a = db.find('alumnes', id);
    if (!a) return null;
    var indicadors = [['pa', 'PA'], ['read', 'READ'], ['admiss', 'Admissió'], ['autiss', 'Autisme'], ['recfr', 'RecFR'], ['perio', 'Periòdic']];
    var acords = model.acordsOf(a.id).sort(function (x, y) { return byText(y.curs_academic, x.curs_academic) || byText(y.data_ini, x.data_ini); });
    var dl = function (k, v, cls) { return '<div class="flex justify-between gap-4"><dt class="text-gray-500">' + k + '</dt><dd class="' + cls + '">' + esc(v) + '</dd></div>'; };
    return {
      title: 'Detall alumne', pageTitle: 'Detall alumne',
      breadcrumb: crumbs([['Alumnes', '#/alumnes'], ['Detall']]),
      actions: '<a href="#/alumnes/' + a.id + '/editar" class="' + BTN_EDIT + '">' + svg(ICON.edit, 'w-4 h-4') + 'Editar</a>' +
        '<button type="button" data-delete="alumne" data-id="' + a.id + '" class="' + BTN_DELETE + '">' + svg(ICON.trash, 'w-4 h-4') + 'Eliminar</button>',
      content:
        '<div class="grid grid-cols-1 lg:grid-cols-3 gap-5"><div class="lg:col-span-1 space-y-5">' +
        '<div class="' + CARD + ' p-6"><h2 class="text-base font-semibold text-gray-800 mb-4">Dades personals</h2><dl class="space-y-3 text-sm">' +
        dl('DNI', a.dni, 'font-mono font-medium text-gray-800') + dl('Nom', a.nom, 'font-medium text-gray-800') +
        dl('Cognoms', a.cognoms, 'font-medium text-gray-800 text-right') + dl('NASS', a.nass, 'font-mono text-gray-800') + '</dl></div>' +
        '<div class="' + CARD + ' p-6"><h2 class="text-base font-semibold text-gray-800 mb-4">Indicadors</h2><div class="grid grid-cols-2 gap-2 text-sm">' +
        indicadors.map(function (f) {
          return '<div class="flex items-center gap-2 p-2 rounded-lg ' + (a[f[0]] ? 'bg-green-50 text-green-800' : 'bg-gray-50 text-gray-400') + '">' +
            svg(a[f[0]] ? ICON.ok : ICON.no, 'w-4 h-4 flex-shrink-0') + '<span class="text-xs font-medium">' + f[1] + '</span></div>';
        }).join('') + '</div></div></div>' +
        '<div class="lg:col-span-2"><div class="' + CARD + ' overflow-hidden">' +
        '<div class="flex items-center justify-between px-5 py-4 border-b border-gray-100"><h2 class="text-base font-semibold text-gray-800">Acords FCT</h2>' +
        '<a href="#/acords/nou?alumne=' + a.id + '" class="inline-flex items-center gap-1.5 text-emerald-600 hover:text-emerald-800 text-sm font-medium">+ Nou acord</a></div>' +
        '<div class="overflow-x-auto"><table class="w-full text-sm"><thead><tr class="bg-gray-50 border-b border-gray-100 text-left">' +
        '<th class="px-5 py-3 font-semibold text-gray-600">Núm. acord</th><th class="px-5 py-3 font-semibold text-gray-600">Cicle</th>' +
        '<th class="px-5 py-3 font-semibold text-gray-600">Data inici</th><th class="px-5 py-3 font-semibold text-gray-600">Data fi</th>' +
        '<th class="px-5 py-3 font-semibold text-gray-600">Qualificació</th><th class="px-5 py-3"></th></tr></thead><tbody class="divide-y divide-gray-100">' +
        (acords.map(function (ac) {
          var c = db.find('cicles', ac.cicle_id);
          return '<tr class="hover:bg-gray-50"><td class="px-5 py-3 font-mono text-gray-700">' + esc(ac.num_acord) + '</td>' +
            '<td class="px-5 py-3 text-gray-600">' + esc(c ? c.codi_cicle : '—') + '</td>' +
            '<td class="px-5 py-3 text-gray-600">' + fmtDate(ac.data_ini) + '</td><td class="px-5 py-3 text-gray-600">' + fmtDate(ac.data_fi) + '</td>' +
            '<td class="px-5 py-3">' + qualBadge(ac.qualificacio) + '</td>' +
            '<td class="px-5 py-3 text-right"><a href="#/acords/' + ac.id + '" class="text-emerald-600 hover:text-emerald-800 text-xs font-medium">Veure →</a></td></tr>';
        }).join('') || '<tr><td colspan="6" class="px-5 py-10 text-center text-gray-400 text-sm">Aquest alumne no té acords FCT registrats.</td></tr>') +
        '</tbody></table></div></div></div></div>',
    };
  };

  V.alumneForm = function (id, ctx) {
    var a = id ? db.find('alumnes', id) : null;
    if (id && !a) return null;
    var flags = [['pa', 'PA', "Pla d'acció"], ['read', 'READ', 'Readaptació'], ['admiss', 'Admissió', 'Admissió al centre'],
      ['autiss', 'Autis.', 'Autisme'], ['recfr', 'RecFR', 'Reconeixement formació'], ['perio', 'Periòdic', 'Control periòdic']];
    var checked = function (f) { return ctx.old ? !!ctx.old[f] : !!(a && a[f]); };
    return {
      title: a ? 'Editar alumne' : 'Nou alumne', pageTitle: a ? 'Editar alumne' : 'Nou alumne',
      breadcrumb: a ? crumbs([['Alumnes', '#/alumnes'], ['Detall', '#/alumnes/' + a.id], ['Editar']]) : crumbs([['Alumnes', '#/alumnes'], ['Nou alumne']]),
      content:
        '<form data-form="alumne" data-id="' + (a ? a.id : '') + '" class="max-w-2xl" novalidate>' +
        '<div class="' + CARD + ' p-6 space-y-6"><div><h2 class="text-base font-semibold text-gray-800 mb-4 pb-2 border-b border-gray-100">Dades personals</h2>' +
        '<div class="grid grid-cols-1 sm:grid-cols-2 gap-4">' +
        textInput({ name: 'dni', label: 'DNI', req: true, value: a && a.dni, placeholder: a ? '' : '12345678A', attrs: ' maxlength="9"', cls: 'font-mono' }, ctx) +
        textInput({ name: 'nass', label: 'NASS', req: true, value: a && a.nass, placeholder: a ? '' : '000000000000', cls: 'font-mono' }, ctx) +
        textInput({ name: 'nom', label: 'Nom', req: true, value: a && a.nom }, ctx) +
        textInput({ name: 'cognoms', label: 'Cognoms', req: true, value: a && a.cognoms }, ctx) +
        '</div></div><div><h2 class="text-base font-semibold text-gray-800 mb-4 pb-2 border-b border-gray-100">Indicadors</h2>' +
        '<div class="grid grid-cols-2 sm:grid-cols-3 gap-3">' +
        flags.map(function (f) {
          return '<label class="flex items-center gap-3 p-3 border border-gray-200 rounded-lg cursor-pointer hover:bg-gray-50 transition-colors">' +
            '<input type="checkbox" name="' + f[0] + '" value="1"' + (checked(f[0]) ? ' checked' : '') + ' class="w-4 h-4 text-emerald-600 border-gray-300 rounded focus:ring-emerald-500">' +
            '<div><p class="text-sm font-medium text-gray-800">' + f[1] + '</p><p class="text-xs text-gray-500">' + esc(f[2]) + '</p></div></label>';
        }).join('') + '</div></div></div>' +
        formButtons(a ? 'Guardar canvis' : 'Guardar alumne', a ? '#/alumnes/' + a.id : '#/alumnes') + '</form>',
    };
  };

  // ---------- Cicles ----------
  V.cicles = function () {
    var rows = db.all('cicles').sort(function (a, b) { return byText(a.codi_cicle, b.codi_cicle); });
    return {
      title: 'Cicles Formatius', pageTitle: 'Cicles Formatius',
      breadcrumb: crumbs([['Inici'], ['Cicles']]),
      actions: newButton('#/cicles/nou', 'Nou cicle'),
      content: table('<th class="' + TH + '">Codi</th><th class="' + TH + '">Nom del cicle</th><th class="' + TH + ' text-center">Curs</th>' +
        '<th class="' + TH + ' text-center">Grup</th><th class="' + TH + ' text-center">Torn</th><th class="' + TH + ' text-center">Hores estada</th>' +
        '<th class="' + TH + ' text-right">Accions</th>',
      rows.map(function (c) {
        return '<tr class="hover:bg-gray-50 transition-colors"><td class="' + TD + ' font-mono font-medium text-emerald-700">' + esc(c.codi_cicle) + '</td>' +
          '<td class="' + TD + ' font-medium text-gray-800">' + esc(c.nom_cicle) + '</td>' +
          '<td class="' + TD + ' text-center"><span class="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-700">' + esc(c.curs) + 'r</span></td>' +
          '<td class="' + TD + ' text-center">' + grupBadge(c.grup) + '</td><td class="' + TD + ' text-center">' + tornBadge(c.torn) + '</td>' +
          '<td class="' + TD + ' text-center text-gray-700 font-medium">' + c.hores_estada + ' h</td>' +
          '<td class="' + TD + ' text-right">' + rowActions({ view: '#/cicles/' + c.id, edit: '#/cicles/' + c.id + '/editar' }, c.id, 'cicle') + '</td></tr>';
      }).join('') || emptyRow(7, ICON.layers, 'Sense cicles', 'Crea el primer cicle formatiu.', '#/cicles/nou', '+ Afegir cicle')),
    };
  };

  V.cicle = function (id) {
    var c = db.find('cicles', id);
    if (!c) return null;
    var acords = model.acordsOfCicle(c.id);
    return {
      title: 'Detall cicle', pageTitle: 'Detall cicle',
      breadcrumb: crumbs([['Cicles', '#/cicles'], [c.codi_cicle]]),
      actions: '<a href="#/cicles/' + c.id + '/editar" class="' + BTN_EDIT + '">' + svg(ICON.edit, 'w-4 h-4') + 'Editar</a>' +
        '<button type="button" data-delete="cicle" data-id="' + c.id + '" class="' + BTN_DELETE + '">Eliminar</button>',
      content:
        '<div class="grid grid-cols-1 lg:grid-cols-3 gap-5"><div class="lg:col-span-1"><div class="' + CARD + ' p-6">' +
        '<h2 class="text-base font-semibold text-gray-800 mb-4">Informació del cicle</h2><dl class="space-y-3 text-sm">' +
        '<div><dt class="text-gray-500 mb-0.5">Codi</dt><dd class="font-mono font-semibold text-emerald-700 text-lg">' + esc(c.codi_cicle) + '</dd></div>' +
        '<div><dt class="text-gray-500 mb-0.5">Nom</dt><dd class="font-medium text-gray-800">' + esc(c.nom_cicle) + '</dd></div>' +
        '<div class="flex justify-between pt-2 border-t border-gray-100"><dt class="text-gray-500">Curs</dt><dd class="font-medium text-gray-800">' + esc(c.curs) + 'r</dd></div>' +
        '<div class="flex justify-between"><dt class="text-gray-500">Grup</dt><dd>' + grupBadge(c.grup) + '</dd></div>' +
        '<div class="flex justify-between"><dt class="text-gray-500">Torn</dt><dd>' + tornBadge(c.torn) + '</dd></div>' +
        '<div class="flex justify-between pt-2 border-t border-gray-100"><dt class="text-gray-500">Hores estada</dt><dd class="font-semibold text-gray-800">' + c.hores_estada + ' h</dd></div>' +
        '<div class="flex justify-between"><dt class="text-gray-500">Acords associats</dt><dd class="font-semibold text-gray-800">' + acords.length + '</dd></div>' +
        '</dl></div></div><div class="lg:col-span-2"><div class="' + CARD + ' overflow-hidden">' +
        '<div class="px-5 py-4 border-b border-gray-100"><h2 class="text-base font-semibold text-gray-800">Acords FCT associats</h2></div>' +
        '<div class="overflow-x-auto"><table class="w-full text-sm"><thead><tr class="bg-gray-50 border-b border-gray-100 text-left">' +
        '<th class="px-5 py-3 font-semibold text-gray-600">Núm. acord</th><th class="px-5 py-3 font-semibold text-gray-600">Alumne</th>' +
        '<th class="px-5 py-3 font-semibold text-gray-600">Data inici</th><th class="px-5 py-3 font-semibold text-gray-600">Data fi</th><th class="px-5 py-3"></th></tr></thead>' +
        '<tbody class="divide-y divide-gray-100">' +
        (acords.map(function (ac) {
          return '<tr class="hover:bg-gray-50"><td class="px-5 py-3 font-mono text-gray-700">' + esc(ac.num_acord) + '</td>' +
            '<td class="px-5 py-3 text-gray-800">' + esc(model.nomComplet(db.find('alumnes', ac.alumne_id))) + '</td>' +
            '<td class="px-5 py-3 text-gray-600">' + fmtDate(ac.data_ini) + '</td><td class="px-5 py-3 text-gray-600">' + fmtDate(ac.data_fi) + '</td>' +
            '<td class="px-5 py-3 text-right"><a href="#/acords/' + ac.id + '" class="text-emerald-600 hover:text-emerald-800 text-xs font-medium">Veure →</a></td></tr>';
        }).join('') || '<tr><td colspan="5" class="px-5 py-10 text-center text-gray-400 text-sm">Aquest cicle no té acords associats.</td></tr>') +
        '</tbody></table></div></div></div></div>',
    };
  };

  V.cicleForm = function (id, ctx) {
    var c = id ? db.find('cicles', id) : null;
    if (id && !c) return null;
    return {
      title: c ? 'Editar cicle' : 'Nou cicle', pageTitle: c ? 'Editar cicle' : 'Nou cicle formatiu',
      breadcrumb: c ? crumbs([['Cicles', '#/cicles'], [c.codi_cicle, '#/cicles/' + c.id], ['Editar']]) : crumbs([['Cicles', '#/cicles'], ['Nou cicle']]),
      content:
        '<form data-form="cicle" data-id="' + (c ? c.id : '') + '" class="max-w-xl" novalidate><div class="' + CARD + ' p-6 space-y-5">' +
        textInput({ name: 'codi_cicle', label: 'Codi del cicle', req: true, value: c && c.codi_cicle, placeholder: c ? '' : 'Ex: ASIX, DAM, SMX…', cls: 'font-mono uppercase' }, ctx) +
        textInput({ name: 'nom_cicle', label: 'Nom del cicle', req: true, value: c && c.nom_cicle, placeholder: c ? '' : 'Ex: Administració de Sistemes Informàtics en Xarxa' }, ctx) +
        '<div class="grid grid-cols-1 sm:grid-cols-3 gap-4">' +
        selectInput({ name: 'curs', label: 'Curs', value: c && c.curs, empty: c ? '' : 'Selecciona…', options: [['1', '1r curs'], ['2', '2n curs']] }, ctx) +
        selectInput({ name: 'grup', label: 'Grup', value: c && c.grup, empty: c ? '' : 'Selecciona…', options: [['A', 'A'], ['B', 'B'], ['C', 'C'], ['D', 'D']] }, ctx) +
        selectInput({ name: 'torn', label: 'Torn', value: c && c.torn, empty: c ? '' : 'Selecciona…', options: [['MAT', 'Matí (MAT)'], ['TARDA', 'Tarda (TARDA)']] }, ctx) +
        '</div>' +
        textInput({ name: 'hores_estada', label: "Hores d'estada", req: true, type: 'number', value: c && c.hores_estada, attrs: ' min="1" max="1000"', placeholder: c ? '' : '383', cls: 'pr-10', suffix: 'h', wrap: 'max-w-xs' }, ctx) +
        '</div>' + formButtons(c ? 'Guardar canvis' : 'Guardar cicle', c ? '#/cicles/' + c.id : '#/cicles') + '</form>',
    };
  };

  // ---------- Acords ----------
  function acordRows() {
    var q = plain(filters.acords.trim());
    var rows = db.all('acords').filter(function (a) {
      if (filters.curs && a.curs_academic !== filters.curs) return false;
      if (filters.qual && a.qualificacio !== filters.qual) return false;
      if (!q) return true;
      return plain(a.num_acord).indexOf(q) !== -1 || plain(model.nomComplet(db.find('alumnes', a.alumne_id))).indexOf(q) !== -1;
    }).sort(function (a, b) { return byText(b.curs_academic, a.curs_academic) || byText(a.num_acord, b.num_acord); });
    if (!rows.length) {
      return q || filters.curs || filters.qual
        ? emptyRow(8, ICON.doc, 'Cap acord coincideix amb els filtres', 'Prova amb una altra cerca o un altre curs.')
        : emptyRow(8, ICON.doc, 'Sense acords', 'Crea el primer acord FCT.', '#/acords/nou', '+ Nou acord');
    }
    return rows.map(function (a) {
      var al = db.find('alumnes', a.alumne_id), c = db.find('cicles', a.cicle_id);
      return '<tr class="hover:bg-gray-50 transition-colors"><td class="' + TD + ' font-mono font-medium text-gray-800 whitespace-nowrap">' + esc(a.num_acord) + '</td>' +
        '<td class="' + TD + '"><a href="#/alumnes/' + a.alumne_id + '" class="text-emerald-700 hover:text-emerald-900 font-medium">' + esc(model.nomComplet(al)) + '</a></td>' +
        '<td class="' + TD + '"><span class="font-mono text-gray-700">' + esc(c ? c.codi_cicle : '—') + '</span><span class="text-gray-400 text-xs ml-1">' + esc(c ? c.grup : '') + '</span></td>' +
        '<td class="' + TD + ' text-gray-600">' + fmtDate(a.data_ini) + '</td><td class="' + TD + ' text-gray-600">' + fmtDate(a.data_fi) + '</td>' +
        '<td class="' + TD + ' text-gray-600">' + esc(a.curs_academic) + '</td><td class="' + TD + '">' + qualBadge(a.qualificacio) + '</td>' +
        '<td class="' + TD + ' text-right">' + rowActions({ view: '#/acords/' + a.id, edit: '#/acords/' + a.id + '/editar' }, a.id, 'acord') + '</td></tr>';
    }).join('');
  }
  V.acords = function () {
    var cursos = db.all('acords').map(function (a) { return a.curs_academic; })
      .filter(function (c, i, all) { return all.indexOf(c) === i; }).sort().reverse();
    var sel = 'px-3 py-2 text-sm border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500';
    return {
      title: 'Acords FCT', pageTitle: 'Acords FCT',
      breadcrumb: crumbs([['Inici'], ['Acords']]),
      actions: newButton('#/acords/nou', 'Nou acord'),
      content:
        '<form data-filter="acords" class="' + CARD + ' p-4 mb-5 flex flex-wrap gap-3"><div class="flex-1 min-w-48 relative">' +
        svg(ICON.search, 'absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400') +
        '<input type="text" name="cerca" value="' + esc(filters.acords) + '" placeholder="Cerca per núm. acord o alumne…" class="w-full pl-9 pr-4 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"></div>' +
        '<select name="curs" class="' + sel + '"><option value="">Tots els cursos</option>' +
        cursos.map(function (c) { return '<option' + (filters.curs === c ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select>' +
        '<select name="qual" class="' + sel + '"><option value="">Tota la qualificació</option>' +
        ['EMPRESA', 'CENTRE'].map(function (q) { return '<option value="' + q + '"' + (filters.qual === q ? ' selected' : '') + '>' + q + '</option>'; }).join('') + '</select></form>' +
        table('<th class="' + TH + '">Núm. acord</th><th class="' + TH + '">Alumne</th><th class="' + TH + '">Cicle</th><th class="' + TH + '">Data inici</th>' +
          '<th class="' + TH + '">Data fi</th><th class="' + TH + '">Curs acadèmic</th><th class="' + TH + '">Qualificació</th><th class="' + TH + ' text-right">Accions</th>',
        acordRows(), ' id="rows"'),
      mount: function (root) {
        var form = root.querySelector('[data-filter]');
        var update = function () {
          filters.acords = form.cerca.value; filters.curs = form.curs.value; filters.qual = form.qual.value;
          root.querySelector('#rows').innerHTML = acordRows();
        };
        form.addEventListener('submit', function (e) { e.preventDefault(); update(); });
        form.addEventListener('input', update);
      },
    };
  };

  V.acord = function (id) {
    var a = db.find('acords', id);
    if (!a) return null;
    var al = db.find('alumnes', a.alumne_id), c = db.find('cicles', a.cicle_id);
    var sessions = model.sessionsOf(a.id), total = model.diesOf(a.id);
    var dt = function (k, v, top) { return '<div' + (top ? ' class="pt-2 border-t border-gray-100"' : '') + '><dt class="text-gray-500 text-xs mb-0.5">' + k + '</dt><dd>' + v + '</dd></div>'; };
    return {
      title: 'Detall acord', pageTitle: 'Acord FCT',
      breadcrumb: crumbs([['Acords', '#/acords'], [a.num_acord]]),
      actions: '<a href="#/acords/' + a.id + '/sessions/nova" class="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors">' + svg(ICON.plus, 'w-4 h-4') + 'Nova sessió</a>' +
        '<a href="#/acords/' + a.id + '/editar" class="' + BTN_EDIT + '">' + svg(ICON.edit, 'w-4 h-4') + 'Editar</a>' +
        '<button type="button" data-delete="acord" data-id="' + a.id + '" class="' + BTN_DELETE + '">Eliminar</button>',
      content:
        '<div class="grid grid-cols-1 lg:grid-cols-3 gap-5"><div class="lg:col-span-1 space-y-5"><div class="' + CARD + ' p-6">' +
        '<h2 class="text-base font-semibold text-gray-800 mb-4">Dades de l\'acord</h2><dl class="space-y-3 text-sm">' +
        dt("Número d'acord", '<span class="font-mono font-semibold text-gray-800">' + esc(a.num_acord) + '</span>') +
        dt('Curs acadèmic', '<span class="font-medium text-gray-800">' + esc(a.curs_academic) + '</span>') +
        dt('Alumne', '<a href="#/alumnes/' + a.alumne_id + '" class="font-medium text-emerald-700 hover:text-emerald-900">' + esc(model.nomComplet(al)) + '</a>' +
          '<p class="font-mono text-xs text-gray-500 mt-0.5">' + esc(al ? al.dni : '') + '</p>', true) +
        dt('Cicle', '<span class="font-medium text-gray-800"><span class="font-mono text-emerald-700">' + esc(c ? c.codi_cicle : '—') + '</span><span class="text-gray-500 text-xs ml-1">' + esc(c ? c.grup : '') + '</span></span>') +
        dt('Data inici', '<span class="text-gray-800">' + fmtDate(a.data_ini) + '</span>', true) +
        dt('Data fi', '<span class="text-gray-800">' + fmtDate(a.data_fi) + '</span>') +
        dt('Qualificació', qualBadge(a.qualificacio, true), true) +
        '</dl></div><div class="' + CARD + ' p-6"><h2 class="text-base font-semibold text-gray-800 mb-3">Resum dies</h2>' +
        '<div class="flex items-end justify-between"><div><p class="text-3xl font-bold text-emerald-700">' + total + '</p><p class="text-sm text-gray-500">dies treballats</p></div>' +
        '<div class="text-right"><p class="text-sm text-gray-500">Hores estada</p><p class="font-semibold text-gray-800">' + (c ? c.hores_estada : '—') + ' h</p></div></div></div></div>' +
        '<div class="lg:col-span-2"><div class="' + CARD + ' overflow-hidden"><div class="flex items-center justify-between px-5 py-4 border-b border-gray-100">' +
        '<h2 class="text-base font-semibold text-gray-800">Sessions FCT</h2><a href="#/acords/' + a.id + '/sessions/nova" class="inline-flex items-center gap-1.5 text-emerald-600 hover:text-emerald-800 text-sm font-medium">+ Nova sessió</a></div>' +
        '<div class="overflow-x-auto"><table class="w-full text-sm"><thead><tr class="bg-gray-50 border-b border-gray-100 text-left">' +
        '<th class="px-5 py-3 font-semibold text-gray-600">Mes</th><th class="px-5 py-3 font-semibold text-gray-600">Any</th>' +
        '<th class="px-5 py-3 font-semibold text-gray-600 text-center">Dies treballats</th><th class="px-5 py-3 text-right"></th></tr></thead><tbody class="divide-y divide-gray-100">' +
        (sessions.map(function (s) {
          return '<tr class="hover:bg-gray-50"><td class="px-5 py-3 font-medium text-gray-800 capitalize">' + model.nomMes(s.mes) + '</td>' +
            '<td class="px-5 py-3 text-gray-600">' + s.any + '</td>' +
            '<td class="px-5 py-3 text-center"><span class="inline-flex items-center px-3 py-0.5 rounded-full text-sm font-semibold bg-emerald-50 text-emerald-700">' + s.dies + '</span></td>' +
            '<td class="px-5 py-3 text-right">' + rowActions({ edit: '#/acords/' + a.id + '/sessions/' + s.id + '/editar' }, s.id, 'sessio') + '</td></tr>';
        }).join('') || '<tr><td colspan="4" class="px-5 py-10 text-center text-gray-400 text-sm">Sense sessions registrades. Afegeix la primera sessió FCT.</td></tr>') +
        '</tbody>' +
        (sessions.length ? '<tfoot><tr class="border-t border-gray-200 bg-gray-50"><td colspan="2" class="px-5 py-3 text-sm font-semibold text-gray-700">Total</td>' +
          '<td class="px-5 py-3 text-center"><span class="inline-flex items-center px-3 py-0.5 rounded-full text-sm font-bold bg-emerald-100 text-emerald-800">' + total + '</span></td><td></td></tr></tfoot>' : '') +
        '</table></div></div></div></div>',
    };
  };

  V.acordForm = function (id, ctx, query) {
    var a = id ? db.find('acords', id) : null;
    if (id && !a) return null;
    var alumnes = db.all('alumnes').sort(function (x, y) { return byText(x.cognoms, y.cognoms) || byText(x.nom, y.nom); });
    var cicles = db.all('cicles').sort(function (x, y) { return byText(x.codi_cicle, y.codi_cicle); });
    var preset = query && query.alumne;
    return {
      title: a ? 'Editar acord' : 'Nou acord FCT', pageTitle: a ? 'Editar acord FCT' : 'Nou acord FCT',
      breadcrumb: a ? crumbs([['Acords', '#/acords'], [a.num_acord, '#/acords/' + a.id], ['Editar']]) : crumbs([['Acords', '#/acords'], ['Nou acord']]),
      content:
        '<form data-form="acord" data-id="' + (a ? a.id : '') + '" class="max-w-2xl" novalidate><div class="' + CARD + ' p-6 space-y-5">' +
        '<div class="grid grid-cols-1 sm:grid-cols-2 gap-4"><div><label class="' + LABEL + '">Número d\'acord <span class="text-xs font-normal text-gray-400">(' + (a ? 'no editable' : 'generat automàticament') + ')</span></label>' +
        '<p class="px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm font-mono text-emerald-700">' + esc(a ? a.num_acord : model.nextNumAcord()) + '</p></div>' +
        textInput({ name: 'curs_academic', label: 'Curs acadèmic', req: true, value: a && a.curs_academic, placeholder: a ? '' : '2025-2026' }, ctx) +
        '</div>' +
        selectInput({ name: 'alumne_id', label: 'Alumne', value: a ? a.alumne_id : preset, empty: 'Selecciona un alumne…',
          options: alumnes.map(function (x) { return [x.id, x.dni + ' — ' + x.nom + ' ' + x.cognoms]; }) }, ctx) +
        selectInput({ name: 'cicle_id', label: 'Cicle formatiu', value: a && a.cicle_id, empty: 'Selecciona un cicle…',
          options: cicles.map(function (x) { return [x.id, x.codi_cicle + ' — ' + x.nom_cicle + ' (' + x.curs + 'r ' + x.grup + ' ' + x.torn + ')']; }) }, ctx) +
        '<div class="grid grid-cols-1 sm:grid-cols-2 gap-4">' +
        textInput({ name: 'data_ini', label: "Data d'inici", req: true, type: 'date', value: a && a.data_ini }, ctx) +
        textInput({ name: 'data_fi', label: 'Data de fi', req: true, type: 'date', value: a && a.data_fi }, ctx) +
        '</div>' +
        selectInput({ name: 'qualificacio', label: 'Qualificació', wrap: 'max-w-xs', value: a && a.qualificacio, empty: a ? '' : 'Selecciona…', options: [['EMPRESA', 'EMPRESA'], ['CENTRE', 'CENTRE']] }, ctx) +
        '</div>' + formButtons(a ? 'Guardar canvis' : 'Guardar acord', a ? '#/acords/' + a.id : '#/acords') + '</form>',
    };
  };

  V.sessioForm = function (acordId, sessioId, ctx) {
    var a = db.find('acords', acordId);
    var s = sessioId ? db.find('sessions', sessioId) : null;
    if (!a || (sessioId && (!s || s.acord_id !== a.id))) return null;
    return {
      title: s ? 'Editar sessió FCT' : 'Nova sessió FCT', pageTitle: s ? 'Editar sessió FCT' : 'Nova sessió FCT',
      breadcrumb: crumbs([['Acords', '#/acords'], [a.num_acord, '#/acords/' + a.id], [s ? 'Editar sessió' : 'Nova sessió']]),
      content:
        '<form data-form="sessio" data-acord="' + a.id + '" data-id="' + (s ? s.id : '') + '" class="max-w-sm" novalidate><div class="' + CARD + ' p-6 space-y-5">' +
        selectInput({ name: 'mes', label: 'Mes', value: s && s.mes, empty: s ? '' : 'Selecciona un mes…',
          options: model.MESOS.map(function (m, i) { return [i + 1, m]; }) }, ctx) +
        textInput({ name: 'any', label: 'Any', req: true, type: 'number', value: s ? s.any : new Date().getFullYear(), attrs: ' min="2020" max="2099"' }, ctx) +
        textInput({ name: 'dies', label: 'Dies treballats', req: true, type: 'number', value: s && s.dies, attrs: ' min="0" max="31"', placeholder: s ? '' : 'Ex: 20' }, ctx) +
        '</div>' + formButtons(s ? 'Guardar canvis' : 'Guardar sessió', '#/acords/' + a.id) + '</form>',
    };
  };

  // ---------- Usuaris ----------
  var ROL_STYLE = {
    ADMIN: { avatar: 'bg-red-100', letter: 'text-red-700', grad: 'bg-gradient-to-br from-red-400 to-red-600', dot: 'bg-red-500', pill: 'bg-red-100 text-red-700' },
    AUX_ADMIN: { avatar: 'bg-amber-100', letter: 'text-amber-700', grad: 'bg-gradient-to-br from-amber-400 to-amber-600', dot: 'bg-amber-500', pill: 'bg-amber-100 text-amber-700' },
    TODO: { avatar: 'bg-emerald-100', letter: 'text-emerald-700', grad: 'bg-gradient-to-br from-emerald-400 to-emerald-600', dot: 'bg-emerald-500', pill: 'bg-emerald-100 text-emerald-700' },
  };

  V.usuaris = function () {
    var me = FCT.auth.user();
    var order = { ADMIN: 0, AUX_ADMIN: 1, TODO: 2 };
    var rows = db.all('users').sort(function (a, b) { return order[a.rol] - order[b.rol] || byText(a.name, b.name); });
    return {
      title: 'Usuaris', pageTitle: "Gestió d'usuaris",
      breadcrumb: crumbs([['Administració'], ['Usuaris']]),
      actions: newButton('#/usuaris/nou', 'Nou usuari'),
      content: table('<th class="' + TH + '">Nom</th><th class="' + TH + '">Correu</th><th class="' + TH + '">Telèfon</th><th class="' + TH + '">Rol</th><th class="' + TH + ' text-right">Accions</th>',
        rows.map(function (u) {
          var st = ROL_STYLE[u.rol];
          return '<tr class="hover:bg-gray-50 transition-colors"><td class="' + TD + '"><div class="flex items-center gap-3">' +
            '<div class="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ' + st.avatar + '"><span class="text-xs font-bold ' + st.letter + '">' + esc(u.name.charAt(0).toUpperCase()) + '</span></div>' +
            '<span class="font-medium text-gray-800 whitespace-nowrap">' + esc(u.name) + '</span>' + (u.id === me.id ? '<span class="text-xs text-gray-400 italic">(tu)</span>' : '') + '</div></td>' +
            '<td class="' + TD + ' text-gray-600">' + esc(u.email) + '</td><td class="' + TD + ' text-gray-500 whitespace-nowrap">' + esc(u.telefon || '—') + '</td>' +
            '<td class="' + TD + '">' + rolBadge(u.rol) + '</td>' +
            '<td class="' + TD + ' text-right">' + rowActions({ edit: '#/usuaris/' + u.id + '/editar' }, u.id, 'user', u.id !== me.id) + '</td></tr>';
        }).join('') || emptyRow(5, ICON.user, 'Sense usuaris', '', '#/usuaris/nou', '+ Afegir usuari')),
    };
  };

  V.userCreate = function (ctx) {
    var rol = value(ctx, 'rol', '');
    var roles = [['ADMIN', 'Admin', 'Accés total al sistema'], ['AUX_ADMIN', 'Aux. Admin', 'Suport administratiu'], ['TODO', 'Tutor/a', 'Gestiona el seu grup']];
    return {
      title: 'Nou usuari', pageTitle: 'Nou usuari',
      breadcrumb: crumbs([['Usuaris', '#/usuaris'], ['Nou usuari']]),
      content:
        '<form data-form="user" data-id="" class="max-w-lg" novalidate><div class="' + CARD + ' p-6 space-y-5">' +
        textInput({ name: 'name', label: 'Nom complet', req: true, placeholder: 'Ex: Maria García López' }, ctx) +
        textInput({ name: 'email', label: 'Correu electrònic', req: true, type: 'email', placeholder: 'usuari@escola.cat' }, ctx) +
        textInput({ name: 'telefon', label: 'Telèfon', placeholder: 'Ex: 934 567 890' }, ctx) +
        '<div><label class="block text-sm font-medium text-gray-700 mb-2">Rol' + REQ + '</label><div class="grid grid-cols-1 sm:grid-cols-3 gap-3" data-roles>' +
        roles.map(function (r) {
          return '<label class="flex items-center gap-3 p-3.5 border rounded-lg cursor-pointer hover:bg-gray-50 transition-colors ' + (rol === r[0] ? 'border-emerald-400 bg-emerald-50' : 'border-gray-200') + '">' +
            '<input type="radio" name="rol" value="' + r[0] + '"' + (rol === r[0] ? ' checked' : '') + ' class="w-4 h-4 text-emerald-600 border-gray-300 focus:ring-emerald-500">' +
            '<div><p class="text-sm font-semibold text-gray-800">' + r[1] + '</p><p class="text-xs text-gray-500">' + r[2] + '</p></div></label>';
        }).join('') + '</div>' + err(ctx.errors, 'rol') + '</div>' +
        '<div><label for="ob_gue" class="' + LABEL + '">Observacions</label><textarea id="ob_gue" name="ob_gue" rows="2" class="' + FIELD + bad(ctx.errors, 'ob_gue') + '">' + esc(value(ctx, 'ob_gue', '')) + '</textarea>' + err(ctx.errors, 'ob_gue') + '</div>' +
        '<hr class="border-gray-100"><div class="grid grid-cols-1 sm:grid-cols-2 gap-4">' +
        '<div><label for="password" class="' + LABEL + '">Contrasenya' + REQ + '</label><input type="password" id="password" name="password" class="' + FIELD + bad(ctx.errors, 'password') + '">' + err(ctx.errors, 'password') + '</div>' +
        '<div><label for="password_confirmation" class="' + LABEL + '">Confirma contrasenya' + REQ + '</label><input type="password" id="password_confirmation" name="password_confirmation" class="' + FIELD + '"></div>' +
        '</div></div>' + formButtons('Crear usuari', '#/usuaris') + '</form>',
      mount: function (root) {
        root.querySelector('[data-roles]').addEventListener('change', function () {
          root.querySelectorAll('[data-roles] label').forEach(function (l) {
            var on = l.querySelector('input').checked;
            l.classList.toggle('border-emerald-400', on); l.classList.toggle('bg-emerald-50', on); l.classList.toggle('border-gray-200', !on);
          });
        });
      },
    };
  };

  V.userEdit = function (id, ctx) {
    var u = db.find('users', id);
    if (!u) return null;
    var st = ROL_STYLE[u.rol];
    var current = value(ctx, 'rol', u.rol);
    var roles = [
      ['ADMIN', 'Admin', 'Accés complet. Pot gestionar usuaris, cicles formatius i tots els acords.', 'bg-red-100 text-red-700', 'bg-red-100', 'text-red-600', ICON.shield, 'border-red-300 ring-1 ring-red-200 bg-red-50/60'],
      ['AUX_ADMIN', 'Aux. Admin', "Suport administratiu. Accés a alumnes i acords, sense gestió d'usuaris.", 'bg-amber-100 text-amber-700', 'bg-amber-100', 'text-amber-600', ICON.gear, 'border-amber-300 ring-1 ring-amber-200 bg-amber-50/60'],
      ['TODO', 'Tutor/a', "Tutor de pràctiques. Gestiona el seu grup d'alumnes assignats.", 'bg-emerald-100 text-emerald-700', 'bg-emerald-100', 'text-emerald-600', ICON.cap, 'border-emerald-300 ring-1 ring-emerald-200 bg-emerald-50/60'],
    ];
    var row = function (name, label, input) {
      return '<div class="flex items-start gap-4 px-5 py-3.5 transition-colors hover:bg-gray-50/70 focus-within:bg-emerald-50/40">' +
        '<label for="' + name + '" class="w-28 pt-px text-xs font-medium text-gray-400 flex-shrink-0 leading-5">' + label + '</label>' +
        '<div class="flex-1 min-w-0">' + input + err(ctx.errors, name) + '</div></div>';
    };
    var inline = function (name, type, val, extra) {
      return '<input type="' + type + '" id="' + name + '" name="' + name + '" value="' + esc(val) + '"' + (extra || '') +
        ' class="w-full text-sm text-gray-900 bg-transparent focus:outline-none leading-5 placeholder-gray-300' + (ctx.errors && ctx.errors[name] ? ' text-red-600' : '') + '">';
    };
    var section = function (title, color, extra) {
      return '<div class="flex items-center ' + (extra ? 'justify-between' : 'gap-2.5') + ' mb-3">' + (extra ? '<div class="flex items-center gap-2.5">' : '') +
        '<div class="w-0.5 h-3.5 rounded-full ' + color + '"></div><p class="text-xs font-semibold uppercase tracking-widest text-gray-500">' + title + '</p>' +
        (extra ? '</div>' + extra : '') + '</div>';
    };
    return {
      title: 'Editar usuari', pageTitle: 'Editar usuari',
      breadcrumb: crumbs([['Usuaris', '#/usuaris'], [u.name]]),
      content:
        '<form data-form="user" data-id="' + u.id + '" class="max-w-2xl" novalidate>' +
        '<div class="flex items-center gap-5 mb-8"><div class="relative flex-shrink-0">' +
        '<div class="w-14 h-14 rounded-2xl flex items-center justify-center text-xl font-bold text-white shadow ' + st.grad + '">' + esc(u.name.charAt(0).toUpperCase()) + '</div>' +
        '<div class="absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-white ' + st.dot + '"></div></div>' +
        '<div class="flex-1 min-w-0"><p class="text-base font-semibold text-gray-900 truncate leading-tight">' + esc(u.name) + '</p><p class="text-sm text-gray-500 truncate">' + esc(u.email) + '</p></div>' +
        '<div class="flex-shrink-0 text-right"><span class="inline-block text-xs font-medium px-2.5 py-1 rounded-full ' + st.pill + '">' + esc(u.rol) + '</span>' +
        '<p class="text-xs text-gray-400 mt-1.5">' + diffForHumans(u.updated_at) + '</p></div></div>' +
        '<div class="mb-5">' + section('Informació personal', 'bg-emerald-500') +
        '<div class="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden divide-y divide-gray-100">' +
        row('name', 'Nom complet <span class="text-red-400">*</span>', inline('name', 'text', value(ctx, 'name', u.name), ' required')) +
        row('email', 'Correu <span class="text-red-400">*</span>', inline('email', 'email', value(ctx, 'email', u.email), ' required')) +
        row('telefon', 'Telèfon', inline('telefon', 'text', value(ctx, 'telefon', u.telefon), ' placeholder="—"')) +
        row('ob_gue', 'Observacions', '<textarea id="ob_gue" name="ob_gue" rows="2" placeholder="Notes addicionals..." class="w-full text-sm text-gray-900 bg-transparent focus:outline-none resize-none leading-5 placeholder-gray-300">' + esc(value(ctx, 'ob_gue', u.ob_gue)) + '</textarea>') +
        '</div></div>' +
        '<div class="mb-5"><div class="flex items-center gap-2.5 mb-3"><div class="w-0.5 h-3.5 rounded-full bg-emerald-500"></div>' +
        '<p class="text-xs font-semibold uppercase tracking-widest text-gray-500">Rol i permisos</p><span class="text-red-400 text-xs ml-0.5">*</span></div>' +
        '<div class="space-y-2" data-rolcards>' +
        roles.map(function (r) {
          var on = current === r[0];
          return '<label data-rol="' + r[0] + '" data-on="' + r[7] + '" class="flex items-center gap-4 px-5 py-4 bg-white border rounded-xl cursor-pointer transition-all ' + (on ? r[7] : 'border-gray-200 hover:border-gray-300 hover:shadow-sm') + '">' +
            '<div class="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ' + r[4] + '">' + svg(r[6], 'w-5 h-5 ' + r[5], 1.8) + '</div>' +
            '<div class="flex-1 min-w-0"><div class="flex items-center gap-2 mb-0.5"><span class="text-sm font-semibold text-gray-800">' + r[1] + '</span>' +
            '<span class="text-xs font-medium px-2 py-0.5 rounded-full ' + r[3] + '">' + r[0] + '</span></div><p class="text-xs text-gray-500 leading-relaxed">' + esc(r[2]) + '</p></div>' +
            '<input type="radio" name="rol" value="' + r[0] + '"' + (on ? ' checked' : '') + ' class="w-4 h-4 text-emerald-600 border-gray-300 focus:ring-emerald-500 flex-shrink-0"></label>';
        }).join('') + '</div>' + err(ctx.errors, 'rol') + '</div>' +
        '<div class="mb-8">' + section('Seguretat', 'bg-gray-400', '<p class="text-xs text-gray-400 text-right">Deixa en blanc per mantenir la contrasenya actual</p>') +
        '<div class="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden divide-y divide-gray-100">' +
        row('password', 'Nova contrasenya', inline('password', 'password', '')) +
        row('password_confirmation', 'Confirma', inline('password_confirmation', 'password', '')) +
        '</div></div>' +
        '<div class="flex items-center gap-4"><button type="submit" class="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-semibold px-5 py-2.5 rounded-lg text-sm transition-colors shadow-sm">' +
        svg(ICON.check, 'w-4 h-4', 2.2) + 'Guardar canvis</button>' +
        '<a href="#/usuaris" class="text-sm font-medium text-gray-400 hover:text-gray-600 transition-colors">Cancel·lar</a></div></form>',
      mount: function (root) {
        var cards = root.querySelectorAll('[data-rolcards] label');
        root.querySelector('[data-rolcards]').addEventListener('change', function () {
          cards.forEach(function (card) {
            var on = card.querySelector('input').checked;
            card.className = 'flex items-center gap-4 px-5 py-4 bg-white border rounded-xl cursor-pointer transition-all ' +
              (on ? card.dataset.on : 'border-gray-200 hover:border-gray-300 hover:shadow-sm');
          });
        });
      },
    };
  };

  V.notFound = function () {
    return {
      title: 'No trobat', pageTitle: 'No trobat',
      content: '<div class="' + CARD + ' p-10 text-center max-w-lg">' + svg(ICON.alert, 'w-10 h-10 mx-auto mb-3 text-gray-300', 1.5) +
        '<p class="font-medium text-gray-600">Aquesta pàgina no existeix o s\'ha eliminat.</p>' +
        '<a href="#/dashboard" class="inline-flex items-center gap-1.5 mt-4 text-emerald-600 hover:text-emerald-800 text-sm font-medium">Tornar al dashboard →</a></div>',
    };
  };

  /* ================== RUTES ================== */

  function parse() {
    var hash = location.hash.replace(/^#\/?/, '');
    var parts = hash.split('?');
    var query = {};
    (parts[1] || '').split('&').forEach(function (kv) { if (kv) { var p2 = kv.split('='); query[p2[0]] = decodeURIComponent(p2[1] || ''); } });
    return { segs: parts[0].split('/').filter(Boolean), query: query };
  }

  function resolve(ctx) {
    var r = parse(), s = r.segs;
    var section = s[0] || 'dashboard';
    var view = null;
    var isId = function (x) { return /^\d+$/.test(x || ''); };
    if (section === 'dashboard' && s.length <= 1) view = V.dashboard();
    else if (section === 'alumnes') {
      if (s.length === 1) view = V.alumnes();
      else if (s[1] === 'nou' && s.length === 2) view = V.alumneForm(null, ctx);
      else if (isId(s[1]) && s.length === 2) view = V.alumne(s[1]);
      else if (isId(s[1]) && s[2] === 'editar') view = V.alumneForm(s[1], ctx);
    } else if (section === 'cicles') {
      if (s.length === 1) view = V.cicles();
      else if (s[1] === 'nou' && s.length === 2) view = V.cicleForm(null, ctx);
      else if (isId(s[1]) && s.length === 2) view = V.cicle(s[1]);
      else if (isId(s[1]) && s[2] === 'editar') view = V.cicleForm(s[1], ctx);
    } else if (section === 'acords') {
      if (s.length === 1) view = V.acords();
      else if (s[1] === 'nou' && s.length === 2) view = V.acordForm(null, ctx, r.query);
      else if (isId(s[1]) && s.length === 2) view = V.acord(s[1]);
      else if (isId(s[1]) && s[2] === 'editar') view = V.acordForm(s[1], ctx);
      else if (isId(s[1]) && s[2] === 'sessions' && s[3] === 'nova') view = V.sessioForm(s[1], null, ctx);
      else if (isId(s[1]) && s[2] === 'sessions' && isId(s[3]) && s[4] === 'editar') view = V.sessioForm(s[1], s[3], ctx);
    } else if (section === 'usuaris') {
      if (s.length === 1) view = V.usuaris();
      else if (s[1] === 'nou' && s.length === 2) view = V.userCreate(ctx);
      else if (isId(s[1]) && s[2] === 'editar') view = V.userEdit(s[1], ctx);
    }
    return { view: view || V.notFound(), section: section };
  }

  /* ================== PINTAR ================== */

  var flash = null;
  var $ = function (id) { return document.getElementById(id); };

  function setFlash(type, text) { flash = { type: type, text: text }; }
  function go(hash) {
    if (location.hash === hash) render(); else location.hash = hash;
  }

  function renderFlash(extra) {
    var f = extra || flash;
    flash = null;
    if (!f) { $('flash').innerHTML = ''; return; }
    var ok = f.type === 'success';
    $('flash').innerHTML = '<div class="mx-4 md:mx-6 mt-4 flex items-center gap-3 ' +
      (ok ? 'bg-green-50 border border-green-200 text-green-800' : 'bg-red-50 border border-red-200 text-red-800') + ' rounded-lg px-4 py-3 text-sm">' +
      svg(ok ? ICON.ok : ICON.alert, 'w-5 h-5 flex-shrink-0 ' + (ok ? 'text-green-500' : 'text-red-500')) + esc(f.text) + '</div>';
  }

  function renderNav(section) {
    var link = function (href, icon, text, active) {
      return '<a href="' + href + '" class="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ' +
        (active ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-300 hover:bg-slate-800 hover:text-white') + '">' +
        svg(icon, 'w-5 h-5 flex-shrink-0', 1.8) + '<span>' + text + '</span></a>';
    };
    var title = function (t) { return '<p class="px-3 pt-5 pb-1 text-xs font-semibold uppercase tracking-wider text-slate-500">' + t + '</p>'; };
    $('nav').innerHTML =
      link('#/dashboard', ICON.home, 'Dashboard', section === 'dashboard') + title('Gestió') +
      link('#/alumnes', ICON.group, 'Alumnes', section === 'alumnes') +
      link('#/cicles', ICON.layers, 'Cicles Formatius', section === 'cicles') +
      link('#/acords', ICON.doc, 'Acords FCT', section === 'acords') + title('Administració') +
      link('#/usuaris', ICON.cog, 'Usuaris', section === 'usuaris');
    var u = FCT.auth.user();
    $('who').innerHTML =
      '<div class="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 bg-red-500"><span class="text-xs font-bold text-white">' + esc(u.name.charAt(0).toUpperCase()) + '</span></div>' +
      '<div class="flex-1 min-w-0"><p class="text-sm font-medium text-white truncate">' + esc(u.name) + '</p>' +
      '<span class="inline-flex items-center px-1.5 py-0.5 rounded text-xs font-semibold bg-red-500/20 text-red-300">' + esc(u.rol) + '</span></div>' +
      '<button type="button" id="logout" title="Tancar sessió" class="text-slate-400 hover:text-white transition-colors p-1 rounded">' + svg(ICON.logout, 'w-5 h-5', 1.8) + '</button>';
  }

  function render(ctx, flashNow) {
    ctx = ctx || {};
    var r = resolve(ctx), v = r.view;
    document.title = v.title + ' — Gestió FCT';
    renderNav(r.section);
    $('page-title').textContent = v.pageTitle;
    $('breadcrumb').innerHTML = v.breadcrumb || '';
    $('breadcrumb').classList.toggle('hidden', !v.breadcrumb);
    $('page-actions').innerHTML = v.actions || '';
    renderFlash(flashNow);
    var main = $('content');
    main.innerHTML = v.content;
    if (!ctx.keepScroll) main.scrollTop = 0;
    if (v.mount) v.mount(main);
    var form = main.querySelector('[data-form]');
    if (form) form.addEventListener('submit', onSubmit);
    closeMenu();
  }

  /* ================== ACCIONS (store, update, destroy) ================== */

  function formData(form) {
    var data = {};
    Array.prototype.forEach.call(form.elements, function (el) {
      if (!el.name) return;
      if (el.type === 'checkbox') { if (el.checked) data[el.name] = true; return; }
      if (el.type === 'radio') { if (el.checked) data[el.name] = el.value; return; }
      data[el.name] = el.value;
    });
    return data;
  }

  function onSubmit(e) {
    e.preventDefault();
    var form = e.currentTarget;
    var kind = form.dataset.form, id = form.dataset.id ? Number(form.dataset.id) : null;
    var input = formData(form);
    var result, row;
    var fail = function (errors, message) {
      render({ old: input, errors: errors, keepScroll: true }, message ? { type: 'error', text: message } : null);
    };

    if (kind === 'alumne') {
      result = validate.alumne(input, id);
      if (Object.keys(result.errors).length) return fail(result.errors);
      row = id ? db.update('alumnes', id, result.data) : db.insert('alumnes', result.data);
      setFlash('success', 'Alumne «' + model.nomComplet(row) + '» ' + (id ? 'actualitzat' : 'creat') + ' correctament.');
      return go('#/alumnes/' + row.id);
    }
    if (kind === 'cicle') {
      result = validate.cicle(input, id);
      if (Object.keys(result.errors).length) return fail(result.errors);
      row = id ? db.update('cicles', id, result.data) : db.insert('cicles', result.data);
      setFlash('success', 'Cicle ' + row.codi_cicle + ' ' + (id ? 'actualitzat' : 'creat') + ' correctament.');
      return go('#/cicles/' + row.id);
    }
    if (kind === 'acord') {
      result = validate.acord(input);
      if (Object.keys(result.errors).length) return fail(result.errors);
      if (id) {
        row = db.update('acords', id, result.data);
      } else {
        result.data.num_acord = model.nextNumAcord(result.data.curs_academic);
        row = db.insert('acords', result.data);
      }
      setFlash('success', 'Acord ' + row.num_acord + ' ' + (id ? 'actualitzat' : 'creat') + ' correctament.');
      return go('#/acords/' + row.id);
    }
    if (kind === 'sessio') {
      var acord = db.find('acords', form.dataset.acord);
      result = validate.sessio(input, acord.id, id);
      if (Object.keys(result.errors).length) return fail(result.errors);
      // Com SessionFCTController: el total de dies no pot passar de les hores d'estada del cicle.
      var cicle = db.find('cicles', acord.cicle_id);
      var others = model.sessionsOf(acord.id).filter(function (s) { return s.id !== id; }).reduce(function (t, s) { return t + s.dies; }, 0);
      if (cicle && others + result.data.dies > cicle.hores_estada) {
        return fail({}, id
          ? "El total de dies superaria les hores d'estada del cicle (" + cicle.hores_estada + ').'
          : 'El total de dies (' + others + ' + ' + result.data.dies + ") superaria les hores d'estada del cicle (" + cicle.hores_estada + ').');
      }
      if (id) db.update('sessions', id, result.data);
      else db.insert('sessions', Object.assign({ acord_id: acord.id }, result.data));
      setFlash('success', 'Sessió FCT ' + (id ? 'actualitzada' : 'registrada') + ' correctament.');
      return go('#/acords/' + acord.id);
    }
    if (kind === 'user') {
      result = validate.user(input, id);
      if (Object.keys(result.errors).length) return fail(result.errors);
      row = id ? db.update('users', id, result.data) : db.insert('users', result.data);
      setFlash('success', 'Usuari «' + row.name + '» ' + (id ? 'actualitzat' : 'creat') + ' correctament.');
      return go('#/usuaris');
    }
  }

  var DELETE = {
    alumne: function (id) {
      var a = db.find('alumnes', id);
      if (!confirm('Segur que vols eliminar aquest alumne?')) return;
      if (model.acordsOf(a.id).length) {
        setFlash('error', 'No es pot eliminar «' + model.nomComplet(a) + '» perquè té acords associats.');
        return render({ keepScroll: true });
      }
      db.remove('alumnes', id);
      setFlash('success', 'Alumne «' + model.nomComplet(a) + '» eliminat.');
      go('#/alumnes');
    },
    cicle: function (id) {
      var c = db.find('cicles', id);
      if (!confirm('Segur que vols eliminar aquest cicle?')) return;
      var n = model.acordsOfCicle(c.id).length;
      if (n) {
        setFlash('error', 'No es pot eliminar el cicle «' + c.codi_cicle + '» perquè té ' + n + ' acord(s) associat(s).');
        return render({ keepScroll: true });
      }
      db.remove('cicles', id);
      setFlash('success', 'Cicle ' + c.codi_cicle + ' eliminat correctament.');
      go('#/cicles');
    },
    acord: function (id) {
      var a = db.find('acords', id);
      if (!confirm('Segur que vols eliminar aquest acord?')) return;
      db.remove('acords', id);
      setFlash('success', 'Acord ' + a.num_acord + ' eliminat correctament.');
      go('#/acords');
    },
    sessio: function (id) {
      var s = db.find('sessions', id);
      if (!confirm('Eliminar aquesta sessió?')) return;
      db.remove('sessions', id);
      setFlash('success', 'Sessió FCT eliminada correctament.');
      go('#/acords/' + s.acord_id);
    },
    user: function (id) {
      var u = db.find('users', id);
      if (!confirm('Segur que vols eliminar aquest usuari?')) return;
      if (u.id === FCT.auth.user().id) {
        setFlash('error', 'No pots eliminar el teu propi compte.');
        return render({ keepScroll: true });
      }
      db.remove('users', id);
      setFlash('success', 'Usuari «' + u.name + '» eliminat correctament.');
      go('#/usuaris');
    },
  };

  document.addEventListener('click', function (e) {
    var del = e.target.closest('[data-delete]');
    if (del) { DELETE[del.dataset.delete](Number(del.dataset.id)); return; }
    if (e.target.closest('#logout')) { FCT.auth.logout(); location.href = 'index.html'; return; }
    if (e.target.closest('#menu-btn')) { openMenu(); return; }
    if (e.target.closest('#backdrop')) closeMenu();
  });

  /* ================== MENÚ AL MÒBIL ================== */

  function openMenu() { $('sidebar').classList.remove('-translate-x-full'); $('backdrop').classList.remove('hidden'); }
  function closeMenu() { $('sidebar').classList.add('-translate-x-full'); $('backdrop').classList.add('hidden'); }

  window.addEventListener('hashchange', function () { render(); });
  if (!location.hash) history.replaceState(null, '', '#/dashboard');
  render();
})();
