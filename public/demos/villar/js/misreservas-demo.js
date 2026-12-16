/* ============================================================
   MISRESERVAS-DEMO.JS — adaptado de public/js/misreservas.js.
     - todos los fetch("/api/...") -> mockFetch(...)
     - el alert() de "reserva repetida, recibirás un email" se
       sustituye por un toast "email simulado"
   ============================================================ */

document.addEventListener("DOMContentLoaded", () => {

  const tblMine = document.getElementById("tblMisReservas");
  const tblAll  = document.getElementById("tblAllReservas");

  /* ---- Filtros mis reservas (1.7) ---- */
  let filterMode = "todas"; // "todas" | "activas" | "pasadas"
  let allMineData = [];

  document.querySelectorAll(".filter-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".filter-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      filterMode = btn.dataset.filter;
      renderMine(allMineData);
    });
  });

  /* ---- Modal editar ---- */
  const modal            = document.getElementById("modalEdit");
  const btnCancelEdit    = document.getElementById("btnCancelEdit");
  const btnSaveEdit      = document.getElementById("btnSaveEdit");
  const editItemsContainer = document.getElementById("editItemsContainer");
  const editErrorBox     = document.getElementById("editErrorBox");
  const editLoading      = document.getElementById("editLoading");

  /* ---- Modal devolución ---- */
  const modalReturn              = document.getElementById("modalConfirmReturn");
  const returnIncidentYes        = document.getElementById("returnIncidentYes");
  const returnIncidentNo         = document.getElementById("returnIncidentNo");
  const returnIncidentResourceBox= document.getElementById("returnIncidentResourceBox");
  const returnIncidentResourcesList = document.getElementById("returnIncidentResourcesList");
  const returnComment            = document.getElementById("returnComment");
  const btnCancelReturn          = document.getElementById("btnCancelReturn");
  const btnConfirmReturn         = document.getElementById("btnConfirmReturn");

  /* ---- Modal repetir (1.9) ---- */
  const modalRepeat       = document.getElementById("modalRepeat");
  const repeatStep1       = document.getElementById("repeatStep1");
  const repeatStep2       = document.getElementById("repeatStep2");
  const repeatDateInput   = document.getElementById("repeatDateInput");
  const repeatError       = document.getElementById("repeatError");
  const repeatAvailInfo   = document.getElementById("repeatAvailInfo");
  const repeatUnavailableList = document.getElementById("repeatUnavailableList");
  const btnCancelRepeat   = document.getElementById("btnCancelRepeat");
  const btnCancelRepeat2  = document.getElementById("btnCancelRepeat2");
  const btnBackRepeat     = document.getElementById("btnBackRepeat");
  const btnCheckRepeat    = document.getElementById("btnCheckRepeat");
  const btnConfirmRepeat  = document.getElementById("btnConfirmRepeat");

  let currentReservationId = null;
  let pendingReturnResolve = null;
  let repeatReservationId  = null;
  let repeatCheckResult    = null;

  function formatToday() {
    return window.MOCK ? window.MOCK.todayStr() : (() => {
      const d = new Date();
      return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
    })();
  }

  /* ======================================================
     MODAL EDITAR
  ====================================================== */
  function openModal() { modal.style.display = "flex"; }

  function closeModal() {
    modal.style.display = "none";
    currentReservationId = null;
    editItemsContainer.innerHTML = "";
    editErrorBox.textContent = "";
    editLoading.style.display = "none";
  }

  btnCancelEdit?.addEventListener("click", closeModal);

  /* ======================================================
     MODAL DEVOLUCIÓN
  ====================================================== */
  function syncReturnUI() {
    const hasIncident = !!(returnIncidentYes?.checked);
    if (returnIncidentResourceBox)
      returnIncidentResourceBox.style.display = hasIncident ? "block" : "none";
    if (!hasIncident && returnIncidentResourcesList)
      returnIncidentResourcesList.querySelectorAll('input[name="returnIncidentResource"]')
        .forEach(i => { i.checked = false; });
  }

  returnIncidentYes?.addEventListener("change", syncReturnUI);
  returnIncidentNo?.addEventListener("change", syncReturnUI);

  function openReturnModal({ defaultIncident = false, defaultComment = "", items = [] } = {}) {
    if (!modalReturn) return Promise.resolve({ confirmed: false });
    modalReturn.style.display = "flex";

    if (returnIncidentYes && returnIncidentNo) {
      (defaultIncident ? returnIncidentYes : returnIncidentNo).checked = true;
    }
    if (returnComment) { returnComment.value = defaultComment || ""; }

    if (returnIncidentResourcesList) {
      const safeItems = Array.isArray(items) ? items : [];
      returnIncidentResourcesList.innerHTML = !safeItems.length
        ? `<span style="font-size:.85rem;color:#6b7280;">Sin recursos.</span>`
        : safeItems.map(i => `
            <label style="display:flex;align-items:flex-start;gap:.4rem;font-size:.9rem;">
              <input type="checkbox" name="returnIncidentResource" value="${i.resource_id}" style="margin-top:.2rem;">
              <span>${i.name} × ${i.quantity}</span>
            </label>`).join("");
    }
    syncReturnUI();
    return new Promise(resolve => { pendingReturnResolve = resolve; });
  }

  function closeReturnModal() {
    if (modalReturn) modalReturn.style.display = "none";
    pendingReturnResolve = null;
  }

  btnCancelReturn?.addEventListener("click", () => {
    pendingReturnResolve?.({ confirmed: false });
    closeReturnModal();
  });

  btnConfirmReturn?.addEventListener("click", () => {
    if (!pendingReturnResolve) { closeReturnModal(); return; }

    const hasIncident = !!(returnIncidentYes?.checked);
    const comment = (returnComment?.value || "").trim();
    const incidentResourceIds = hasIncident
      ? Array.from(returnIncidentResourcesList?.querySelectorAll('input[name="returnIncidentResource"]:checked') || [])
          .map(i => parseInt(i.value)).filter(Number.isFinite)
      : [];

    if (hasIncident && !incidentResourceIds.length) {
      alert("Selecciona al menos un material con incidencia.");
      return;
    }

    pendingReturnResolve({ confirmed: true, hasIncident, comment, incidentResourceIds });
    closeReturnModal();
  });

  /* ======================================================
     MODAL REPETIR (1.9)
  ====================================================== */
  function openRepeatModal(reservationId) {
    repeatReservationId = reservationId;
    repeatCheckResult   = null;
    repeatError.textContent = "";
    repeatStep1.style.display = "";
    repeatStep2.style.display = "none";
    const today = formatToday();
    repeatDateInput.min   = today;
    repeatDateInput.value = today;
    modalRepeat.style.display = "flex";
  }

  function closeRepeatModal() {
    modalRepeat.style.display = "none";
    repeatReservationId = null;
    repeatCheckResult   = null;
  }

  btnCancelRepeat?.addEventListener("click", closeRepeatModal);
  btnCancelRepeat2?.addEventListener("click", closeRepeatModal);
  btnBackRepeat?.addEventListener("click", () => {
    repeatStep1.style.display = "";
    repeatStep2.style.display = "none";
  });

  btnCheckRepeat?.addEventListener("click", async () => {
    const newDate = repeatDateInput.value;
    repeatError.textContent = "";
    if (!newDate || newDate < formatToday()) {
      repeatError.textContent = "Selecciona una fecha válida.";
      return;
    }

    btnCheckRepeat.disabled = true;
    btnCheckRepeat.textContent = "Comprobando...";

    const res = await mockFetch(`/api/reservations/${repeatReservationId}/repeat`, {
      method: "POST",
      body: JSON.stringify({ date: newDate, action: "check" }),
    });

    const data = await safeJson(res);
    btnCheckRepeat.disabled = false;
    btnCheckRepeat.textContent = "Comprobar disponibilidad";

    if (!res.ok) { repeatError.textContent = data?.message || "Error al comprobar."; return; }

    repeatCheckResult = data;
    repeatStep1.style.display = "none";
    repeatStep2.style.display = "";

    repeatAvailInfo.innerHTML = `
      <p style="font-weight:700;margin-bottom:.4rem;">Nueva fecha: ${newDate} · Hora: ${data.slot_time}</p>
      <p><strong>Material que se reservará:</strong></p>
      <ul style="margin:.3rem 0 .6rem 1.2rem;">
        ${(data.items || []).map(i => `<li style="font-size:.9rem;">${i.name} × ${i.quantity}</li>`).join("")}
      </ul>`;

    if (!data.available && data.unavailable?.length) {
      repeatUnavailableList.innerHTML = `
        <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:10px;padding:.7rem .9rem;margin-bottom:.5rem;">
          <p style="font-weight:700;color:#b91c1c;margin-bottom:.3rem;">
            Los siguientes materiales no están disponibles en la nueva fecha:
          </p>
          <ul style="margin:.2rem 0 0 1.2rem;">
            ${data.unavailable.map(u => `<li style="font-size:.88rem;">${u.name} (disponibles: ${u.remaining})</li>`).join("")}
          </ul>
          <p style="font-size:.85rem;color:#374151;margin-top:.5rem;">
            Puedes continuar sin ellos usando el botón de abajo.
          </p>
        </div>`;
      btnConfirmRepeat.textContent = "Continuar sin los no disponibles";
    } else {
      repeatUnavailableList.innerHTML = `
        <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px;padding:.6rem .9rem;">
          <p style="color:#16a34a;font-weight:700;">Todo el material está disponible</p>
        </div>`;
      btnConfirmRepeat.textContent = "Confirmar nueva reserva";
    }
  });

  btnConfirmRepeat?.addEventListener("click", async () => {
    if (!repeatCheckResult) return;
    const newDate = repeatDateInput.value;
    const excludeIds = (repeatCheckResult.unavailable || []).map(u => u.resource_id);

    btnConfirmRepeat.disabled = true;
    btnConfirmRepeat.textContent = "Reservando...";

    const res = await mockFetch(`/api/reservations/${repeatReservationId}/repeat`, {
      method: "POST",
      body: JSON.stringify({ date: newDate, action: "create", exclude_resource_ids: excludeIds }),
    });

    const data = await safeJson(res);
    btnConfirmRepeat.disabled = false;
    btnConfirmRepeat.textContent = "Confirmar nueva reserva";

    if (!res.ok) {
      alert(data?.message || "Error al repetir la reserva.");
      return;
    }

    closeRepeatModal();
    window.MOCK?.toast("Reserva repetida correctamente. Email de confirmación enviado (simulado).");
    init();
  });

  /* ======================================================
     HELPERS
  ====================================================== */
  function setMineEmpty(msg) {
    tblMine.innerHTML = `<tr><td style="padding:1rem;color:#6b7280;">${msg}</td></tr>`;
  }
  function setAllEmpty(msg) {
    if (!tblAll) return;
    tblAll.innerHTML = `<tr><td style="padding:1rem;color:#6b7280;">${msg}</td></tr>`;
  }

  function statusBadge(status) {
    const dot = (color) => `<span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${color};margin-right:.35rem;vertical-align:middle;flex-shrink:0;"></span>`;
    if (status === "pendiente_devolucion")
      return `<span style="color:#b45309;font-weight:600;display:inline-flex;align-items:center;">${dot("#f59e0b")}Pendiente devolución</span>`;
    if (status === "finalizada")
      return `<span style="color:#6b7280;font-weight:600;display:inline-flex;align-items:center;">${dot("#9ca3af")}Finalizada</span>`;
    return `<span style="color:#2563eb;font-weight:600;display:inline-flex;align-items:center;">${dot("#22c55e")}Activa</span>`;
  }

  async function safeJson(res) {
    try { return await res.json(); } catch { return {}; }
  }

  /* ======================================================
     FETCH (mock)
  ====================================================== */
  async function fetchMyReservations() {
    const res = await mockFetch(`/api/my-reservations`);
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.message);
    return data;
  }

  async function fetchAllReservations() {
    if (!tblAll) return [];
    const res = await mockFetch(`/api/all-reservations`);
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.message);
    return data;
  }

  async function fetchReservationDetail(id) {
    const res = await mockFetch(`/api/reservations/${id}`);
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.message);
    return data;
  }

  /* ======================================================
     RENDER MIS RESERVAS (1.6 orden + 1.7 filtros)
  ====================================================== */
  function renderMine(rows) {
    allMineData = rows || [];

    const activas  = allMineData.filter(r => r.status === "activa" || r.status === "pendiente_devolucion");
    const pasadas  = allMineData.filter(r => r.status === "finalizada");

    let visibleRows;
    if (filterMode === "activas")      visibleRows = activas;
    else if (filterMode === "pasadas") visibleRows = pasadas;
    else                               visibleRows = allMineData;

    if (!visibleRows.length) {
      setMineEmpty(filterMode === "pasadas" ? "No tienes reservas pasadas." :
                   filterMode === "activas" ? "No tienes reservas activas." :
                   "No tienes reservas.");
      return;
    }

    tblMine.innerHTML = `
      <thead>
        <tr>
          <th>Fecha</th><th>Hora</th><th>Recursos</th><th>Estado</th>
          <th style="text-align:right;">Acciones</th>
        </tr>
      </thead>
      <tbody>
        ${visibleRows.map(r => {
          const extras = [];
          if (r.grupo)                extras.push(`Grupo: ${r.grupo}`);
          if (r.asignatura)           extras.push(`Asig: ${r.asignatura}`);
          if (r.profesor_responsable) extras.push(`Prof: ${r.profesor_responsable}`);

          return `
          <tr>
            <td>${r.date}</td>
            <td>${r.start_time.slice(0,5)} – ${r.end_time.slice(0,5)}</td>
            <td>
              ${(r.items || []).map(i => `${i.name} × ${i.quantity}`).join("<br>")}
              ${extras.length ? `<div style="font-size:.78rem;color:#6b7280;margin-top:.2rem;">${extras.join(" · ")}</div>` : ""}
              ${r.comentario ? `<div style="font-size:.78rem;color:#6b7280;font-style:italic;margin-top:.2rem;">"${r.comentario}"</div>` : ""}
            </td>
            <td>${statusBadge(r.status)}</td>
            <td style="text-align:right;">
              <div style="display:flex;gap:.35rem;justify-content:flex-end;flex-wrap:wrap;">

                ${r.status !== "finalizada" ? `
                  <button class="mini" data-edit="${r.id}" title="Modificar materiales">Modificar</button>
                ` : ""}

                ${r.status === "activa" ? `
                  <button class="mini danger" data-return="${r.id}" title="Anular reserva">Anular</button>
                ` : ""}

                ${r.status === "pendiente_devolucion" ? `
                  <button class="mini primary" data-confirm="${r.id}">Confirmar devolución</button>
                ` : ""}

                <button class="mini" data-repeat="${r.id}" title="Repetir en otra fecha">Repetir</button>

              </div>
            </td>
          </tr>`;
        }).join("")}
      </tbody>`;

    // ANULAR
    tblMine.querySelectorAll("[data-return]").forEach(btn => {
      btn.addEventListener("click", async () => {
        if (!confirm("¿Anular esta reserva?")) return;
        btn.disabled = true;

        const res = await mockFetch(`/api/reservations/${btn.dataset.return}`, { method: "DELETE" });
        const out = await safeJson(res);
        if (!res.ok) { alert(out?.message || "Error"); btn.disabled = false; return; }
        init();
      });
    });

    // CONFIRMAR DEVOLUCIÓN
    tblMine.querySelectorAll("[data-confirm]").forEach(btn => {
      btn.addEventListener("click", async () => {
        let items = [];
        try { items = (await fetchReservationDetail(btn.dataset.confirm))?.reservation?.items ?? []; } catch {}

        const result = await openReturnModal({ items });
        if (!result.confirmed) return;
        btn.disabled = true;

        const res = await mockFetch(`/api/reservations/${btn.dataset.confirm}/confirm-return`, {
          method: "PUT",
          body: JSON.stringify({ incident: result.hasIncident, comment: result.comment, incident_resource_ids: result.incidentResourceIds })
        });

        const out = await safeJson(res);
        if (!res.ok) { alert(out?.message || "Error"); btn.disabled = false; return; }
        window.MOCK?.toast("Devolución confirmada. Email de confirmación enviado (simulado).");
        init();
      });
    });

    // MODIFICAR (1.8 — permite añadir/quitar)
    tblMine.querySelectorAll("[data-edit]").forEach(btn => {
      btn.addEventListener("click", async () => {
        currentReservationId = btn.dataset.edit;
        openModal();
        editItemsContainer.innerHTML = "Cargando...";
        editErrorBox.textContent = "";

        try {
          const detail = await fetchReservationDetail(currentReservationId);
          const reservation = detail?.reservation;
          const currentItems = reservation?.items ?? [];
          const slotId = reservation?.time_slot_id;
          const date   = reservation?.date;

          if (!slotId || !date) {
            editItemsContainer.innerHTML = "<p style='color:red'>Error cargando datos de la reserva.</p>";
            return;
          }

          const dataRes = await mockFetch(`/api/listado-data?date=${encodeURIComponent(date)}&slots=${encodeURIComponent(slotId)}`);
          const listData = await safeJson(dataRes);
          const allResources = (listData?.resourcesBySlot?.[String(slotId)] || []);

          const currentMap = {};
          currentItems.forEach(i => { currentMap[i.resource_id] = i.quantity; });

          const resourcesForEdit = allResources.map(r => {
            const existingQty = currentMap[r.id] || 0;
            return { ...r, remaining: r.remaining + existingQty, currentQty: existingQty };
          });

          currentItems.forEach(ci => {
            if (!resourcesForEdit.find(r => r.id === ci.resource_id)) {
              resourcesForEdit.push({
                id: ci.resource_id, name: ci.name, type: ci.type,
                remaining: ci.quantity, currentQty: ci.quantity,
              });
            }
          });

          if (!resourcesForEdit.length) {
            editItemsContainer.innerHTML = "<p>No hay recursos disponibles para modificar.</p>";
            return;
          }

          editItemsContainer.innerHTML = `
            <p style="font-size:.82rem;color:#6b7280;margin-bottom:.6rem;">
              Selecciona los recursos y cantidades. Deja en 0 para eliminar.
            </p>
            ${resourcesForEdit.map(r => `
              <div class="resource-picker-item">
                <div>
                  <div style="font-weight:600;font-size:.9rem;">${r.name}</div>
                  <div style="font-size:.78rem;color:#6b7280;">
                    Disponibles: ${r.remaining}${r.remaining === 0 && r.currentQty === 0 ? " (sin stock)" : ""}
                  </div>
                </div>
                <input type="number" min="0" max="${r.remaining}"
                       value="${r.currentQty}"
                       data-resource="${r.id}"
                       style="width:80px;padding:.45rem;border-radius:8px;border:1px solid #e5e7eb;"
                       ${r.remaining === 0 && r.currentQty === 0 ? "disabled" : ""}>
              </div>`).join("")}`;

        } catch (e) {
          editItemsContainer.innerHTML = "<p style='color:red'>Error cargando recursos.</p>";
        }
      });
    });

    // REPETIR (1.9)
    tblMine.querySelectorAll("[data-repeat]").forEach(btn => {
      btn.addEventListener("click", () => openRepeatModal(btn.dataset.repeat));
    });
  }

  /* ======================================================
     RENDER TODAS LAS RESERVAS (2.1/2.2)
  ====================================================== */
  function renderAll(rows) {
    if (!tblAll) return;

    const visibleRows = (rows || []).filter(r => r?.status === "activa");

    if (!visibleRows.length) { setAllEmpty("No hay reservas activas de otros usuarios."); return; }

    tblAll.innerHTML = `
      <thead>
        <tr>
          <th>Profesor</th><th>Fecha</th><th>Hora</th><th>Recursos y comentario</th><th>Contacto</th>
        </tr>
      </thead>
      <tbody>
        ${visibleRows.map(r => {
          const extras = [];
          if (r.grupo)                extras.push(`Grupo: ${r.grupo}`);
          if (r.asignatura)           extras.push(`Asig: ${r.asignatura}`);
          if (r.profesor_responsable) extras.push(`Prof: ${r.profesor_responsable}`);
          return `
          <tr>
            <td>${r.user}</td>
            <td>${r.date}</td>
            <td>${r.start_time.slice(0,5)} – ${r.end_time.slice(0,5)}</td>
            <td>
              ${(r.items || []).map(i => `${i.name} × ${i.quantity}`).join("<br>")}
              ${extras.length ? `<div style="font-size:.78rem;color:#6b7280;margin-top:.2rem;">${extras.join(" · ")}</div>` : ""}
              ${r.comentario ? `<div style="font-size:.78rem;color:#6b7280;font-style:italic;margin-top:.2rem;">"${r.comentario}"</div>` : ""}
            </td>
            <td>
              ${r.contact_email
                ? `<a href="${r.mailto}" title="Abrir cliente de correo" style="font-size:.82rem;color:#667eea;word-break:break-all;">${r.contact_email}</a>`
                : "—"}
            </td>
          </tr>`;
        }).join("")}
      </tbody>`;
  }

  /* ======================================================
     GUARDAR CAMBIOS DE MODIFICAR (1.8)
  ====================================================== */
  btnSaveEdit?.addEventListener("click", async () => {
    if (!currentReservationId) return;

    editLoading.style.display = "block";
    editErrorBox.textContent = "";

    const inputs = document.querySelectorAll("#editItemsContainer input[data-resource]");
    const items = [];

    inputs.forEach(input => {
      const qty = parseInt(input.value);
      if (Number.isFinite(qty) && qty > 0) {
        items.push({ resource_id: parseInt(input.dataset.resource), quantity: qty });
      }
    });

    if (!items.length) {
      editErrorBox.textContent = "La reserva debe tener al menos 1 recurso.";
      editLoading.style.display = "none";
      return;
    }

    const res = await mockFetch(`/api/reservations/${currentReservationId}/items`, {
      method: "PUT",
      body: JSON.stringify({ items })
    });

    const out = await safeJson(res);
    editLoading.style.display = "none";

    if (!res.ok) {
      editErrorBox.textContent = out?.message || "Error al modificar";
      return;
    }

    closeModal();
    window.MOCK?.toast("Reserva modificada correctamente. Email de confirmación enviado (simulado).");
    init();
  });

  /* ======================================================
     INIT
  ====================================================== */
  async function init() {
    try {
      setMineEmpty("Cargando...");
      if (tblAll) setAllEmpty("Cargando...");

      const mine = await fetchMyReservations();
      renderMine(mine);

      const all = await fetchAllReservations();
      renderAll(all);
    } catch (e) {
      console.error(e);
      setMineEmpty("Error cargando reservas");
    }
  }

  if (repeatDateInput) repeatDateInput.min = formatToday();

  init();

  // Refresco suave cada 30s (transiciones activa -> pendiente_devolucion, etc.)
  setInterval(async () => {
    try {
      const mine = await fetchMyReservations();
      renderMine(mine);
    } catch {}
  }, 30000);

});
