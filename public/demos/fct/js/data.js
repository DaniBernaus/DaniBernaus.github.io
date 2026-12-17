/* ============================================================================
   DATA.JS — dades d'exemple i "base de dades" en memòria de la demo de Gestió FCT
   ============================================================================
   Fa el paper de Laravel + MySQL: les mateixes taules (users, cicles, alumnes,
   acords, sessions_fct), les dades dels seeders de l'app original i les
   mateixes regles i missatges de validació dels Form Requests.

   Tot es guarda a sessionStorage (clau "fctDemoState_v1"): sobreviu a la
   navegació i a recarregar, però s'esborra en tancar la pestanya. El botó
   "Reiniciar dades" de la franja de dalt torna a les dades de fàbrica.

   Exposa window.FCT = { db, validate, auth, ... }.
   ============================================================================ */

(function () {
  'use strict';

  var KEY = 'fctDemoState_v1';
  var USER_KEY = 'fctDemoUser_v1';

  function ago(days, hours) {
    return new Date(Date.now() - ((days * 24) + (hours || 0)) * 3600e3).toISOString();
  }

  // Generador pseudoaleatori amb llavor: les dades d'exemple surten sempre iguals.
  function seeded(seed) {
    return function () {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
  }

  /* ================== DADES DE FÀBRICA (seeders) ================== */

  function factory() {
    var users = [
      { id: 1, name: 'Marta Puigdomènech Sala', email: 'admin@escola.cat', telefon: '934 567 890', rol: 'ADMIN', ob_gue: 'Coordinadora de FCT. Accés complet al sistema.' },
      { id: 2, name: 'Joan Ferrer Casas', email: 'joan.ferrer@escola.cat', telefon: '934 567 891', rol: 'AUX_ADMIN', ob_gue: "Auxiliar administratiu. Gestió d'alumnes i acords." },
      { id: 3, name: 'Núria Viladecans Roca', email: 'nuria.viladecans@escola.cat', telefon: '934 567 892', rol: 'AUX_ADMIN', ob_gue: null },
      { id: 4, name: 'Pere Carbonell Mas', email: 'pere.carbonell@escola.cat', telefon: '934 567 893', rol: 'TODO', ob_gue: 'Tutor DAM i DAW.' },
      { id: 5, name: 'Anna Soler Giralt', email: 'anna.soler@escola.cat', telefon: '934 567 894', rol: 'TODO', ob_gue: 'Tutora ASIX i SMX.' },
    ];
    users.forEach(function (u, i) { u.created_at = ago(60 - i); u.updated_at = ago(3 + i * 4, i * 5); });

    var cicles = [
      { id: 1, codi_cicle: 'DAM', nom_cicle: "Desenvolupament d'Aplicacions Multiplataforma", curs: '2', grup: 'A', torn: 'MAT', hores_estada: 383 },
      { id: 2, codi_cicle: 'DAW', nom_cicle: "Desenvolupament d'Aplicacions Web", curs: '2', grup: 'B', torn: 'TARDA', hores_estada: 383 },
      { id: 3, codi_cicle: 'ASIX', nom_cicle: 'Administració de Sistemes Informàtics en Xarxa', curs: '2', grup: 'A', torn: 'MAT', hores_estada: 383 },
      { id: 4, codi_cicle: 'SMX', nom_cicle: 'Sistemes Microinformàtics i Xarxes', curs: '1', grup: 'C', torn: 'TARDA', hores_estada: 249 },
    ];
    cicles.forEach(function (c, i) { c.created_at = ago(50 - i); });

    var B = function (s) { return s.split('').map(function (c) { return c === '1'; }); };
    var raw = [
      ['00000001R', 'Marc', 'García Puig', '081000000100', '000000'],
      ['00000002W', 'Marta', 'López Mas', '081000000201', '110001'],
      ['00000003A', 'Jordi', 'Martínez Solà', '081000000302', '001000'],
      ['00000004G', 'Laura', 'Fernández Vidal', '081000000403', '000000'],
      ['00000005M', 'David', 'Sánchez Ros', '081000000504', '010111'],
      ['00000006Y', 'Anna', 'Torres Bosch', '081000000605', '000000'],
      ['00000007F', 'Pau', 'Díaz Prat', '081000000706', '101000'],
      ['00000008P', 'Núria', 'Romero Geli', '081000000807', '000010'],
      ['00000009D', 'Carles', 'Jiménez Font', '081000000908', '000000'],
      ['00000010X', 'Cristina', 'González Camps', '081000001009', '010001'],
    ];
    var alumnes = raw.map(function (r, i) {
      var f = B(r[4]);
      return {
        id: i + 1, dni: r[0], nom: r[1], cognoms: r[2], nass: r[3],
        pa: f[0], read: f[1], admiss: f[2], autiss: f[3], recfr: f[4], perio: f[5],
        created_at: ago(40 - i * 2),
      };
    });

    // Com AcordSeeder: dos acords per alumne (curs anterior i curs actual).
    var cursos = [
      { curs: '2024-2025', ini: '2025-03-03', fi: '2025-06-27', mesos: [[3, 2025], [4, 2025]] },
      { curs: '2025-2026', ini: '2026-03-02', fi: '2026-06-26', mesos: [[3, 2026], [4, 2026], [5, 2026]] },
    ];
    var acords = [];
    var sessions = [];
    var rnd = seeded(2026);
    var counter = 1;
    alumnes.forEach(function (alumne) {
      for (var i = 0; i < 2; i++) {
        var c = cursos[i];
        var acord = {
          id: counter,
          num_acord: 'FCT-' + c.curs + '-' + String(counter).padStart(4, '0'),
          alumne_id: alumne.id,
          cicle_id: cicles[(alumne.id + i - 1) % cicles.length].id,
          data_ini: c.ini,
          data_fi: c.fi,
          qualificacio: counter % 3 === 0 ? 'CENTRE' : 'EMPRESA',
          curs_academic: c.curs,
          created_at: ago(30 - counter, counter),
        };
        acords.push(acord);
        // Com SessionFCTSeeder: 2 o 3 mesos per acord, amb 14-22 dies cadascun.
        var n = acord.id % 2 === 0 ? 2 : 3;
        c.mesos.slice(0, n).forEach(function (m) {
          sessions.push({
            id: sessions.length + 1, acord_id: acord.id, mes: m[0], any: m[1],
            dies: 14 + Math.floor(rnd() * 9), created_at: acord.created_at,
          });
        });
        counter++;
      }
    });

    return {
      users: users, cicles: cicles, alumnes: alumnes, acords: acords, sessions: sessions,
      next: { users: 6, cicles: 5, alumnes: 11, acords: acords.length + 1, sessions: sessions.length + 1 },
    };
  }

  /* ================== "BASE DE DADES" ================== */

  var state = null;
  function load() {
    try {
      var saved = sessionStorage.getItem(KEY);
      if (saved) state = JSON.parse(saved);
    } catch (e) { /* sessionStorage no disponible: es treballa només en memòria */ }
    if (!state) state = factory();
  }
  function save() {
    try { sessionStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* sense persistència */ }
  }
  load();

  var db = {
    all: function (table) { return state[table].slice(); },
    find: function (table, id) {
      id = Number(id);
      return state[table].find(function (r) { return r.id === id; }) || null;
    },
    insert: function (table, data) {
      var row = Object.assign({ id: state.next[table]++ }, data, { created_at: new Date().toISOString(), updated_at: new Date().toISOString() });
      state[table].push(row);
      save();
      return row;
    },
    update: function (table, id, data) {
      var row = db.find(table, id);
      Object.assign(row, data, { updated_at: new Date().toISOString() });
      save();
      return row;
    },
    remove: function (table, id) {
      id = Number(id);
      state[table] = state[table].filter(function (r) { return r.id !== id; });
      // ON DELETE CASCADE de les migracions.
      if (table === 'acords') state.sessions = state.sessions.filter(function (s) { return s.acord_id !== id; });
      save();
    },
    reset: function () {
      try { sessionStorage.removeItem(KEY); } catch (e) { /* res */ }
      state = factory();
    },
  };

  /* ================== MODELS (mètodes dels models Eloquent) ================== */

  var MESOS = ['Gener', 'Febrer', 'Març', 'Abril', 'Maig', 'Juny', 'Juliol', 'Agost', 'Setembre', 'Octubre', 'Novembre', 'Desembre'];
  var model = {
    nomComplet: function (alumne) { return alumne ? alumne.nom + ' ' + alumne.cognoms : '—'; },
    acordsOf: function (alumneId) { return state.acords.filter(function (a) { return a.alumne_id === alumneId; }); },
    acordsOfCicle: function (cicleId) { return state.acords.filter(function (a) { return a.cicle_id === cicleId; }); },
    sessionsOf: function (acordId) {
      return state.sessions.filter(function (s) { return s.acord_id === acordId; })
        .sort(function (a, b) { return a.any - b.any || a.mes - b.mes; });
    },
    diesOf: function (acordId) { return model.sessionsOf(acordId).reduce(function (t, s) { return t + s.dies; }, 0); },
    nomMes: function (mes) { return MESOS[mes - 1] || '—'; },
    MESOS: MESOS,
    // Com generarNumAcord() d'AcordController.
    nextNumAcord: function (cursAcademic) {
      var m = /^(\d{4})-(\d{4})$/.exec(cursAcademic || '');
      var any = m ? m[2] : String(new Date().getFullYear());
      var count = state.acords.filter(function (a) { return a.num_acord.indexOf('FCT-' + any + '-') === 0; }).length;
      return 'FCT-' + any + '-' + String(count + 1).padStart(4, '0');
    },
  };

  /* ================== VALIDACIÓ (Form Requests) ================== */

  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function isInt(v) { return /^-?\d+$/.test(String(v).trim()); }
  function isDate(v) { return /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(new Date(v + 'T00:00:00')); }

  // Cada camp: llista de [comprovació, missatge]; es mostra el primer que falla
  // (com @error de Blade). Si un camp opcional és buit, no es comprova res més.
  function run(rules, data) {
    var errors = {};
    Object.keys(rules).forEach(function (field) {
      var list = rules[field];
      for (var i = 0; i < list.length; i++) {
        var rule = list[i];
        if (rule === 'optional') { if (blank(data[field])) break; continue; }
        if (!rule[0](data[field], data)) { errors[field] = rule[1]; break; }
      }
    });
    return errors;
  }
  var required = function (msg) { return [function (v) { return !blank(v); }, msg]; };
  var max = function (n, msg) { return [function (v) { return String(v).length <= n; }, msg]; };
  var regex = function (re, msg) { return [function (v) { return re.test(String(v)); }, msg]; };
  var unique = function (table, field, ignoreId, msg) {
    return [function (v) {
      return !state[table].some(function (r) { return String(r[field]).toLowerCase() === String(v).toLowerCase() && r.id !== Number(ignoreId); });
    }, msg];
  };
  var oneOf = function (values, msg) { return [function (v) { return values.indexOf(String(v)) !== -1; }, msg]; };

  var BOOLEANS = ['pa', 'read', 'admiss', 'autiss', 'recfr', 'perio'];

  var validate = {
    alumne: function (input, id) {
      var data = {
        dni: String(input.dni || '').trim().toUpperCase(),
        nom: String(input.nom || '').trim(),
        cognoms: String(input.cognoms || '').trim(),
        nass: String(input.nass || '').replace(/\s+/g, '').toUpperCase(),
      };
      BOOLEANS.forEach(function (b) { data[b] = !!input[b]; });
      var errors = run({
        dni: [required('El DNI és obligatori.'), max(9, 'El DNI no pot tenir més de 9 caràcters.'),
          regex(/^\d{7,8}[A-Z]$/, 'El DNI ha de tenir el format espanyol vàlid (ex: 12345678A).'),
          unique('alumnes', 'dni', id, 'Ja existeix un alumne registrat amb aquest DNI.')],
        nom: [required('El nom és obligatori.'), max(100, 'El nom no pot superar els 100 caràcters.')],
        cognoms: [required('Els cognoms són obligatoris.'), max(150, 'Els cognoms no poden superar els 150 caràcters.')],
        nass: [required("El Número d'Afiliació a la Seguretat Social és obligatori."), max(15, 'El NASS no pot tenir més de 15 caràcters.'),
          regex(/^\d{10,12}$/, 'El NASS ha de tenir format numèric vàlid (ex: 081234567800).'),
          unique('alumnes', 'nass', id, 'Ja existeix un alumne registrat amb aquest NASS.')],
      }, data);
      return { data: data, errors: errors };
    },

    acord: function (input) {
      var curs = String(input.curs_academic || '').trim();
      var m = /^(\d{4})\/(\d{4})$/.exec(curs);
      if (m) curs = m[1] + '-' + m[2];
      var data = {
        alumne_id: input.alumne_id ? Number(input.alumne_id) : '',
        cicle_id: input.cicle_id ? Number(input.cicle_id) : '',
        data_ini: input.data_ini || '',
        data_fi: input.data_fi || '',
        qualificacio: input.qualificacio || '',
        curs_academic: curs,
      };
      var errors = run({
        alumne_id: [required('Cal seleccionar un alumne.'), [function (v) { return !!db.find('alumnes', v); }, "L'alumne seleccionat no existeix."]],
        cicle_id: [required('Cal seleccionar un cicle formatiu.'), [function (v) { return !!db.find('cicles', v); }, 'El cicle seleccionat no existeix.']],
        data_ini: [required("La data d'inici de les pràctiques és obligatòria."), [isDate, "La data d'inici no té un format vàlid."]],
        data_fi: [required('La data de fi de les pràctiques és obligatòria.'), [isDate, 'La data de fi no té un format vàlid.'],
          [function (v, d) { return !isDate(d.data_ini) || v > d.data_ini; }, "La data de fi ha de ser posterior a la data d'inici."]],
        qualificacio: [required('Cal indicar qui abona les pràctiques (EMPRESA o CENTRE).'), oneOf(['EMPRESA', 'CENTRE'], 'El valor de la qualificació ha de ser EMPRESA o CENTRE.')],
        curs_academic: [required('El curs acadèmic és obligatori.'),
          regex(/^\d{4}-\d{4}$/, 'El curs acadèmic ha de tenir el format YYYY-YYYY (ex: 2024-2025).'),
          [function (v) { var p = v.split('-'); return Number(p[1]) === Number(p[0]) + 1; }, 'El curs acadèmic ha de tenir anys consecutius (ex: 2024-2025).']],
      }, data);
      return { data: data, errors: errors };
    },

    cicle: function (input, id) {
      var data = {
        codi_cicle: String(input.codi_cicle || '').trim().toUpperCase(),
        nom_cicle: String(input.nom_cicle || '').trim(),
        curs: String(input.curs || ''),
        grup: String(input.grup || '').trim().toUpperCase(),
        torn: String(input.torn || '').trim().toUpperCase(),
        hores_estada: input.hores_estada,
      };
      var errors = run({
        codi_cicle: [required('El codi del cicle és obligatori.'), max(10, 'El codi del cicle no pot superar els 10 caràcters.'),
          regex(/^[A-Za-z0-9]+$/, 'El codi del cicle només pot contenir lletres i números.'),
          unique('cicles', 'codi_cicle', id, 'Ja existeix un cicle amb aquest codi.')],
        nom_cicle: [required('El nom del cicle és obligatori.'), max(150, 'El nom del cicle no pot superar els 150 caràcters.')],
        curs: [required('El curs (1r o 2n) és obligatori.'), oneOf(['1', '2'], 'El curs ha de ser 1 o 2.')],
        grup: [required('El grup és obligatori.'), oneOf(['A', 'B', 'C', 'D'], 'El grup ha de ser A, B, C o D.')],
        torn: [required('El torn (matí o tarda) és obligatori.'), oneOf(['MAT', 'TARDA'], 'El torn ha de ser MAT o TARDA.')],
        hores_estada: [required("Les hores d'estada són obligatòries."), [isInt, "Les hores d'estada han de ser un número enter."],
          [function (v) { return Number(v) >= 1; }, "Les hores d'estada han de ser com a mínim 1."],
          [function (v) { return Number(v) <= 1000; }, "Les hores d'estada no poden superar les 1.000."]],
      }, data);
      if (!errors.hores_estada) data.hores_estada = Number(data.hores_estada);
      return { data: data, errors: errors };
    },

    sessio: function (input, acordId, sessioId) {
      var data = { mes: input.mes, any: input.any, dies: input.dies };
      var errors = run({
        mes: [required('El mes de la sessió és obligatori.'),
          [function (v) { return isInt(v) && v >= 1 && v <= 12; }, 'El mes ha de ser entre 1 (Gener) i 12 (Desembre).']],
        any: [required("L'any de la sessió és obligatori."), [isInt, "L'any ha de ser un número enter."],
          [function (v) { return Number(v) >= 2000; }, "L'any no pot ser inferior a 2000."],
          [function (v) { return Number(v) <= 2100; }, "L'any no pot ser superior a 2100."],
          [function (v, d) {
            return !state.sessions.some(function (s) {
              return s.acord_id === Number(acordId) && s.mes === Number(d.mes) && s.any === Number(v) && s.id !== Number(sessioId);
            });
          }, 'Ja existeix una sessió per aquest acord, mes i any.']],
        dies: [required('Cal indicar els dies treballats.'), [isInt, 'Els dies treballats han de ser un número enter.'],
          [function (v) { return Number(v) >= 0; }, 'Els dies treballats no poden ser negatius.'],
          [function (v) { return Number(v) <= 31; }, 'Els dies treballats no poden superar 31.']],
      }, data);
      if (!Object.keys(errors).length) data = { mes: Number(data.mes), any: Number(data.any), dies: Number(data.dies) };
      return { data: data, errors: errors };
    },

    user: function (input, id) {
      var data = {
        name: String(input.name || '').trim(),
        email: String(input.email || '').trim().toLowerCase(),
        telefon: String(input.telefon || '').trim() || null,
        rol: String(input.rol || '').trim().toUpperCase(),
        ob_gue: String(input.ob_gue || '').trim() || null,
        password: input.password || '',
        password_confirmation: input.password_confirmation || '',
      };
      var rules = {
        name: [required('El nom complet és obligatori.'), max(100, 'El nom no pot superar els 100 caràcters.')],
        email: [required('El correu electrònic és obligatori.'),
          regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'El format del correu electrònic no és vàlid.'),
          max(150, 'El correu no pot superar els 150 caràcters.'),
          unique('users', 'email', id, 'Ja existeix un usuari amb aquest correu electrònic.')],
        password: [id ? 'optional' : required('La contrasenya és obligatòria.'),
          [function (v) { return v.length >= 8; }, 'La contrasenya ha de tenir com a mínim 8 caràcters.'],
          [function (v) { return /[A-Za-z]/.test(v); }, 'La contrasenya ha de contenir almenys una lletra.'],
          [function (v) { return /\d/.test(v); }, 'La contrasenya ha de contenir almenys un número.'],
          [function (v, d) { return v === d.password_confirmation; }, 'La confirmació de la contrasenya no coincideix.']],
        telefon: ['optional', max(20, 'El telèfon no pot superar els 20 caràcters.'),
          regex(/^[+\d\s\-().]{6,20}$/, 'El format del telèfon no és vàlid.')],
        rol: [required("Cal assignar un rol a l'usuari."), oneOf(['ADMIN', 'AUX_ADMIN', 'TODO'], 'El rol ha de ser ADMIN, AUX_ADMIN o TODO.')],
        ob_gue: ['optional', max(500, 'Les observacions no poden superar els 500 caràcters.')],
      };
      var errors = run(rules, data);
      // La contrasenya no es guarda: a la demo no hi ha cap inici de sessió de veritat.
      delete data.password;
      delete data.password_confirmation;
      return { data: data, errors: errors };
    },
  };

  /* ================== SESSIÓ ================== */

  // Qualsevol correu i contrasenya entren com a administradora de la demo.
  var auth = {
    login: function () { try { sessionStorage.setItem(USER_KEY, '1'); } catch (e) { /* res */ } },
    logout: function () { try { sessionStorage.removeItem(USER_KEY); } catch (e) { /* res */ } },
    check: function () { try { return sessionStorage.getItem(USER_KEY) === '1'; } catch (e) { return true; } },
    user: function () { return db.find('users', 1) || state.users[0]; },
  };

  window.FCT = { db: db, model: model, validate: validate, auth: auth, BOOLEANS: BOOLEANS };
})();
