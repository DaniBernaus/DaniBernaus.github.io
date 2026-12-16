/* ============================================================================
   MOCK-DATA.JS — Datos y "API" falsa para la demo estática de Centre Villar
   ============================================================================
   Este fichero se carga en TODAS las páginas de la demo (antes que el resto
   de scripts). Expone dos globales:

     window.MOCK       -> dataset + helpers (recursos, franjas, profesor demo,
                           reservas, averías, perfil...)
     window.mockFetch   -> sustituto de `fetch()` que entiende las mismas URLs
                           que la app real (/api/..., /reservations, etc.) y
                           devuelve una Promise con la misma forma que
                           `fetch()` ({ ok, status, json() }), pero leyendo y
                           mutando `window.MOCK.state` en memoria en vez de
                           llamar a un backend real.

   ----------------------------------------------------------------------
   IDs / NOMBRES ESTABLES (para que la fase 2 -panel admin- reutilice el
   mismo dataset y las mismas referencias narrativas):

     - Profesora demo (usuario "logueado"):  MOCK.TEACHER.id === 101
       Marta Soler <marta.soler@example.com>
     - Otros profesores (aparecen en "Todas las reservas"):
         102 -> Jordi Puig  <jordi.puig@example.com>
         103 -> Laura Vidal <laura.vidal@example.com>
     - Recursos (materiales + espacios): MOCK.RESOURCES, ids 1-14 fijos.
         1-10 = material (cámaras, audio, iluminación, trípodes, edición)
         11-14 = espacios (Plató 1, Plató 2 croma, Sala de edición, Auditorio)
     - Franjas horarias: MOCK.TIME_SLOTS, ids 1-7 fijos (08:00 a 18:00).
     - Reservas semilla: MOCK.state.reservations, ids 1-9 fijos
         (1,2,3,4,5,6 pertenecen a la profesora demo 101; 7,8,9 a otros
         profesores, para poblar "Todas las reservas").
     - Avería semilla abierta: MOCK.state.averias, id 1, sobre el recurso 10
       (MacBook Pro edición) — sirve para mostrar el punto rojo de incidencia
       en el listado de recursos.

   El estado mutable (reservas nuevas, cambios de estado, averías nuevas,
   datos de perfil) se guarda en sessionStorage (clave "villarDemoState_v1")
   para que sobreviva a la navegación normal entre páginas .html (login ->
   profesor -> listado -> mis reservas), ya que cada página es una recarga
   completa del documento. sessionStorage se vacía solo al cerrar la pestaña/
   navegador, así que sigue siendo "no persistente" en el sentido de una app
   real (no hay backend, no hay base de datos) pero permite que el flujo de
   reserva se sienta completo de principio a fin. Hay un botón "Reiniciar
   datos demo" en el banner superior (ver banner.js) que borra el estado y
   recarga la página con los datos de fábrica.
   ============================================================================ */

(function () {
  "use strict";

  /* ================== UTILIDADES DE FECHA ================== */

  function pad(n) { return String(n).padStart(2, "0"); }

  function fmtDate(d) {
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  function addDays(offset) {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    return fmtDate(d);
  }

  function todayStr() { return addDays(0); }

  function isPastEnd(date, endTimeHHMMSS) {
    // Compara date + endTime con "ahora"
    const [h, m, s] = (endTimeHHMMSS || "00:00:00").split(":").map(Number);
    const [y, mo, da] = (date || todayStr()).split("-").map(Number);
    const end = new Date(y, (mo || 1) - 1, da || 1, h || 0, m || 0, s || 0);
    return new Date() > end;
  }

  /* ================== DATOS ESTÁTICOS ================== */

  const TEACHER = {
    id: 101,
    nom: "Marta Soler",
    email: "marta.soler@example.com",
    rol: "profe",
  };

  const OTHER_PROFESORES = [
    { id: 102, nom: "Jordi Puig", email: "jordi.puig@example.com" },
    { id: 103, nom: "Laura Vidal", email: "laura.vidal@example.com" },
  ];

  const RESOURCES = [
    { id: 1, name: "Cámara Canon EOS 90D", familia: "Cámaras", type: "material", total_units: 3,
      descripcion: "Cámara réflex APS-C, ideal para rodajes de iniciación.", ubicacion: "Armario A1", imagen: "" },
    { id: 2, name: "Cámara Sony A7 III", familia: "Cámaras", type: "material", total_units: 2,
      descripcion: "Cámara full-frame para proyectos audiovisuales avanzados.", ubicacion: "Armario A1", imagen: "" },
    { id: 3, name: "Micrófono Rode NTG3", familia: "Audio", type: "material", total_units: 4,
      descripcion: "Micrófono de cañón para grabación de exteriores.", ubicacion: "Armario A2", imagen: "" },
    { id: 4, name: "Micrófono de solapa inalámbrico", familia: "Audio", type: "material", total_units: 6,
      descripcion: "Pack emisor + receptor, ideal para entrevistas.", ubicacion: "Armario A2", imagen: "" },
    { id: 5, name: "Trípode Manfrotto", familia: "Trípodes y soportes", type: "material", total_units: 5,
      descripcion: "Trípode de vídeo con cabezal fluido.", ubicacion: "Armario A3", imagen: "" },
    { id: 6, name: "Estabilizador Gimbal DJI Ronin", familia: "Trípodes y soportes", type: "material", total_units: 2,
      descripcion: "Estabilizador de 3 ejes para cámaras mirrorless.", ubicacion: "Armario A3", imagen: "" },
    { id: 7, name: "Foco LED Aputure 120D", familia: "Iluminación", type: "material", total_units: 4,
      descripcion: "Foco LED de alta potencia con control por app.", ubicacion: "Armario A4", imagen: "" },
    { id: 8, name: "Panel de luz LED portátil", familia: "Iluminación", type: "material", total_units: 6,
      descripcion: "Panel regulable, ideal para entrevistas y planos cortos.", ubicacion: "Armario A4", imagen: "" },
    { id: 9, name: "Mesa de mezclas de audio", familia: "Audio", type: "material", total_units: 2,
      descripcion: "Mezclador de 8 canales para grabación en directo.", ubicacion: "Armario A2", imagen: "" },
    { id: 10, name: "MacBook Pro edición", familia: "Equipos de edición", type: "material", total_units: 3,
      descripcion: "Portátil para montaje con Premiere / DaVinci Resolve.", ubicacion: "Armario A5", imagen: "" },
    { id: 11, name: "Plató 1", familia: "Espacios", type: "space", total_units: 1,
      descripcion: "Plató principal con fondo infinito.", ubicacion: "Planta baja", imagen: "" },
    { id: 12, name: "Plató 2 (croma)", familia: "Espacios", type: "space", total_units: 1,
      descripcion: "Plató con croma verde para efectos y postproducción.", ubicacion: "Planta baja", imagen: "" },
    { id: 13, name: "Sala de edición", familia: "Espacios", type: "space", total_units: 1,
      descripcion: "Sala con estaciones de montaje para trabajo en grupo.", ubicacion: "1ª planta", imagen: "" },
    { id: 14, name: "Auditorio", familia: "Espacios", type: "space", total_units: 1,
      descripcion: "Espacio para grabaciones y eventos con público.", ubicacion: "Edificio B", imagen: "" },
  ];

  const TIME_SLOTS = [
    { id: 1, start_time: "08:00:00", end_time: "09:00:00" },
    { id: 2, start_time: "09:00:00", end_time: "10:00:00" },
    { id: 3, start_time: "10:00:00", end_time: "11:00:00" },
    { id: 4, start_time: "11:30:00", end_time: "12:30:00" },
    { id: 5, start_time: "12:30:00", end_time: "13:30:00" },
    { id: 6, start_time: "13:30:00", end_time: "14:30:00" },
    { id: 7, start_time: "16:00:00", end_time: "18:00:00" },
  ];

  /* ================== DATOS SEMILLA (mutables) ================== */

  function seedReservations() {
    return [
      { id: 1, user_id: 101, date: addDays(2), time_slot_id: 2, status: "activa",
        grupo: "2DAW", asignatura: "Producción audiovisual", profesor_responsable: "Marta Soler",
        comentario: "Rodaje entrevista proyecto final", return_defectuoso: false, return_comentario: null,
        items: [{ resource_id: 1, quantity: 1 }, { resource_id: 5, quantity: 1 }] },

      { id: 2, user_id: 101, date: addDays(5), time_slot_id: 7, status: "activa",
        grupo: "1SMX", asignatura: "Realización de proyectos audiovisuales", profesor_responsable: null,
        comentario: null, return_defectuoso: false, return_comentario: null,
        items: [{ resource_id: 11, quantity: 1 }, { resource_id: 7, quantity: 2 }] },

      { id: 3, user_id: 101, date: addDays(-1), time_slot_id: 3, status: "pendiente_devolucion",
        grupo: "2SMX", asignatura: "Sonido", profesor_responsable: "Marta Soler",
        comentario: null, return_defectuoso: false, return_comentario: null,
        items: [{ resource_id: 3, quantity: 2 }, { resource_id: 9, quantity: 1 }] },

      { id: 4, user_id: 101, date: addDays(-4), time_slot_id: 1, status: "finalizada",
        grupo: "1DAW", asignatura: null, profesor_responsable: null,
        comentario: null, return_defectuoso: false, return_comentario: null,
        items: [{ resource_id: 2, quantity: 1 }, { resource_id: 6, quantity: 1 }] },

      { id: 5, user_id: 101, date: addDays(-7), time_slot_id: 5, status: "finalizada",
        grupo: "2DAW", asignatura: "Producción audiovisual", profesor_responsable: "Marta Soler",
        comentario: "Edición del proyecto trimestral", return_defectuoso: true,
        return_comentario: "Pantalla con píxeles muertos",
        items: [{ resource_id: 10, quantity: 2 }] },

      { id: 6, user_id: 101, date: addDays(1), time_slot_id: 4, status: "activa",
        grupo: "1DAW", asignatura: null, profesor_responsable: null,
        comentario: "Grabación podcast alumnos", return_defectuoso: false, return_comentario: null,
        items: [{ resource_id: 4, quantity: 3 }, { resource_id: 8, quantity: 2 }] },

      { id: 7, user_id: 102, date: addDays(3), time_slot_id: 2, status: "activa",
        grupo: null, asignatura: null, profesor_responsable: null,
        comentario: "Rodaje cortometraje", return_defectuoso: false, return_comentario: null,
        items: [{ resource_id: 2, quantity: 1 }] },

      { id: 8, user_id: 103, date: addDays(1), time_slot_id: 7, status: "activa",
        grupo: "Extraescolar teatro", asignatura: null, profesor_responsable: null,
        comentario: null, return_defectuoso: false, return_comentario: null,
        items: [{ resource_id: 14, quantity: 1 }, { resource_id: 7, quantity: 2 }] },

      { id: 9, user_id: 102, date: addDays(0), time_slot_id: 6, status: "activa",
        grupo: null, asignatura: null, profesor_responsable: null,
        comentario: null, return_defectuoso: false, return_comentario: null,
        items: [{ resource_id: 13, quantity: 1 }] },
    ];
  }

  function seedAverias() {
    return [
      { id: 1, resource_id: 10, estado: "gestion", comentario: "Pantalla con píxeles muertos", created_at: addDays(-7), reporter_id: 101 },
      { id: 2, resource_id: 3, estado: "arreglado", comentario: "Cable de audio dañado.", created_at: addDays(-15), reporter_id: 102, comentario_admin: "Pieza sustituida por el técnico." },
      { id: 3, resource_id: 7, estado: "gestion", comentario: "El foco no enciende.", created_at: addDays(-3), reporter_id: 103 },
      { id: 4, resource_id: 1, estado: "eliminado", comentario: "Objetivo roto, no se puede reparar.", created_at: addDays(-20), reporter_id: 101, comentario_admin: "Material dado de baja del inventario." },
    ];
  }

  function seedProfile() {
    return { nom: TEACHER.nom, correo_notificaciones: null };
  }

  // Usuario admin de la demo (para la vista /admin/usuarios.html — fase 2).
  const ADMIN_USER = { id: 201, nom: "Elena Ferrer", email: "elena.ferrer@example.com", rol: "admin" };

  function seedUsers() {
    return [
      { id: TEACHER.id, nom: TEACHER.nom, email: TEACHER.email, rol: "profe", activo: true },
      ...OTHER_PROFESORES.map((p) => ({ id: p.id, nom: p.nom, email: p.email, rol: "profe", activo: true })),
      { id: ADMIN_USER.id, nom: ADMIN_USER.nom, email: ADMIN_USER.email, rol: "admin", activo: true },
    ];
  }

  /* ================== PERSISTENCIA (sessionStorage) ================== */

  const STORAGE_KEY = "villarDemoState_v1";

  function loadState() {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) { /* ignora storage no disponible (modo file:// muy restringido, etc.) */ }
    return null;
  }

  function freshState() {
    return {
      reservations: seedReservations(),
      averias: seedAverias(),
      profile: seedProfile(),
      // ---- Estado admin (fase 2) ----
      users: seedUsers(),
      resourceOverrides: {},   // { [resourceId]: { active?, name?, familia?, ubicacion?, descripcion?, total_units? } }
      customResources: [],     // recursos (materiales/espacios) creados desde el panel admin
      deletedResourceIds: [],  // recursos eliminados desde el panel admin
    };
  }

  const state = loadState() || freshState();

  // Normaliza estados cargados de una sesión anterior (por si faltan los
  // campos admin porque se guardaron antes de la fase 2, o por si están
  // corruptos): rellena con valores de fábrica sin perder lo demás.
  if (!Array.isArray(state.users)) state.users = seedUsers();
  if (!state.resourceOverrides || typeof state.resourceOverrides !== "object") state.resourceOverrides = {};
  if (!Array.isArray(state.customResources)) state.customResources = [];
  if (!Array.isArray(state.deletedResourceIds)) state.deletedResourceIds = [];

  function persist() {
    try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { /* noop */ }
  }
  persist();

  /* ================== HELPERS DE DOMINIO ================== */

  // Catálogo de recursos "vivo": RESOURCES (base, 14 fijos) + recursos
  // creados desde el panel admin (state.customResources), aplicando las
  // ediciones (state.resourceOverrides) y quitando los eliminados
  // (state.deletedResourceIds). Esto es lo que hace que pausar/editar/
  // eliminar un recurso desde el admin se refleje también en el flujo de
  // reserva del profesor (disponibilidad, listado, reporte de avería).
  function allResources() {
    const overrides = state.resourceOverrides || {};
    const deleted = state.deletedResourceIds || [];
    return [...RESOURCES, ...(state.customResources || [])]
      .filter((r) => !deleted.includes(r.id))
      .map((r) => ({ ...r, active: r.active !== undefined ? r.active : true, ...(overrides[r.id] || {}) }));
  }

  function nextResourceId() {
    const ids = [...RESOURCES, ...(state.customResources || [])].map((r) => r.id);
    return ids.reduce((m, id) => Math.max(m, id), 0) + 1;
  }

  function setResourceOverride(id, patch) {
    id = Number(id);
    const custom = (state.customResources || []).find((r) => r.id === id);
    if (custom) {
      Object.assign(custom, patch);
    } else {
      state.resourceOverrides[id] = { ...(state.resourceOverrides[id] || {}), ...patch };
    }
  }

  function findResource(id) {
    return allResources().find((r) => r.id === Number(id));
  }

  function findSlot(id) {
    return TIME_SLOTS.find((s) => s.id === Number(id));
  }

  function slotLabel(id) {
    const s = findSlot(id);
    if (!s) return `Franja ${id}`;
    return `${s.start_time.slice(0, 5)} - ${s.end_time.slice(0, 5)}`;
  }

  function nextReservationId() {
    return state.reservations.reduce((m, r) => Math.max(m, r.id), 0) + 1;
  }

  function nextAveriaId() {
    return state.averias.reduce((m, a) => Math.max(m, a.id), 0) + 1;
  }

  // Cantidad de un recurso reservada en (date, slotId) por reservas ACTIVAS
  // (misma regla que la app real: solo status === 'activa' bloquea stock).
  function reservedQty(resourceId, date, slotId, excludeReservationId) {
    resourceId = Number(resourceId);
    slotId = Number(slotId);
    return state.reservations
      .filter((r) => r.status === "activa" && r.date === date && r.time_slot_id === slotId &&
        r.id !== excludeReservationId)
      .reduce((sum, r) => {
        const item = r.items.find((i) => i.resource_id === resourceId);
        return sum + (item ? item.quantity : 0);
      }, 0);
  }

  function userName(userId) {
    if (userId === TEACHER.id) return TEACHER.nom;
    const p = OTHER_PROFESORES.find((p) => p.id === userId);
    return p ? p.nom : "Profesor/a";
  }

  function userEmail(userId) {
    if (userId === TEACHER.id) return TEACHER.email;
    const p = OTHER_PROFESORES.find((p) => p.id === userId);
    return p ? p.email : "";
  }

  // Transición automática activa -> pendiente_devolucion cuando ya pasó la hora
  // de fin (igual que MyReservationsController / AllReservationsController).
  function autoExpireReservations() {
    let changed = false;
    state.reservations.forEach((r) => {
      if (r.status === "activa") {
        const slot = findSlot(r.time_slot_id);
        if (slot && isPastEnd(r.date, slot.end_time)) {
          r.status = "pendiente_devolucion";
          changed = true;
        }
      }
    });
    if (changed) persist();
  }

  function withNames(items) {
    return (items || []).map((i) => {
      const res = findResource(i.resource_id);
      return {
        resource_id: i.resource_id,
        quantity: i.quantity,
        name: res ? res.name : `Recurso ${i.resource_id}`,
        type: res ? res.type : "material",
      };
    });
  }

  /* ================== RESPUESTAS FETCH-LIKE ================== */

  function jsonResponse(status, data) {
    return Promise.resolve({
      ok: status >= 200 && status < 300,
      status,
      json: () => Promise.resolve(data),
    });
  }

  /* ================== HANDLERS ================== */

  function handleAvailability(params) {
    const date = params.get("date") || todayStr();
    const resourceIdRaw = params.get("resource_id");
    const resourceId = resourceIdRaw ? Number(resourceIdRaw) : null;

    const slots = TIME_SLOTS.map((ts) => {
      if (resourceId) {
        const res = findResource(resourceId);
        const total = res && res.active ? res.total_units : 0;
        const remaining = Math.max(total - reservedQty(resourceId, date, ts.id), 0);
        return {
          slot_id: ts.id,
          start_time: ts.start_time,
          end_time: ts.end_time,
          resources_available: remaining === 0 ? 0 : 1,
          remaining_units: remaining,
          disabled: remaining === 0,
        };
      }
      let availableResources = 0;
      let totalRemainingUnits = 0;
      allResources().filter((r) => r.active).forEach((r) => {
        const remaining = Math.max(r.total_units - reservedQty(r.id, date, ts.id), 0);
        totalRemainingUnits += remaining;
        if (remaining > 0) availableResources++;
      });
      return {
        slot_id: ts.id,
        start_time: ts.start_time,
        end_time: ts.end_time,
        resources_available: availableResources,
        remaining_units: totalRemainingUnits,
        disabled: availableResources === 0,
      };
    });

    return jsonResponse(200, { date, slots });
  }

  function handleListadoData(params) {
    const date = params.get("date") || todayStr();
    const slotsParam = params.get("slots") || "";
    const slotIds = slotsParam.split(",").map((s) => parseInt(s, 10)).filter((n) => !Number.isNaN(n));

    const slots = TIME_SLOTS
      .filter((s) => slotIds.includes(s.id))
      .sort((a, b) => a.start_time.localeCompare(b.start_time))
      .map((s) => ({ slot_id: s.id, start_time: s.start_time, end_time: s.end_time }));

    const resourcesBySlot = {};
    slotIds.forEach((slotId) => {
      resourcesBySlot[String(slotId)] = allResources().filter((r) => r.active).map((r) => {
        const remaining = Math.max(r.total_units - reservedQty(r.id, date, slotId), 0);
        const defectuoso = state.averias.some((a) => a.resource_id === r.id && a.estado === "gestion");
        return {
          id: r.id,
          name: r.name,
          familia: r.familia,
          descripcion: r.descripcion,
          ubicacion: r.ubicacion,
          imagen: r.imagen,
          type: r.type,
          remaining,
          last_return_defectuoso: defectuoso,
          last_return_status: defectuoso ? "con_incidencia" : "sin_incidencias",
        };
      });
    });

    return jsonResponse(200, { date, slots, resourcesBySlot });
  }

  function handleCreateReservation(body) {
    const date = body.date;
    const slots = Array.isArray(body.slots) ? body.slots : [];

    if (!date || !slots.length) {
      return jsonResponse(422, { ok: false, message: "Faltan datos de la reserva." });
    }

    // Validar stock para todos los items antes de crear nada
    for (const slot of slots) {
      for (const item of (slot.items || [])) {
        const res = findResource(item.resource_id);
        const total = res ? res.total_units : 0;
        const remaining = total - reservedQty(item.resource_id, date, slot.slot_id);
        if (item.quantity > remaining) {
          return jsonResponse(422, { ok: false, message: `Stock insuficiente. Quedan ${Math.max(remaining, 0)}.` });
        }
      }
    }

    const extraFields = {
      grupo: body.grupo || null,
      asignatura: body.asignatura || null,
      profesor_responsable: body.profesor_responsable || null,
      comentario: body.comentario || null,
    };

    const created = [];
    slots.forEach((slot) => {
      const id = nextReservationId();
      const reservation = {
        id,
        user_id: TEACHER.id,
        date,
        time_slot_id: slot.slot_id,
        status: "activa",
        return_defectuoso: false,
        return_comentario: null,
        items: (slot.items || []).map((i) => ({ resource_id: i.resource_id, quantity: i.quantity })),
        ...extraFields,
      };
      state.reservations.push(reservation);
      created.push({ reservation_id: id, time_slot_id: slot.slot_id, items: slot.items });
    });

    persist();
    return jsonResponse(201, { ok: true, message: "Reserva creada correctamente.", reservations: created });
  }

  function handleMyReservations() {
    autoExpireReservations();
    const rows = state.reservations
      .filter((r) => r.user_id === TEACHER.id)
      .slice()
      .sort((a, b) => (a.date + slotLabel(a.time_slot_id)).localeCompare(b.date + slotLabel(b.time_slot_id)))
      .map((r) => {
        const slot = findSlot(r.time_slot_id);
        return {
          id: r.id,
          date: r.date,
          start_time: slot ? slot.start_time : "00:00:00",
          end_time: slot ? slot.end_time : "00:00:00",
          status: r.status,
          grupo: r.grupo,
          asignatura: r.asignatura,
          profesor_responsable: r.profesor_responsable,
          comentario: r.comentario,
          items: withNames(r.items),
        };
      });
    return jsonResponse(200, rows);
  }

  function handleAllReservations() {
    autoExpireReservations();
    const rows = state.reservations
      .slice()
      .sort((a, b) => (a.date + slotLabel(a.time_slot_id)).localeCompare(b.date + slotLabel(b.time_slot_id)))
      .map((r) => {
        const slot = findSlot(r.time_slot_id);
        const contact = userEmail(r.user_id);
        return {
          id: r.id,
          date: r.date,
          start_time: slot ? slot.start_time : "00:00:00",
          end_time: slot ? slot.end_time : "00:00:00",
          user: userName(r.user_id),
          user_email: contact,
          contact_email: contact,
          mailto: "mailto:" + contact,
          grupo: r.grupo,
          asignatura: r.asignatura,
          profesor_responsable: r.profesor_responsable,
          comentario: r.comentario,
          status: r.status,
          items: withNames(r.items),
        };
      });
    return jsonResponse(200, rows);
  }

  function handleShow(id) {
    const rid = Number(id);
    const r = state.reservations.find((x) => x.id === rid && x.user_id === TEACHER.id);
    if (!r) return jsonResponse(404, { ok: false });
    return jsonResponse(200, {
      ok: true,
      reservation: {
        id: r.id,
        date: r.date,
        time_slot_id: r.time_slot_id,
        status: r.status,
        return_defectuoso: r.return_defectuoso,
        return_comentario: r.return_comentario,
        grupo: r.grupo,
        asignatura: r.asignatura,
        profesor_responsable: r.profesor_responsable,
        comentario: r.comentario,
        items: withNames(r.items),
      },
    });
  }

  function handleUpdateItems(id, body) {
    const rid = Number(id);
    const r = state.reservations.find((x) => x.id === rid && x.user_id === TEACHER.id);
    if (!r) return jsonResponse(404, { ok: false });
    if (r.status !== "activa") {
      return jsonResponse(400, { ok: false, message: "Solo reservas activas pueden modificarse." });
    }
    const items = Array.isArray(body.items) ? body.items : [];
    if (!items.length) {
      return jsonResponse(422, { ok: false, message: "La reserva debe tener al menos 1 recurso." });
    }

    for (const item of items) {
      const res = findResource(item.resource_id);
      const total = res ? res.total_units : 0;
      const remaining = total - reservedQty(item.resource_id, r.date, r.time_slot_id, r.id);
      if (item.quantity > remaining) {
        return jsonResponse(422, {
          ok: false,
          message: `Stock insuficiente para "${res ? res.name : item.resource_id}". Quedan ${Math.max(remaining, 0)}.`,
        });
      }
    }

    r.items = items.map((i) => ({ resource_id: i.resource_id, quantity: i.quantity }));
    persist();
    return jsonResponse(200, { ok: true, message: "Reserva modificada correctamente." });
  }

  function handleConfirmReturn(id, body) {
    const rid = Number(id);
    const r = state.reservations.find((x) => x.id === rid && x.user_id === TEACHER.id);
    if (!r) return jsonResponse(404, { ok: false });
    if (r.status !== "pendiente_devolucion") {
      return jsonResponse(400, { ok: false, message: "La reserva no está pendiente de devolución." });
    }

    const incident = !!body.incident;
    const incidentResourceIds = Array.isArray(body.incident_resource_ids) ? body.incident_resource_ids.map(Number) : [];

    if (incident && !incidentResourceIds.length) {
      return jsonResponse(422, { ok: false, message: "Selecciona al menos un material con incidencia." });
    }

    r.status = "finalizada";
    r.return_defectuoso = incident;
    r.return_comentario = body.comment || null;

    if (incident) {
      incidentResourceIds.forEach((resourceId) => {
        state.averias.push({
          id: nextAveriaId(),
          resource_id: resourceId,
          estado: "gestion",
          comentario: body.comment || null,
          created_at: todayStr(),
          reporter_id: TEACHER.id,
        });
      });
    }

    persist();
    return jsonResponse(200, { ok: true, message: "Reserva finalizada correctamente." });
  }

  function handleDestroy(id) {
    const rid = Number(id);
    const r = state.reservations.find((x) => x.id === rid && x.user_id === TEACHER.id);
    if (!r) return jsonResponse(404, { ok: false, message: "Reserva no encontrada" });
    if (r.status !== "activa") {
      return jsonResponse(400, { ok: false, message: "Solo reservas activas pueden devolverse." });
    }
    r.status = "pendiente_devolucion";
    persist();
    return jsonResponse(200, { ok: true, message: "Devolución solicitada correctamente." });
  }

  function handleRepeat(id, body) {
    const rid = Number(id);
    const original = state.reservations.find((x) => x.id === rid && x.user_id === TEACHER.id);
    if (!original) return jsonResponse(404, { ok: false, message: "Reserva no encontrada." });

    const newDate = body.date;
    const action = body.action;
    const excludeIds = (Array.isArray(body.exclude_resource_ids) ? body.exclude_resource_ids : []).map(Number);
    const slotId = original.time_slot_id;

    const originalItems = original.items.filter((i) => !excludeIds.includes(i.resource_id));
    if (!originalItems.length) {
      return jsonResponse(422, { ok: false, message: "No hay material disponible para repetir la reserva." });
    }

    const unavailable = [];
    originalItems.forEach((item) => {
      const res = findResource(item.resource_id);
      const total = res ? res.total_units : 0;
      const remaining = total - reservedQty(item.resource_id, newDate, slotId);
      if (item.quantity > remaining) {
        unavailable.push({
          resource_id: item.resource_id,
          name: res ? res.name : `Recurso ${item.resource_id}`,
          requested: item.quantity,
          remaining: Math.max(remaining, 0),
        });
      }
    });

    if (action === "check") {
      return jsonResponse(200, {
        ok: true,
        slot_time: slotLabel(slotId),
        available: unavailable.length === 0,
        unavailable,
        items: withNames(originalItems),
      });
    }

    // action === 'create'
    const unavailableIds = unavailable.map((u) => u.resource_id);
    const itemsToCreate = originalItems.filter((i) => !unavailableIds.includes(i.resource_id));

    if (!itemsToCreate.length) {
      return jsonResponse(422, { ok: false, message: "Ningún material está disponible en la nueva fecha." });
    }

    const newId = nextReservationId();
    state.reservations.push({
      id: newId,
      user_id: TEACHER.id,
      date: newDate,
      time_slot_id: slotId,
      status: "activa",
      return_defectuoso: false,
      return_comentario: null,
      grupo: original.grupo,
      asignatura: original.asignatura,
      profesor_responsable: original.profesor_responsable,
      comentario: original.comentario,
      items: itemsToCreate.map((i) => ({ resource_id: i.resource_id, quantity: i.quantity })),
    });
    persist();

    return jsonResponse(201, { ok: true, message: "Reserva repetida correctamente.", reservation_id: newId });
  }

  function handleAveriaMateriales() {
    const mats = allResources()
      .filter((r) => r.type === "material" && r.active)
      .map((r) => ({ id: r.id, name: r.name, familia: r.familia }))
      .sort((a, b) => a.name.localeCompare(b.name));
    return jsonResponse(200, mats);
  }

  function handleCreateAveria(body) {
    const resourceId = body.resource_id ? Number(body.resource_id) : null;
    const comentario = (body.comentario || "").trim();
    if (!resourceId) return jsonResponse(422, { ok: false, error: "Selecciona el material afectado." });
    if (!comentario) return jsonResponse(422, { ok: false, error: "Describe el problema." });

    state.averias.push({
      id: nextAveriaId(),
      resource_id: resourceId,
      estado: "gestion",
      comentario,
      created_at: todayStr(),
      reporter_id: TEACHER.id,
    });
    persist();
    return jsonResponse(200, { ok: true });
  }

  function handlePerfilUpdate(body) {
    if (typeof body.nom !== "undefined" || typeof body.correo_notificaciones !== "undefined") {
      if (body.nom) state.profile.nom = body.nom;
      state.profile.correo_notificaciones = body.correo_notificaciones || null;
      persist();
      return jsonResponse(200, { ok: true });
    }
    if (typeof body.nueva_contrasenya !== "undefined") {
      if (!body.contrasenya_actual || !body.nueva_contrasenya) {
        return jsonResponse(422, { ok: false, error: "Rellena todos los campos de contraseña." });
      }
      // Demo: no hay contraseña real almacenada, simulamos éxito siempre.
      persist();
      return jsonResponse(200, { ok: true });
    }
    return jsonResponse(422, { ok: false, error: "Solicitud no reconocida." });
  }

  /* ================== ADMIN (fase 2) ================== */

  function nextUserId() {
    return (state.users || []).reduce((m, u) => Math.max(m, u.id), 200) + 1;
  }

  function resourceNameSafe(id) {
    const r = findResource(id);
    return r ? r.name : `Recurso ${id}`;
  }

  // ---- Usuarios ----
  function handleAdminUsuariosList(params) {
    const nom = (params.get("nom") || "").trim().toLowerCase();
    let list = (state.users || []).slice();
    if (nom) list = list.filter((u) => u.nom.toLowerCase().includes(nom));
    list.sort((a, b) => a.id - b.id);
    return jsonResponse(200, { users: list });
  }

  function handleAdminUsuarioCreate(body) {
    const nom = (body.nom || "").trim();
    const email = (body.email || "").trim();
    const rol = body.rol === "admin" ? "admin" : "profe";
    if (!nom || !email) return jsonResponse(422, { ok: false, message: "Nombre y email son obligatorios." });
    const user = { id: nextUserId(), nom, email, rol, activo: true };
    state.users.push(user);
    persist();
    return jsonResponse(201, { ok: true, message: "Usuario creado correctamente.", user });
  }

  function handleAdminUsuarioSetActivo(id, activo) {
    const uid = Number(id);
    const u = (state.users || []).find((x) => x.id === uid);
    if (!u) return jsonResponse(404, { ok: false, message: "Usuario no encontrado." });
    u.activo = activo;
    persist();
    return jsonResponse(200, { ok: true, message: activo ? "Usuario reactivado." : "Usuario pausado." });
  }

  function handleAdminUsuarioDelete(id) {
    const uid = Number(id);
    state.users = (state.users || []).filter((u) => u.id !== uid);
    persist();
    return jsonResponse(200, { ok: true, message: "Usuario eliminado." });
  }

  // ---- Materiales / Espacios (comparten el mismo catálogo de recursos) ----
  function handleAdminResourceList(type, params) {
    const nom = (params.get("nom") || "").trim().toLowerCase();
    let list = allResources().filter((r) => r.type === type);
    if (nom) list = list.filter((r) => r.name.toLowerCase().includes(nom));
    list.sort((a, b) => a.id - b.id);
    if (type === "material") {
      const familias = Array.from(new Set(
        allResources().filter((r) => r.type === "material" && r.familia).map((r) => r.familia)
      )).sort();
      return jsonResponse(200, { materiales: list, familias });
    }
    return jsonResponse(200, { espacios: list });
  }

  function handleAdminResourceCreate(type, body) {
    const nom = (body.nom || "").trim();
    if (!nom) return jsonResponse(422, { ok: false, message: "El nombre es obligatorio." });
    const rawQty = type === "material" ? body.cantidad : body.capacidad;
    const totalUnits = Math.max(parseInt(rawQty, 10) || 1, 1);
    const resource = {
      id: nextResourceId(),
      name: nom,
      familia: type === "material" ? (body.familia || null) : null,
      type,
      total_units: totalUnits,
      descripcion: body.descripcion || "",
      ubicacion: body.ubicacion || "",
      imagen: "",
      active: true,
    };
    state.customResources.push(resource);
    persist();
    return jsonResponse(201, {
      ok: true,
      message: (type === "material" ? "Material" : "Espacio") + " creado correctamente.",
      resource,
    });
  }

  function handleAdminResourceUpdate(id, body) {
    const rid = Number(id);
    const res = findResource(rid);
    if (!res) return jsonResponse(404, { ok: false, message: "No encontrado." });
    const patch = {};
    if (typeof body.nom !== "undefined" && body.nom.trim()) patch.name = body.nom.trim();
    if (typeof body.familia !== "undefined") patch.familia = body.familia || null;
    if (typeof body.descripcion !== "undefined") patch.descripcion = body.descripcion || "";
    if (typeof body.ubicacion !== "undefined") patch.ubicacion = body.ubicacion || "";
    const rawQty = typeof body.cantidad !== "undefined" ? body.cantidad : body.capacidad;
    if (typeof rawQty !== "undefined" && rawQty !== "") {
      const n = parseInt(rawQty, 10);
      if (Number.isFinite(n) && n > 0) patch.total_units = n;
    }
    setResourceOverride(rid, patch);
    persist();
    return jsonResponse(200, { ok: true, message: "Actualizado correctamente." });
  }

  function handleAdminResourceSetActivo(id, activo) {
    const rid = Number(id);
    if (!findResource(rid)) return jsonResponse(404, { ok: false, message: "No encontrado." });
    setResourceOverride(rid, { active: activo });
    persist();
    return jsonResponse(200, { ok: true, message: activo ? "Reactivado correctamente." : "Pausado correctamente." });
  }

  function handleAdminResourceDelete(id) {
    const rid = Number(id);
    if (!state.deletedResourceIds.includes(rid)) state.deletedResourceIds.push(rid);
    persist();
    return jsonResponse(200, { ok: true, message: "Eliminado correctamente." });
  }

  // ---- Reservas (todas, de todos los profesores) ----
  function handleAdminReservasList(params) {
    autoExpireReservations();
    const nom = (params.get("nom") || "").trim().toLowerCase();
    const estado = params.get("estado") || "";
    const desde = params.get("fecha_desde") || "";
    const hasta = params.get("fecha_hasta") || "";
    let list = state.reservations.slice();
    if (nom) list = list.filter((r) => userName(r.user_id).toLowerCase().includes(nom));
    if (estado) list = list.filter((r) => r.status === estado);
    if (desde) list = list.filter((r) => r.date >= desde);
    if (hasta) list = list.filter((r) => r.date <= hasta);
    list.sort((a, b) => (a.date + slotLabel(a.time_slot_id)).localeCompare(b.date + slotLabel(b.time_slot_id)));

    const rows = list.map((r) => {
      const slot = findSlot(r.time_slot_id);
      return {
        id: r.id,
        user: userName(r.user_id),
        date: r.date,
        start_time: slot ? slot.start_time : "00:00:00",
        end_time: slot ? slot.end_time : "00:00:00",
        status: r.status,
        grupo: r.grupo,
        asignatura: r.asignatura,
        items: withNames(r.items),
      };
    });
    return jsonResponse(200, { reservas: rows });
  }

  function handleAdminReservaDelete(id, body) {
    const rid = Number(id);
    const idx = state.reservations.findIndex((r) => r.id === rid);
    if (idx === -1) return jsonResponse(404, { ok: false, message: "Reserva no encontrada." });
    if (!body.motivo || !body.motivo.trim()) {
      return jsonResponse(422, { ok: false, message: "El motivo de la cancelación es obligatorio." });
    }
    state.reservations.splice(idx, 1);
    persist();
    return jsonResponse(200, { ok: true, message: "Reserva eliminada. Email de cancelación enviado (simulado)." });
  }

  function handleAdminReservaConfirmarDevolucion(id) {
    const rid = Number(id);
    const r = state.reservations.find((x) => x.id === rid);
    if (!r) return jsonResponse(404, { ok: false, message: "Reserva no encontrada." });
    if (r.status === "finalizada") return jsonResponse(400, { ok: false, message: "Ya está finalizada." });
    r.status = "finalizada";
    persist();
    return jsonResponse(200, { ok: true, message: "Devolución confirmada correctamente." });
  }

  // ---- Averías de material (vista admin) ----
  function handleAdminAveriasList(params) {
    const material = (params.get("material") || "").trim().toLowerCase();
    const estado = params.get("estado") || "";
    const desde = params.get("fecha_desde") || "";
    const hasta = params.get("fecha_hasta") || "";

    let list = state.averias.map((a) => ({ ...a, materialName: resourceNameSafe(a.resource_id) }));
    if (material) list = list.filter((a) => a.materialName.toLowerCase().includes(material));
    if (estado) list = list.filter((a) => a.estado === estado);
    if (desde) list = list.filter((a) => a.created_at >= desde);
    if (hasta) list = list.filter((a) => a.created_at <= hasta);
    list.sort((a, b) => b.id - a.id);

    const rows = list.map((a) => ({
      id: a.id,
      material: a.materialName,
      resource_id: a.resource_id,
      reporter_nom: a.reporter_id ? userName(a.reporter_id) : null,
      reporter_email: a.reporter_id ? userEmail(a.reporter_id) : null,
      comentario: a.comentario,
      created_at: a.created_at,
      estado: a.estado,
    }));
    return jsonResponse(200, { averias: rows });
  }

  function handleAdminAveriaEstado(id, body) {
    const aid = Number(id);
    const a = state.averias.find((x) => x.id === aid);
    if (!a) return jsonResponse(404, { ok: false, message: "Avería no encontrada." });
    const estado = body.estado;
    if (!["gestion", "arreglado", "eliminado"].includes(estado)) {
      return jsonResponse(422, { ok: false, message: "Estado no válido." });
    }
    a.estado = estado;
    if (body.comentario_admin) a.comentario_admin = body.comentario_admin;
    persist();
    return jsonResponse(200, { ok: true, message: "Estado actualizado. Notificación enviada (simulado)." });
  }

  function handleAdminAveriaDelete(id) {
    const aid = Number(id);
    state.averias = state.averias.filter((a) => a.id !== aid);
    persist();
    return jsonResponse(200, { ok: true, message: "Avería eliminada." });
  }

  // ---- Estadísticas de material ----
  function handleAdminEstadisticas(params) {
    const PAGE_SIZE = 5;
    const page = Math.max(parseInt(params.get("page"), 10) || 1, 1);

    const materials = allResources().filter((r) => r.type === "material");
    const totalMateriales = materials.length;
    const activosMateriales = materials.filter((r) => r.active).length;
    const inactivosMateriales = totalMateriales - activosMateriales;
    const totalUnidades = materials.reduce((s, r) => s + (r.total_units || 0), 0);

    const totalReservas = state.reservations.length;
    const reservasActivas = state.reservations.filter((r) => r.status === "activa").length;

    const totalAverias = state.averias.length;
    const averiasArregladas = state.averias.filter((a) => a.estado === "arreglado").length;
    const averiasPendientes = state.averias.filter((a) => a.estado === "gestion").length;

    function reservasCountFor(resourceId) {
      return state.reservations.filter((r) => r.items.some((i) => i.resource_id === resourceId)).length;
    }
    function averiasFor(resourceId) {
      return state.averias.filter((a) => a.resource_id === resourceId);
    }

    const statsPorMaterialFull = materials
      .map((m) => ({ id: m.id, name: m.name, total_reservas: reservasCountFor(m.id) }))
      .sort((a, b) => b.total_reservas - a.total_reservas);
    const maxReservas = statsPorMaterialFull.length ? statsPorMaterialFull[0].total_reservas : 0;
    const statsPorMaterial = statsPorMaterialFull.slice(0, 5);

    const topAveriasFull = materials
      .map((m) => ({ id: m.id, name: m.name, total: averiasFor(m.id).length }))
      .filter((x) => x.total > 0)
      .sort((a, b) => b.total - a.total);
    const maxAverias = topAveriasFull.length ? topAveriasFull[0].total : 0;
    const topAverias = topAveriasFull.slice(0, 5);

    const materialesConAveriasPendientes = materials.filter((m) => averiasFor(m.id).some((a) => a.estado === "gestion")).length;
    const materialesSinAverias = materials.filter((m) => averiasFor(m.id).length === 0).length;

    const allProfes = [TEACHER, ...OTHER_PROFESORES];
    const statsPorProfesor = allProfes
      .map((p) => ({ id: p.id, nom: p.nom, total_reservas: state.reservations.filter((r) => r.user_id === p.id).length }))
      .sort((a, b) => b.total_reservas - a.total_reservas);

    const grupoMap = new Map();
    state.reservations.forEach((r) => {
      if (!r.grupo) return;
      const key = r.grupo + "|" + (r.asignatura || "");
      const cur = grupoMap.get(key) || { grupo: r.grupo, asignatura: r.asignatura, total: 0 };
      cur.total++;
      grupoMap.set(key, cur);
    });
    const statsPorGrupo = Array.from(grupoMap.values()).sort((a, b) => b.total - a.total);

    const materialesDetallados = materials
      .map((m) => {
        const avs = averiasFor(m.id);
        const arregladas = avs.filter((a) => a.estado === "arreglado").length;
        const pendientes = avs.filter((a) => a.estado === "gestion").length;
        const ultima = avs.length ? avs.map((a) => a.created_at).sort().slice(-1)[0] : null;
        return {
          id: m.id,
          name: m.name,
          total_units: m.total_units,
          active: m.active,
          total_reservas: reservasCountFor(m.id),
          total_averias: avs.length,
          averias_arregladas: arregladas,
          averias_pendientes: pendientes,
          ultima_averia: ultima,
        };
      })
      .sort((a, b) => a.id - b.id);

    const totalPages = Math.max(Math.ceil(materialesDetallados.length / PAGE_SIZE), 1);
    const curPage = Math.min(page, totalPages);
    const materialesPaginados = materialesDetallados.slice((curPage - 1) * PAGE_SIZE, curPage * PAGE_SIZE);

    return jsonResponse(200, {
      totalMateriales, activosMateriales, inactivosMateriales, totalUnidades,
      totalReservas, reservasActivas,
      totalAverias, averiasArregladas, averiasPendientes,
      statsPorMaterial, maxReservas,
      topAverias, maxAverias,
      materialesConAveriasPendientes, materialesSinAverias,
      statsPorProfesor,
      statsPorGrupo,
      materialesDetallados,
      materialesPaginados,
      pagination: { page: curPage, totalPages, total: materialesDetallados.length },
    });
  }

  /* ================== ROUTER ================== */

  async function mockFetch(url, options) {
    options = options || {};
    const method = (options.method || "GET").toUpperCase();
    const [pathnamePart, queryPart] = String(url).split("?");
    const params = new URLSearchParams(queryPart || "");

    let body = {};
    if (options.body) {
      try { body = JSON.parse(options.body); } catch (e) { body = {}; }
    }

    const segs = pathnamePart.replace(/^\/+/, "").split("/").filter(Boolean);
    const norm = segs[0] === "api" ? segs.slice(1) : segs;
    const joined = norm.join("/");

    // Simular latencia de red mínima para que los estados "Cargando..." se vean.
    await new Promise((resolve) => setTimeout(resolve, 120));

    if (method === "GET" && norm[0] === "availability") return handleAvailability(params);
    if (method === "GET" && norm[0] === "listado-data") return handleListadoData(params);
    if (method === "POST" && joined === "reservations") return handleCreateReservation(body);
    if (method === "GET" && joined === "my-reservations") return handleMyReservations();
    if (method === "GET" && joined === "all-reservations") return handleAllReservations();
    if (method === "PUT" && norm[0] === "reservations" && norm[2] === "items") return handleUpdateItems(norm[1], body);
    if ((method === "PUT" || method === "POST") && norm[0] === "reservations" && norm[2] === "confirm-return")
      return handleConfirmReturn(norm[1], body);
    if (method === "POST" && norm[0] === "reservations" && norm[2] === "repeat") return handleRepeat(norm[1], body);
    if (method === "DELETE" && norm[0] === "reservations" && norm.length === 2) return handleDestroy(norm[1]);
    if (method === "GET" && norm[0] === "reservations" && norm.length === 2) return handleShow(norm[1]);
    if (method === "GET" && norm[0] === "averias" && norm[1] === "materiales") return handleAveriaMateriales();
    if (method === "POST" && joined === "averias") return handleCreateAveria(body);
    if (method === "GET" && joined === "profesores") {
      return jsonResponse(200, [TEACHER, ...OTHER_PROFESORES].sort((a, b) => a.nom.localeCompare(b.nom)));
    }
    if (method === "POST" && pathnamePart.indexOf("Profesors/perfil") !== -1) return handlePerfilUpdate(body);

    // ---- ADMIN (fase 2) — segs sin normalizar (no llevan prefijo /api) ----
    if (segs[0] === "Admin") {
      const area = segs[1]; // gestion | averias | estadisticas
      const sub = segs[2];  // usuarios | materiales | espacios | reservas | material

      if (area === "gestion" && sub === "usuarios") {
        if (method === "GET" && segs.length === 3) return handleAdminUsuariosList(params);
        if (method === "POST" && segs.length === 3) return handleAdminUsuarioCreate(body);
        if (method === "POST" && segs[3] === "search") return handleAdminUsuariosList(new URLSearchParams({ nom: body.nom || "" }));
        if (method === "POST" && segs[3] === "pausar") return handleAdminUsuarioSetActivo(segs[4], false);
        if (method === "POST" && segs[3] === "reactivar") return handleAdminUsuarioSetActivo(segs[4], true);
        if (method === "POST" && segs[3] === "eliminar") return handleAdminUsuarioDelete(segs[4]);
      }

      if (area === "gestion" && (sub === "materiales" || sub === "espacios")) {
        const type = sub === "materiales" ? "material" : "space";
        if (method === "GET" && segs.length === 3) return handleAdminResourceList(type, params);
        if (method === "POST" && segs.length === 3) return handleAdminResourceCreate(type, body);
        if (method === "POST" && segs[3] === "search") return handleAdminResourceList(type, new URLSearchParams({ nom: body.nom || "" }));
        if (method === "POST" && segs[3] === "actualizar") return handleAdminResourceUpdate(segs[4], body);
        if (method === "POST" && segs[3] === "pausar") return handleAdminResourceSetActivo(segs[4], false);
        if (method === "POST" && segs[3] === "reactivar") return handleAdminResourceSetActivo(segs[4], true);
        if (method === "POST" && segs[3] === "eliminar") return handleAdminResourceDelete(segs[4]);
      }

      if (area === "gestion" && sub === "reservas") {
        if (method === "GET" && segs.length === 3) return handleAdminReservasList(params);
        if (method === "POST" && segs[3] === "eliminar") return handleAdminReservaDelete(segs[4], body);
        if (method === "POST" && segs[3] === "confirmar-devolucion") return handleAdminReservaConfirmarDevolucion(segs[4]);
      }

      if (area === "averias" && sub === "material") {
        if (method === "GET" && segs.length === 3) return handleAdminAveriasList(params);
        if (method === "POST" && segs[3] === "estado") return handleAdminAveriaEstado(segs[4], body);
        if (method === "POST" && segs[3] === "eliminar") return handleAdminAveriaDelete(segs[4]);
      }

      if (area === "estadisticas" && sub === "material") {
        if (method === "GET" && segs.length === 3) return handleAdminEstadisticas(params);
      }
    }

    return jsonResponse(404, { ok: false, message: "Mock endpoint no encontrado: " + url });
  }

  /* ================== TOAST (sustituye a los alert() de "email enviado") ================== */

  function toast(message, opts) {
    opts = opts || {};
    const el = document.createElement("div");
    el.textContent = message;
    el.style.cssText = [
      "position:fixed", "left:50%", "bottom:28px", "transform:translateX(-50%) translateY(8px)",
      "background:#111827", "color:#fff", "padding:.85rem 1.3rem", "border-radius:12px",
      "font-size:.9rem", "font-weight:600", "box-shadow:0 16px 34px rgba(0,0,0,.28)",
      "z-index:9999", "max-width:min(420px,90vw)", "text-align:center", "opacity:0",
      "transition:opacity .25s ease, transform .25s ease", "font-family:'Inter',system-ui,sans-serif",
    ].join(";");
    document.body.appendChild(el);
    requestAnimationFrame(() => {
      el.style.opacity = "1";
      el.style.transform = "translateX(-50%) translateY(0)";
    });
    const duration = opts.duration || 2600;
    setTimeout(() => {
      el.style.opacity = "0";
      setTimeout(() => el.remove(), 300);
    }, duration);
    return el;
  }

  /* ================== EXPORT ================== */

  window.MOCK = {
    TEACHER,
    OTHER_PROFESORES,
    ADMIN_USER,
    RESOURCES,
    TIME_SLOTS,
    state,
    persist,
    todayStr,
    addDays,
    findResource,
    findSlot,
    slotLabel,
    allResources,
    userName,
    userEmail,
    toast,
    reset() {
      try { sessionStorage.removeItem(STORAGE_KEY); } catch (e) { /* noop */ }
      window.location.reload();
    },
  };

  window.mockFetch = mockFetch;
})();
