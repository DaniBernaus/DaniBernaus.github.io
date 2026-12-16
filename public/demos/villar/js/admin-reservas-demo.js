/* ============================================================
   ADMIN-RESERVAS-DEMO.JS — adaptado de
   resources/views/Admin/gestion/reservas.blade.php.
     - El filtro original es un <form method="GET"> de página completa
       -> aquí se intercepta el submit y se llama a mockFetch con la
       misma query string.
     - "Eliminar" abre un modal pidiendo motivo (obligatorio, igual que
       el original) y "Confirmar dev." cambia el estado directamente.
   ============================================================ */

document.addEventListener("DOMContentLoaded", () => {

  const tbody        = document.getElementById("tbodyReservas");
  const formFiltro    = document.getElementById("formFiltroReservas");
  const btnClear      = document.getElementById("btnClearFilter");
  const countLabel    = document.getElementById("reservasCount");

  const modalDelete    = document.getElementById("modalDelete");
  const formDelete      = document.getElementById("formDelete");
  const motivoInput     = document.getElementById("motivoInput");
  const btnCancelDelete = document.getElementById("btnCancelDelete");
  let deletingId = null;

  const PAGE_SIZE = 10;
  let page = 0;
  let currentRows = [];

  async function safeJson(res) {
    try { return await res.json(); } catch { return {}; }
  }

  function statusPill(status) {
    if (status === "activa") return `<span class="pill ok">Activa</span>`;
    if (status === "pendiente_devolucion") return `<span class="pill warn">Pend. dev.</span>`;
    return `<span class="pill inactive">Finalizada</span>`;
  }

  function renderPagination(total) {
    const totalPages = Math.max(Math.ceil(total / PAGE_SIZE), 1);
    let bar = document.getElementById("reservasPagination");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "reservasPagination";
      bar.style.cssText = "display:flex;align-items:center;justify-content:space-between;padding:.6rem 0;";
      document.getElementById("table-reservas").closest("div").after(bar);
    }
    if (total <= PAGE_SIZE) { bar.innerHTML = ""; return; }
    bar.innerHTML = `
      <button class="btn btn-prev" type="button">&larr; Anterior</button>
      <span class="page-info" style="font-size:.85rem;color:#6b7280;">Página ${page + 1} de ${totalPages} &middot; ${total} registros</span>
      <button class="btn btn-next" type="button">Siguiente &rarr;</button>`;
    bar.querySelector(".btn-prev").disabled = page === 0;
    bar.querySelector(".btn-next").disabled = page >= totalPages - 1;
    bar.querySelector(".btn-prev").addEventListener("click", () => { page--; renderRows(); });
    bar.querySelector(".btn-next").addEventListener("click", () => { page++; renderRows(); });
  }

  function renderRows() {
    countLabel.textContent = `Gestión de reservas · ${currentRows.length} resultado/s`;

    if (!currentRows.length) {
      tbody.innerHTML = `<tr><td colspan="9" style="padding:1rem;color:#6b7280;">No hay reservas.</td></tr>`;
      renderPagination(0);
      return;
    }
    const totalPages = Math.max(Math.ceil(currentRows.length / PAGE_SIZE), 1);
    if (page >= totalPages) page = totalPages - 1;
    if (page < 0) page = 0;
    const pageRows = currentRows.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

    tbody.innerHTML = pageRows.map(r => `
      <tr>
        <td>${r.id}</td>
        <td>${r.user}</td>
        <td>${r.date}</td>
        <td>${r.start_time.slice(0, 5)} – ${r.end_time.slice(0, 5)}</td>
        <td>${statusPill(r.status)}</td>
        <td>
          ${r.grupo
            ? `<span style="font-size:.82rem;">${r.grupo}</span>${r.asignatura ? `<br><span style="font-size:.78rem;color:#6b7280;">${r.asignatura}</span>` : ""}`
            : `<span style="color:#9ca3af;">—</span>`}
        </td>
        <td>${(r.items || []).map(i => i.name).join("<br>")}</td>
        <td>${(r.items || []).map(i => i.quantity).join("<br>")}</td>
        <td>
          <button type="button" class="btn-action btn-delete" data-delete="${r.id}">Eliminar</button>
          ${r.status !== "finalizada"
            ? `<button type="button" class="btn-action btn-pause" data-confirm="${r.id}">Confirmar dev.</button>`
            : ""}
        </td>
      </tr>`).join("");

    tbody.querySelectorAll("[data-delete]").forEach(btn => {
      btn.addEventListener("click", () => openDeleteModal(btn.dataset.delete));
    });
    tbody.querySelectorAll("[data-confirm]").forEach(btn => {
      btn.addEventListener("click", () => confirmarDevolucion(btn.dataset.confirm));
    });

    renderPagination(currentRows.length);
  }

  function buildQuery() {
    const fd = new FormData(formFiltro);
    const params = new URLSearchParams();
    ["nom", "estado", "fecha_desde", "fecha_hasta"].forEach((k) => {
      const v = (fd.get(k) || "").trim();
      if (v) params.set(k, v);
    });
    return params.toString();
  }

  async function load() {
    tbody.innerHTML = `<tr><td colspan="9" style="padding:1rem;color:#6b7280;">Cargando...</td></tr>`;
    const qs = buildQuery();
    const res = await mockFetch("Admin/gestion/reservas" + (qs ? "?" + qs : ""));
    const data = await safeJson(res);
    currentRows = data.reservas || [];
    page = 0;
    renderRows();
  }

  function openDeleteModal(id) {
    deletingId = id;
    motivoInput.value = "";
    modalDelete.classList.add("open");
  }
  function closeDeleteModal() {
    modalDelete.classList.remove("open");
    deletingId = null;
  }
  btnCancelDelete?.addEventListener("click", closeDeleteModal);
  modalDelete?.addEventListener("click", (e) => { if (e.target === modalDelete) closeDeleteModal(); });

  formDelete?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!deletingId) return;
    const motivo = motivoInput.value.trim();
    if (!motivo) return;
    const res = await mockFetch(`Admin/gestion/reservas/eliminar/${deletingId}`, {
      method: "POST",
      body: JSON.stringify({ motivo }),
    });
    const data = await safeJson(res);
    if (!res.ok) { window.MOCK?.toast(data?.message || "Error al eliminar."); return; }
    window.MOCK?.toast(data.message || "Reserva eliminada.");
    closeDeleteModal();
    load();
  });

  async function confirmarDevolucion(id) {
    if (!confirm("¿Confirmar devolución?")) return;
    const res = await mockFetch(`Admin/gestion/reservas/confirmar-devolucion/${id}`, { method: "POST" });
    const data = await safeJson(res);
    if (!res.ok) { window.MOCK?.toast(data?.message || "Error"); return; }
    window.MOCK?.toast(data.message || "Devolución confirmada.");
    load();
  }

  formFiltro?.addEventListener("submit", (e) => {
    e.preventDefault();
    load();
  });

  btnClear?.addEventListener("click", () => {
    formFiltro.reset();
    load();
  });

  load();
});
