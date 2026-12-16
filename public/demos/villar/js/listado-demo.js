/* ============================================================
   LISTADO-DEMO.JS — adaptado de public/js/listado.js.
     - fetch("/listado-data" | "/reservations") -> mockFetch(...)
     - tras confirmar la reserva se muestra un toast "email
       simulado" (en vez de alert()) y se navega a
       misreservas.html para que el flujo se sienta completo
       (login -> profesor -> listado -> mis reservas).
   ============================================================ */

(function () {

  const params    = new URLSearchParams(window.location.search);
  const date      = params.get("date");
  const slots     = params.get("slots");       // "1,3,5"
  const preselect = params.get("preselect")
    ? parseInt(params.get("preselect")) : null;

  const container     = document.getElementById("resourcesContainer");
  const summaryBox    = document.getElementById("summaryBox");
  const btnReserve    = document.getElementById("btnReserve");
  const errorBox      = document.getElementById("errorBox");
  const familiaFilter = document.getElementById("familiaFilter");
  const searchInput   = document.getElementById("resourceSearch");
  const searchCount   = document.getElementById("searchCount");

  const modalResumen      = document.getElementById("modalResumen");
  const resumenContent    = document.getElementById("resumenContent");
  const resumenError      = document.getElementById("resumenError");
  const btnCancelResumen  = document.getElementById("btnCancelResumen");
  const btnConfirmResumen = document.getElementById("btnConfirmResumen");

  const fGrupo      = document.getElementById("fGrupo");
  const fAsignatura = document.getElementById("fAsignatura");
  const fProfesor   = document.getElementById("fProfesor");
  const fComentario = document.getElementById("fComentario");

  // state[slotId][resourceId] = qty — se mantiene por franja para el payload
  const state = {};

  let slotsData     = {};  // slotId -> slot info
  let resourcesData = {};  // resourceId -> resource info
  let allSlotIds    = [];  // [1, 2, 3, ...] en orden

  // Lista unificada de recursos (1 entrada por recurso, remaining = mínimo entre slots)
  let unifiedResources = [];
  let unifiedFiltered  = [];
  let unifiedPage      = 0;
  const PAGE_SIZE      = 6;

  let currentQuery   = "";
  let currentFamilia = "";

  /* ============================
     NORMALIZE
  ============================ */
  function normalize(str) {
    return (str || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
  }

  /* ============================
     FILTROS
  ============================ */
  function applyFilters() {
    const q = normalize(currentQuery);
    let filtered = unifiedResources;

    if (currentFamilia) filtered = filtered.filter(r => r.familia === currentFamilia);
    if (q)              filtered = filtered.filter(r => normalize(r.name).includes(q));

    unifiedFiltered = filtered;
    unifiedPage = 0;
    renderUnified(unifiedFiltered, 0);

    if (searchCount) {
      searchCount.textContent = (q || currentFamilia)
        ? `${filtered.length} resultado${filtered.length !== 1 ? "s" : ""}` : "";
    }
  }

  function buildFamiliaOptions() {
    const families = new Set();
    unifiedResources.forEach(r => { if (r.familia) families.add(r.familia); });
    if (!familiaFilter) return;
    const sorted = [...families].sort();
    familiaFilter.innerHTML = `<option value="">— Todas las categorías —</option>`;
    sorted.forEach(f => {
      familiaFilter.innerHTML += `<option value="${f}">${f}</option>`;
    });
  }

  searchInput?.addEventListener("input", () => { currentQuery = searchInput.value; applyFilters(); });
  familiaFilter?.addEventListener("change", () => { currentFamilia = familiaFilter.value; applyFilters(); });

  /* ============================
     HELPERS
  ============================ */
  function setError(msg) { errorBox.textContent = msg || ""; }

  function getTimeRange() {
    if (!allSlotIds.length) return "";
    const first = slotsData[allSlotIds[0]];
    const last  = slotsData[allSlotIds[allSlotIds.length - 1]];
    if (!first) return "";
    const start = first.start_time.slice(0, 5);
    const end   = last  ? last.end_time.slice(0, 5) : first.end_time.slice(0, 5);
    return `${start} – ${end}`;
  }

  function updateSummary() {
    if (!date || !allSlotIds.length) {
      summaryBox.innerHTML = "Falta información.";
      btnReserve.disabled = true;
      return;
    }

    const timeRange = getTimeRange();
    const items = Object.entries(state[allSlotIds[0]] || {}).filter(([, q]) => q > 0);

    if (!items.length) {
      summaryBox.innerHTML =
        `<strong>${date}</strong><br><span style="color:#667eea;">${timeRange}</span>` +
        `<br><span style="color:#9ca3af;font-size:.88rem;">Selecciona al menos un recurso.</span>`;
      btnReserve.disabled = true;
      return;
    }

    const itemsHtml = items.map(([rid, q]) => {
      const r = resourcesData[rid] || {};
      return `<div style="font-size:.9rem;">${r.name || "Recurso " + rid} × ${q}</div>`;
    }).join("");

    summaryBox.innerHTML =
      `<strong>${date}</strong><br><span style="color:#667eea;font-weight:600;">${timeRange}</span>` +
      `<br>${itemsHtml}`;
    btnReserve.disabled = false;
  }

  /* ============================
     QUANTITY CHANGE — aplica a TODOS los slots
  ============================ */
  function onQtyChange(resourceId, value, max) {
    const qty = Math.max(0, Math.min(parseInt(value || "0"), max));
    allSlotIds.forEach(sid => {
      if (!state[sid]) state[sid] = {};
      state[sid][resourceId] = qty;
    });
    updateSummary();
  }

  /* ============================
     UI BUILDERS — lista unificada
  ============================ */
  function resourceCard(res) {
    const id = `qty_${res.id}`;
    const badge = res.type === "space" ? "Espacio" : "Material";

    const hasIncident = res.last_return_defectuoso === true ||
                        res.last_return_defectuoso === 1 ||
                        res.last_return_status === "con_incidencia";

    const circleColor = hasIncident ? "#ef4444" : "#22c55e";
    const circleTitle = hasIncident ? "Última devolución con incidencia" : "Sin incidencias registradas";
    const incidentCircle = `<span title="${circleTitle}"
          style="display:inline-block;width:10px;height:10px;border-radius:999px;
                 background:${circleColor};margin-left:.35rem;vertical-align:middle;"></span>`;

    const isDisabled = res.remaining === 0;
    const opacity    = isDisabled ? "opacity:.45;" : "";

    const thumb = res.imagen
      ? `<img src="${res.imagen}" alt=""
              style="width:46px;height:46px;object-fit:cover;border-radius:8px;
                     border:1px solid #e5e7eb;flex-shrink:0;cursor:pointer;"
              onclick="window.__showDetail(${res.id})">`
      : "";

    const detailBtn = (res.descripcion || res.ubicacion || res.imagen)
      ? `<button onclick="window.__showDetail(${res.id})"
                 style="font-size:.75rem;color:#667eea;background:none;border:none;cursor:pointer;padding:0;margin-top:.2rem;">
           Ver detalle
         </button>`
      : "";

    const savedQty = state[allSlotIds[0]]?.[res.id] || 0;

    return `
      <div style="border:1px solid var(--border);border-radius:14px;padding:.85rem;
                  margin:.6rem 0;background:#fff;${opacity}">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:.8rem;">
          ${thumb}
          <div style="flex:1;min-width:0;">
            <div style="font-weight:700;">${res.name}</div>
            <div style="font-size:.82rem;opacity:.7;">
              ${badge}${res.familia ? " · " + res.familia : ""}
              ${res.ubicacion ? " · " + res.ubicacion : ""}
              – ${isDisabled
                ? "<span style='color:#dc2626;font-weight:600;'>No disponible</span>"
                : `disponibles: <strong>${res.remaining}</strong>${incidentCircle}`}
            </div>
            ${detailBtn}
          </div>
          <input id="${id}" type="number" min="0" max="${res.remaining}"
                 value="${savedQty}"
                 ${isDisabled ? "disabled" : ""}
                 style="width:80px;padding:.5rem;border-radius:10px;border:1px solid var(--border);flex-shrink:0;">
        </div>
      </div>`;
  }

  function renderUnified(resources, page) {
    const totalPages = Math.ceil(resources.length / PAGE_SIZE) || 1;
    page = Math.max(0, Math.min(page, totalPages - 1));

    const start     = page * PAGE_SIZE;
    const pageItems = resources.slice(start, start + PAGE_SIZE);

    const list = pageItems.map(r => resourceCard(r)).join("") ||
      `<div style="color:#6b7280;padding:.5rem;">Sin recursos en este filtro.</div>`;

    const btnStyle = "padding:.4rem .9rem;border:1px solid #d1d5db;border-radius:8px;background:#fff;cursor:pointer;font-size:.85rem;";
    const pagination = totalPages > 1 ? `
      <div style="display:flex;align-items:center;justify-content:space-between;margin-top:.8rem;">
        <button onclick="window.__changePage(${page - 1})"
                ${page === 0 ? "disabled" : ""}
                style="${btnStyle}${page === 0 ? "opacity:.4;cursor:default;" : ""}">← Anterior</button>
        <span style="font-size:.82rem;color:#6b7280;">
          Pág. ${page + 1}/${totalPages} · ${resources.length} resultados
        </span>
        <button onclick="window.__changePage(${page + 1})"
                ${page >= totalPages - 1 ? "disabled" : ""}
                style="${btnStyle}${page >= totalPages - 1 ? "opacity:.4;cursor:default;" : ""}">Siguiente →</button>
      </div>` : "";

    const el = document.getElementById("resource-list-unified");
    if (el) el.innerHTML = list + pagination;

    pageItems.forEach(r => {
      const input = document.getElementById(`qty_${r.id}`);
      if (!input) return;
      const saved = state[allSlotIds[0]]?.[r.id];
      if (saved) input.value = saved;
      input.addEventListener("input", () => onQtyChange(r.id, input.value, r.remaining));
    });
  }

  window.__changePage = function (newPage) {
    unifiedPage = newPage;
    renderUnified(unifiedFiltered, newPage);
  };

  /* ============================
     DETAIL MODAL (3.1)
  ============================ */
  window.__showDetail = function(resourceId) {
    const res = resourcesData[resourceId];
    if (!res) return;
    const modal   = document.getElementById("modalDetalle");
    const content = document.getElementById("detalleContent");
    if (!modal || !content) return;

    let html = `<h3 style="font-size:1.1rem;font-weight:700;margin-bottom:.8rem;">${res.name}</h3>`;
    if (res.imagen) {
      html += `<img src="${res.imagen}" alt="${res.name}"
                    style="width:100%;max-height:220px;object-fit:cover;border-radius:12px;margin-bottom:1rem;">`;
    }
    if (res.familia) {
      html += `<p style="font-size:.85rem;color:#667eea;font-weight:600;margin-bottom:.4rem;">
                 ${res.type === "space" ? "Tipo" : "Categoría"}: ${res.familia}</p>`;
    }
    if (res.ubicacion) {
      html += `<p style="font-size:.88rem;color:#374151;margin-bottom:.6rem;">
                 <strong>Ubicación:</strong> ${res.ubicacion}</p>`;
    }
    if (res.descripcion) {
      html += `<p style="font-size:.88rem;color:#6b7280;line-height:1.5;margin-bottom:.6rem;">
                 ${res.descripcion}</p>`;
    }
    if (res.last_return_defectuoso) {
      html += `<div style="background:#fee2e2;border:1px solid #fca5a5;border-radius:8px;
                            padding:.6rem .8rem;font-size:.82rem;color:#991b1b;margin-top:.8rem;">
                 La última devolución de este material registró una incidencia.
               </div>`;
    }
    content.innerHTML = html;
    modal.style.display = "flex";
  };

  /* ============================
     CARGAR DATOS (mock)
  ============================ */
  async function load() {
    if (!date || !slots) { container.innerHTML = "Faltan parámetros."; return; }

    summaryBox.innerHTML = `<strong>${date}</strong><br>Cargando...`;

    const res = await mockFetch(`/listado-data?date=${encodeURIComponent(date)}&slots=${encodeURIComponent(slots)}`);
    const data = await res.json();

    if (!res.ok) { setError(data?.message || "Error cargando datos"); return; }

    data.slots.forEach(slot => { slotsData[slot.slot_id] = slot; });
    allSlotIds = data.slots.map(s => s.slot_id);

    const slotsBox = document.getElementById("selectedSlotsBox");
    if (slotsBox) {
      slotsBox.innerHTML = data.slots
        .map(s => `${s.start_time.slice(0, 5)} – ${s.end_time.slice(0, 5)}`)
        .join(" · ");
    }

    const resourceMap = {};
    allSlotIds.forEach(sid => {
      let slotResources = data.resourcesBySlot[String(sid)] || [];
      if (preselect) slotResources = slotResources.filter(r => r.id === preselect);

      slotResources.forEach(r => {
        resourcesData[r.id] = r;
        if (!resourceMap[r.id]) {
          resourceMap[r.id] = { ...r };
        } else {
          resourceMap[r.id].remaining = Math.min(resourceMap[r.id].remaining, r.remaining);
          if (r.last_return_defectuoso) resourceMap[r.id].last_return_defectuoso = true;
        }
      });
    });

    unifiedResources = Object.values(resourceMap);
    unifiedFiltered  = unifiedResources;

    const timeRange = getTimeRange();
    const slotNote  = allSlotIds.length > 1
      ? `<span style="font-size:.8rem;color:#9ca3af;margin-left:.5rem;">
           (${allSlotIds.length} franjas · la cantidad se reserva para todas)
         </span>`
      : "";

    // ── MODO POR MATERIAL: card compacto + autoselección ──────────────────────
    if (preselect) {
      const res = unifiedResources[0];
      if (!res) {
        container.innerHTML = `<p style="color:#dc2626;">El material seleccionado no está disponible en esta franja.</p>`;
        updateSummary();
        return;
      }

      const unavailable = res.remaining === 0;
      const thumb = res.imagen
        ? `<img src="${res.imagen}" style="width:54px;height:54px;object-fit:cover;border-radius:10px;border:1px solid #e5e7eb;flex-shrink:0;">`
        : "";

      container.innerHTML = `
        <div style="font-size:.95rem;font-weight:700;color:#374151;margin-bottom:.8rem;">
          ${timeRange}${slotNote}
        </div>
        <div style="background:#f0fdf4;border:1px solid #86efac;border-radius:14px;padding:1rem;
                    ${unavailable ? 'opacity:.55;' : ''}">
          <div style="display:flex;align-items:center;gap:.8rem;">
            ${thumb}
            <div style="flex:1;min-width:0;">
              <div style="font-weight:700;font-size:1rem;">${res.name}</div>
              ${res.familia ? `<div style="font-size:.82rem;color:#667eea;">${res.familia}</div>` : ""}
              ${res.ubicacion ? `<div style="font-size:.8rem;color:#6b7280;">${res.ubicacion}</div>` : ""}
              <div style="font-size:.85rem;margin-top:.2rem;${unavailable ? 'color:#dc2626;font-weight:600;' : 'color:#166534;'}">
                ${unavailable ? "No disponible en alguna franja seleccionada" : `${res.remaining} unidad(es) disponible(s)`}
              </div>
            </div>
            <div style="text-align:center;flex-shrink:0;">
              <label style="font-size:.8rem;color:#374151;display:block;margin-bottom:.25rem;font-weight:600;">Cantidad</label>
              <input id="qty_${res.id}" type="number" min="0" max="${res.remaining}"
                     value="${unavailable ? 0 : 1}"
                     ${unavailable ? "disabled" : ""}
                     style="width:72px;padding:.5rem;border-radius:10px;border:1px solid #d1d5db;text-align:center;font-size:1rem;">
            </div>
          </div>
        </div>`;

      if (!unavailable) {
        onQtyChange(res.id, 1, res.remaining);
        const input = document.getElementById(`qty_${res.id}`);
        if (input) {
          input.addEventListener("input", () => onQtyChange(res.id, input.value, res.remaining));
        }
      }

      updateSummary();
      return;
    }

    // ── MODO POR FECHA: lista completa ────────────────────────────────────────
    container.innerHTML = `
      <div>
        <div style="font-size:.95rem;font-weight:700;color:#374151;margin-bottom:1rem;">
          ${timeRange}${slotNote}
        </div>
        <div id="resource-list-unified"></div>
      </div>`;

    renderUnified(unifiedResources, 0);
    buildFamiliaOptions();
    updateSummary();
  }

  /* ============================
     MODAL RESUMEN
  ============================ */
  function buildPayloadSlots() {
    const items = Object.entries(state[allSlotIds[0]] || {})
      .filter(([, q]) => q > 0)
      .map(([rid, q]) => ({ resource_id: parseInt(rid), quantity: q }));

    if (!items.length) return [];
    return allSlotIds.map(sid => ({ slot_id: parseInt(sid), items }));
  }

  btnReserve?.addEventListener("click", () => {
    setError("");
    const payloadSlots = buildPayloadSlots();
    if (!payloadSlots.length) { setError("Selecciona al menos un recurso."); return; }

    const g = fGrupo?.value.trim();
    const a = fAsignatura?.value.trim();
    const p = fProfesor?.value.trim();
    const c = fComentario?.value.trim();

    const timeRange = getTimeRange();
    const slotLabels = allSlotIds.map(sid => {
      const s = slotsData[sid];
      return s ? `${s.start_time.slice(0, 5)} – ${s.end_time.slice(0, 5)}` : `Franja ${sid}`;
    }).join(", ");

    let html = `<table style="width:100%;border-collapse:collapse;font-size:.9rem;">
      <tr><td style="padding:.3rem .5rem;font-weight:600;">Fecha</td>
          <td style="padding:.3rem .5rem;">${date}</td></tr>
      <tr><td style="padding:.3rem .5rem;font-weight:600;">Horario</td>
          <td style="padding:.3rem .5rem;">${timeRange}</td></tr>`;

    if (allSlotIds.length > 1) {
      html += `<tr><td style="padding:.3rem .5rem;font-weight:600;vertical-align:top;">Franjas</td>
                   <td style="padding:.3rem .5rem;font-size:.85rem;color:#6b7280;">${slotLabels}</td></tr>`;
    }
    if (g) html += `<tr><td style="padding:.3rem .5rem;font-weight:600;">Grupo</td><td style="padding:.3rem .5rem;">${g}</td></tr>`;
    if (a) html += `<tr><td style="padding:.3rem .5rem;font-weight:600;">Asignatura</td><td style="padding:.3rem .5rem;">${a}</td></tr>`;
    if (p) html += `<tr><td style="padding:.3rem .5rem;font-weight:600;">Prof. responsable</td><td style="padding:.3rem .5rem;">${p}</td></tr>`;
    html += `</table><hr style="margin:.8rem 0;border:none;border-top:1px solid #e5e7eb;">
             <p style="font-weight:700;margin-bottom:.4rem;">Material reservado:</p>
             <ul style="margin:0 0 .8rem 1.2rem;">`;

    payloadSlots[0].items.forEach(i => {
      const r = resourcesData[i.resource_id] || {};
      html += `<li style="font-size:.9rem;">${r.name || "Recurso " + i.resource_id} × ${i.quantity}</li>`;
    });
    html += `</ul>`;

    if (c) html += `<p style="font-size:.85rem;color:#6b7280;"><em>Comentario: ${c}</em></p>`;

    resumenContent.innerHTML = html;
    resumenError.textContent = "";
    modalResumen.style.display = "flex";
  });

  btnCancelResumen?.addEventListener("click", () => { modalResumen.style.display = "none"; });

  btnConfirmResumen?.addEventListener("click", async () => {
    resumenError.textContent = "";
    btnConfirmResumen.disabled = true;
    btnConfirmResumen.textContent = "Reservando...";

    const body = {
      date,
      slots: buildPayloadSlots(),
      grupo:                fGrupo?.value.trim()      || null,
      asignatura:           fAsignatura?.value.trim() || null,
      profesor_responsable: fProfesor?.value.trim()   || null,
      comentario:           fComentario?.value.trim() || null,
    };

    const r = await mockFetch("/reservations", {
      method: "POST",
      body: JSON.stringify(body),
    });

    const out = await r.json();

    if (!r.ok) {
      resumenError.textContent = out?.message || "Error al reservar";
      btnConfirmResumen.disabled = false;
      btnConfirmResumen.textContent = "Confirmar reserva";
      return;
    }

    modalResumen.style.display = "none";
    window.MOCK?.toast("Reserva creada correctamente. Email de confirmación enviado (simulado).");
    setTimeout(() => { window.location.href = "misreservas.html"; }, 900);
  });

  /* ============================
     MODALES click-outside
  ============================ */
  document.getElementById("modalDetalle")?.addEventListener("click", function(e) {
    if (e.target === this) this.style.display = "none";
  });

  /* ============================
     INIT
  ============================ */
  load();

})();
