/* ============================================================
   PROFE-DEMO.JS — adaptado de public/js/profe.js para la demo
   estática. Misma lógica de UI (tabs, selects de hora, modal de
   material) pero:
     - fetch("/availability" | "/api/listado-data" | "/reservations")
       -> mockFetch(...) (lee/escribe window.MOCK.state)
     - navegación a listado -> "listado.html?date=...&slots=..."
       (en vez de "/Profesors/listado/{id}")
     - al confirmar una reserva por material se muestra un toast
       "email simulado" en vez de alert() y se navega a
       misreservas.html
   ============================================================ */

document.addEventListener("DOMContentLoaded", () => {

  /* ====================================================
     ELEMENTOS UI
  ==================================================== */
  const tabFecha      = document.getElementById("tabFecha");
  const tabMaterial    = document.getElementById("tabMaterial");
  const panelFecha    = document.getElementById("panelFecha");
  const panelMaterial = document.getElementById("panelMaterial");

  const datePicker    = document.getElementById("datePicker");
  const datePickerMat = document.getElementById("datePickerMat");
  const selStartTime  = document.getElementById("selStartTime");
  const selEndTime    = document.getElementById("selEndTime");
  const selectedInfo  = document.getElementById("selectedInfo");
  const btnContinue   = document.getElementById("btnContinue");

  const materialSearch     = document.getElementById("materialSearch");
  const materialList       = document.getElementById("materialList");
  const selStartTimeMat    = document.getElementById("selStartTimeMat");
  const selEndTimeMat      = document.getElementById("selEndTimeMat");
  const selectedInfoMat    = document.getElementById("selectedInfoMat");
  const btnContinueMat     = document.getElementById("btnContinueMat");
  const materialTimePanel  = document.getElementById("materialTimePanel");
  const selectedMaterialName = document.getElementById("selectedMaterialName");

  const modalReservaMat    = document.getElementById("modalReservaMat");
  const matResumenInfo     = document.getElementById("matResumenInfo");
  const matGrupo           = document.getElementById("matGrupo");
  const matAsignatura      = document.getElementById("matAsignatura");
  const matProfesor        = document.getElementById("matProfesor");
  const matComentario      = document.getElementById("matComentario");
  const matError           = document.getElementById("matError");
  const btnCancelMatModal  = document.getElementById("btnCancelMatModal");
  const btnConfirmMatModal = document.getElementById("btnConfirmMatModal");

  const USER_ID = window.__USER_ID__ ?? null;

  let pendingMatReservation = null;

  /* ====================================================
     ESTADO
  ==================================================== */
  let allSlotsData  = [];       // todos los slots del día (modo fecha)
  let allSlotsMatData = [];     // slots del día para modo material
  let selectedMaterialId   = null;
  let selectedMaterialLabel = "";
  let allMaterials  = [];       // lista completa de materiales

  /* ====================================================
     UTILIDADES FECHA
  ==================================================== */
  function formatToday() {
    return window.MOCK ? window.MOCK.todayStr() : (() => {
      const d = new Date();
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    })();
  }

  function isPastDate(dateStr) {
    return !dateStr || dateStr < formatToday();
  }

  /* ====================================================
     TABS
  ==================================================== */
  function activateTab(tab) {
    const isDate = (tab === "fecha");
    tabFecha?.classList.toggle("active", isDate);
    tabMaterial?.classList.toggle("active", !isDate);
    if (panelFecha)    panelFecha.style.display    = isDate ? "" : "none";
    if (panelMaterial) panelMaterial.style.display = isDate ? "none" : "";
  }

  tabFecha?.addEventListener("click",    () => activateTab("fecha"));
  tabMaterial?.addEventListener("click", () => activateTab("material"));

  /* ====================================================
     FETCH AVAILABILITY (mock)
  ==================================================== */
  async function fetchAvailability(date, resourceId) {
    let url = `/availability?date=${encodeURIComponent(date)}`;
    if (resourceId) url += `&resource_id=${resourceId}`;
    const res = await mockFetch(url);
    if (!res.ok) throw new Error("Error cargando disponibilidad");
    return await res.json();
  }

  async function fetchMaterialsList() {
    const slotsParam = Array.from({ length: 15 }, (_, i) => i + 1).join(",");
    const r2 = await mockFetch(`/api/listado-data?date=${formatToday()}&slots=${slotsParam}`);
    if (!r2.ok) return [];
    const data = await r2.json();
    const seen = new Set();
    const mats = [];
    Object.values(data.resourcesBySlot || {}).forEach(resources => {
      resources.forEach(r => {
        if (r.type === "material" && !seen.has(r.id)) {
          seen.add(r.id);
          mats.push({ id: r.id, name: r.name, familia: r.familia || "" });
        }
      });
    });
    return mats.sort((a, b) => a.name.localeCompare(b.name));
  }

  /* ====================================================
     MODO FECHA/HORA — SELECTOR DE RANGO (1.3)
  ==================================================== */

  function normalize(s) {
    return (s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  }

  function populateTimeDropdowns(slots, selStart, selEnd) {
    selStart.innerHTML = `<option value="">-- Hora inicio --</option>`;
    selEnd.innerHTML   = `<option value="">-- Hora fin --</option>`;

    const enabledSlots = slots.filter(s => !s.disabled);

    if (!enabledSlots.length) {
      selStart.innerHTML = `<option value="">No hay franjas disponibles</option>`;
      return;
    }

    const startTimes = [...new Set(enabledSlots.map(s => s.start_time.slice(0,5)))];
    startTimes.forEach(t => {
      selStart.innerHTML += `<option value="${t}">${t}</option>`;
    });

    updateEndTimes(slots, selStart, selEnd);
  }

  function updateEndTimes(slots, selStart, selEnd) {
    const startVal = selStart.value;
    selEnd.innerHTML = `<option value="">-- Hora fin --</option>`;

    if (!startVal) return;

    const candidates = slots.filter(s => {
      if (s.disabled) return false;
      const slotStart = s.start_time.slice(0, 5);
      return slotStart >= startVal;
    });

    const endTimes = [...new Set(candidates.map(s => s.end_time.slice(0, 5)))];
    endTimes.sort();

    endTimes.forEach(t => {
      if (t > startVal) {
        selEnd.innerHTML += `<option value="${t}">${t}</option>`;
      }
    });
  }

  function getSlotsInRange(slots, startTime, endTime) {
    return slots.filter(s => {
      const sStart = s.start_time.slice(0, 5);
      const sEnd   = s.end_time.slice(0, 5);
      return sStart >= startTime && sEnd <= endTime;
    });
  }

  function updateSelectedInfo(slots, startVal, endVal, infoEl, btnEl) {
    if (!startVal || !endVal) {
      if (infoEl) infoEl.textContent = "Selecciona hora de inicio y fin.";
      if (btnEl)  btnEl.disabled = true;
      return;
    }

    const range = getSlotsInRange(slots, startVal, endVal);
    if (!range.length) {
      if (infoEl) infoEl.textContent = "Sin franjas en ese rango.";
      if (btnEl)  btnEl.disabled = true;
      return;
    }

    if (infoEl) infoEl.innerHTML = `${startVal} – ${endVal} <span style="font-size:.8rem;color:#6b7280;">(${range.length} franja${range.length > 1 ? "s" : ""})</span>`;
    if (btnEl)  btnEl.disabled = false;
  }

  /* ====================================================
     MODO FECHA — CARGAR SLOTS
  ==================================================== */
  async function loadFechaSlots(date) {
    if (selStartTime) selStartTime.innerHTML = `<option value="">Cargando...</option>`;
    if (selEndTime)   selEndTime.innerHTML   = `<option value="">—</option>`;
    if (btnContinue)  btnContinue.disabled = true;
    if (selectedInfo) selectedInfo.textContent = "Selecciona hora de inicio y fin.";

    try {
      const data = await fetchAvailability(date);
      allSlotsData = data.slots || [];

      const today = formatToday();
      if (date === today) {
        const now = new Date();
        const nowMin = now.getHours() * 60 + now.getMinutes();
        allSlotsData = allSlotsData.map(s => {
          const [h, m] = s.start_time.split(":");
          return parseInt(h) * 60 + parseInt(m) <= nowMin ? { ...s, disabled: true } : s;
        });
      }

      populateTimeDropdowns(allSlotsData, selStartTime, selEndTime);
    } catch {
      if (selStartTime) selStartTime.innerHTML = `<option value="">Error al cargar</option>`;
    }
  }

  selStartTime?.addEventListener("change", () => {
    updateEndTimes(allSlotsData, selStartTime, selEndTime);
    updateSelectedInfo(allSlotsData, selStartTime?.value, selEndTime?.value, selectedInfo, btnContinue);
  });

  selEndTime?.addEventListener("change", () => {
    updateSelectedInfo(allSlotsData, selStartTime?.value, selEndTime?.value, selectedInfo, btnContinue);
  });

  btnContinue?.addEventListener("click", () => {
    const date = datePicker?.value;
    const startVal = selStartTime?.value;
    const endVal   = selEndTime?.value;
    if (!date || !startVal || !endVal) return;

    const range = getSlotsInRange(allSlotsData, startVal, endVal);
    if (!range.length) return;

    const ids = range.map(s => s.slot_id).join(",");
    window.location.href = `listado.html?date=${encodeURIComponent(date)}&slots=${encodeURIComponent(ids)}`;
  });

  /* ====================================================
     MODO MATERIAL (1.1)
  ==================================================== */
  async function loadMaterials() {
    if (materialList) materialList.innerHTML = `<p style="color:#6b7280;padding:.5rem;">Cargando materiales...</p>`;
    allMaterials = await fetchMaterialsList();
    renderMaterialList(allMaterials);
  }

  function renderMaterialList(mats) {
    if (!materialList) return;
    if (!mats.length) {
      materialList.innerHTML = `<p style="color:#6b7280;padding:.5rem;">Sin resultados.</p>`;
      return;
    }
    materialList.innerHTML = mats.slice(0, 80).map(m => `
      <div class="mat-item${selectedMaterialId === m.id ? " selected" : ""}"
           data-id="${m.id}"
           data-name="${m.name.replace(/"/g, '&quot;')}"
           style="padding:.5rem .75rem;border-radius:8px;cursor:pointer;
                  border:1px solid ${selectedMaterialId === m.id ? "#667eea" : "#e5e7eb"};
                  background:${selectedMaterialId === m.id ? "#eef2ff" : "#fff"};
                  margin-bottom:.3rem;font-size:.9rem;">
        <strong>${m.name}</strong>
        ${m.familia ? `<span style="font-size:.78rem;color:#6b7280;margin-left:.4rem;">${m.familia}</span>` : ""}
      </div>
    `).join("") + (mats.length > 80 ? `<p style="color:#6b7280;font-size:.8rem;margin-top:.5rem;">Refina la búsqueda para ver más.</p>` : "");

    materialList.querySelectorAll(".mat-item").forEach(el => {
      el.addEventListener("click", () => {
        selectedMaterialId    = parseInt(el.dataset.id);
        selectedMaterialLabel = el.dataset.name;
        if (selectedMaterialName) selectedMaterialName.textContent = selectedMaterialLabel;
        renderMaterialList(mats);
        if (materialTimePanel) materialTimePanel.style.display = "";
        const date = datePickerMat?.value || formatToday();
        loadMaterialSlots(date);
      });
    });
  }

  materialSearch?.addEventListener("input", () => {
    const q = normalize(materialSearch.value);
    const filtered = q
      ? allMaterials.filter(m => normalize(m.name).includes(q) || normalize(m.familia).includes(q))
      : allMaterials;
    renderMaterialList(filtered);
  });

  async function loadMaterialSlots(date) {
    if (!selectedMaterialId) return;
    if (selStartTimeMat) selStartTimeMat.innerHTML = `<option value="">Cargando...</option>`;
    if (selEndTimeMat)   selEndTimeMat.innerHTML   = `<option value="">—</option>`;
    if (btnContinueMat)  btnContinueMat.disabled = true;
    if (selectedInfoMat) selectedInfoMat.textContent = "Selecciona hora de inicio y fin.";

    try {
      const data = await fetchAvailability(date, selectedMaterialId);
      allSlotsMatData = data.slots || [];

      const today = formatToday();
      if (date === today) {
        const now = new Date();
        const nowMin = now.getHours() * 60 + now.getMinutes();
        allSlotsMatData = allSlotsMatData.map(s => {
          const [h, m] = s.start_time.split(":");
          return parseInt(h) * 60 + parseInt(m) <= nowMin ? { ...s, disabled: true } : s;
        });
      }

      populateTimeDropdowns(allSlotsMatData, selStartTimeMat, selEndTimeMat);
    } catch {
      if (selStartTimeMat) selStartTimeMat.innerHTML = `<option value="">Error</option>`;
    }
  }

  selStartTimeMat?.addEventListener("change", () => {
    updateEndTimes(allSlotsMatData, selStartTimeMat, selEndTimeMat);
    updateSelectedInfo(allSlotsMatData, selStartTimeMat?.value, selEndTimeMat?.value, selectedInfoMat, btnContinueMat);
  });

  selEndTimeMat?.addEventListener("change", () => {
    updateSelectedInfo(allSlotsMatData, selStartTimeMat?.value, selEndTimeMat?.value, selectedInfoMat, btnContinueMat);
  });

  datePickerMat?.addEventListener("change", () => {
    if (selectedMaterialId) loadMaterialSlots(datePickerMat.value);
  });

  btnContinueMat?.addEventListener("click", () => {
    const date     = datePickerMat?.value;
    const startVal = selStartTimeMat?.value;
    const endVal   = selEndTimeMat?.value;
    if (!date || !startVal || !endVal || !selectedMaterialId) return;

    const range = getSlotsInRange(allSlotsMatData, startVal, endVal);
    if (!range.length) return;

    pendingMatReservation = { date, slots: range, materialId: selectedMaterialId };

    matGrupo.value      = "";
    matAsignatura.value = "";
    matProfesor.value   = "";
    matComentario.value = "";
    matError.textContent = "";

    matResumenInfo.innerHTML = `
      <strong style="font-size:1rem;">${selectedMaterialLabel}</strong><br>
      <span style="color:#4338ca;">${date}</span>
      · <span style="color:#667eea;">${startVal} – ${endVal}</span>
      ${range.length > 1
        ? `<br><span style="font-size:.8rem;color:#6b7280;">${range.length} franjas · 1 unidad por franja</span>`
        : ""}`;

    modalReservaMat.style.display = "flex";
  });

  btnCancelMatModal?.addEventListener("click", () => {
    modalReservaMat.style.display = "none";
  });

  modalReservaMat?.addEventListener("click", (e) => {
    if (e.target === modalReservaMat) modalReservaMat.style.display = "none";
  });

  btnConfirmMatModal?.addEventListener("click", async () => {
    if (!pendingMatReservation) return;
    matError.textContent = "";
    btnConfirmMatModal.disabled = true;
    btnConfirmMatModal.textContent = "Reservando...";

    const { date, slots, materialId } = pendingMatReservation;
    const items = [{ resource_id: materialId, quantity: 1 }];

    const body = {
      date,
      slots: slots.map(s => ({ slot_id: s.slot_id, items })),
      grupo:                matGrupo.value.trim()       || null,
      asignatura:           matAsignatura.value.trim()  || null,
      profesor_responsable: matProfesor.value.trim()    || null,
      comentario:           matComentario.value.trim()  || null,
    };

    const r = await mockFetch("/reservations", {
      method: "POST",
      body: JSON.stringify(body),
    });

    const out = await r.json().catch(() => ({}));
    btnConfirmMatModal.disabled = false;
    btnConfirmMatModal.textContent = "Confirmar reserva";

    if (!r.ok) {
      matError.textContent = out?.message || "Error al reservar.";
      return;
    }

    modalReservaMat.style.display = "none";
    window.MOCK?.toast("Reserva creada correctamente. Email de confirmación enviado (simulado).");
    setTimeout(() => { window.location.href = "misreservas.html"; }, 900);
  });

  /* ====================================================
     INIT
  ==================================================== */
  if (datePicker) {
    datePicker.min   = formatToday();
    datePicker.value = formatToday();
    loadFechaSlots(datePicker.value);

    datePicker.addEventListener("change", () => {
      if (isPastDate(datePicker.value)) datePicker.value = formatToday();
      loadFechaSlots(datePicker.value);
    });
  }

  if (datePickerMat) {
    datePickerMat.min   = formatToday();
    datePickerMat.value = formatToday();
  }

  activateTab("fecha");

  tabMaterial?.addEventListener("click", () => {
    if (!allMaterials.length) loadMaterials();
  });

});
