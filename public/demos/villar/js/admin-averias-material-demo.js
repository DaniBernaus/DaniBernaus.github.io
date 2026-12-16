/* ============================================================
   ADMIN-AVERIAS-MATERIAL-DEMO.JS — adaptado de
   resources/views/Admin/averias/material.blade.php.
     - Filtro (form GET) -> mockFetch con query string.
     - "Cambiar estado" abre modal -> POST .../estado/{id}.
     - "Eliminar" borra la incidencia -> POST .../eliminar/{id}.
     - El botón "Exportar CSV" reutiliza (igual que en la vista real,
       que enlaza al mismo endpoint que estadísticas) la exportación
       de estadísticas de material en CSV, generada aquí en el cliente
       con un Blob — no hay backend que genere el fichero.
   ============================================================ */

document.addEventListener("DOMContentLoaded", () => {

  const tbody       = document.getElementById("tbodyAverias");
  const formFiltro   = document.getElementById("formFiltroAverias");
  const btnClear     = document.getElementById("btnClearFilter");
  const countLabel   = document.getElementById("averiasCount");
  const btnExportCsv = document.getElementById("btnExportCsv");

  const modalEstado        = document.getElementById("modalEstado");
  const formEstado          = document.getElementById("formEstado");
  const selectEstado        = document.getElementById("selectEstado");
  const comentarioAdminInput = document.getElementById("comentarioAdminInput");
  const btnCancelEstado     = document.getElementById("btnCancelEstado");
  let editingId = null;

  const PAGE_SIZE = 10;
  let page = 0;
  let currentRows = [];

  async function safeJson(res) {
    try { return await res.json(); } catch { return {}; }
  }

  function estadoLabel(estado) {
    if (estado === "gestion") return `<span style="color:#d97706;font-weight:600;font-size:.85rem;">En gestión</span>`;
    if (estado === "arreglado") return `<span style="color:#16a34a;font-weight:600;font-size:.85rem;">Arreglado</span>`;
    return `<span style="color:#6b7280;font-weight:600;font-size:.85rem;">Eliminado</span>`;
  }

  function renderPagination(total) {
    const totalPages = Math.max(Math.ceil(total / PAGE_SIZE), 1);
    let bar = document.getElementById("averiasPagination");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "averiasPagination";
      bar.style.cssText = "display:flex;align-items:center;justify-content:space-between;padding:.6rem 0;";
      document.getElementById("table-averias").closest("div").after(bar);
    }
    if (total <= PAGE_SIZE) { bar.innerHTML = ""; return; }
    bar.innerHTML = `
      <button class="btn btn-prev" type="button">&larr; Anterior</button>
      <span class="page-info" style="font-size:.85rem;color:#6b7280;">Página ${page + 1} de ${totalPages} &middot; ${total} averías</span>
      <button class="btn btn-next" type="button">Siguiente &rarr;</button>`;
    bar.querySelector(".btn-prev").disabled = page === 0;
    bar.querySelector(".btn-next").disabled = page >= totalPages - 1;
    bar.querySelector(".btn-prev").addEventListener("click", () => { page--; renderRows(); });
    bar.querySelector(".btn-next").addEventListener("click", () => { page++; renderRows(); });
  }

  function renderRows() {
    countLabel.textContent = `Recepción y seguimiento de incidencias notificadas · ${currentRows.length} resultado/s`;

    if (!currentRows.length) {
      tbody.innerHTML = `<tr><td colspan="7" style="color:#6b7280;padding:1rem;">No hay averías registradas.</td></tr>`;
      renderPagination(0);
      return;
    }
    const totalPages = Math.max(Math.ceil(currentRows.length / PAGE_SIZE), 1);
    if (page >= totalPages) page = totalPages - 1;
    if (page < 0) page = 0;
    const pageRows = currentRows.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

    tbody.innerHTML = pageRows.map(a => `
      <tr>
        <td>${a.id}</td>
        <td>${a.material}</td>
        <td>
          ${a.reporter_nom
            ? `<span style="font-size:.88rem;">${a.reporter_nom}</span>${a.reporter_email ? `<br><a href="mailto:${a.reporter_email}" style="font-size:.78rem;color:#667eea;">${a.reporter_email}</a>` : ""}`
            : `<span style="color:#9ca3af;">—</span>`}
        </td>
        <td style="color:#6b7280;font-size:.88rem;">${a.comentario || "—"}</td>
        <td>${a.created_at}</td>
        <td>${estadoLabel(a.estado)}</td>
        <td>
          <button type="button" class="btn-action btn-reactivate" data-estado="${a.id}">Cambiar estado</button>
          <button type="button" class="btn-action btn-delete" data-delete="${a.id}">Eliminar</button>
        </td>
      </tr>`).join("");

    tbody.querySelectorAll("[data-estado]").forEach(btn => {
      btn.addEventListener("click", () => {
        const a = currentRows.find(r => r.id == btn.dataset.estado);
        if (a) openEstadoModal(a);
      });
    });
    tbody.querySelectorAll("[data-delete]").forEach(btn => {
      btn.addEventListener("click", () => deleteAveria(btn.dataset.delete));
    });

    renderPagination(currentRows.length);
  }

  function buildQuery() {
    const fd = new FormData(formFiltro);
    const params = new URLSearchParams();
    ["material", "estado", "fecha_desde", "fecha_hasta"].forEach((k) => {
      const v = (fd.get(k) || "").trim();
      if (v) params.set(k, v);
    });
    return params.toString();
  }

  async function load() {
    tbody.innerHTML = `<tr><td colspan="7" style="padding:1rem;color:#6b7280;">Cargando...</td></tr>`;
    const qs = buildQuery();
    const res = await mockFetch("Admin/averias/material" + (qs ? "?" + qs : ""));
    const data = await safeJson(res);
    currentRows = data.averias || [];
    page = 0;
    renderRows();
  }

  function openEstadoModal(a) {
    editingId = a.id;
    selectEstado.value = a.estado;
    comentarioAdminInput.value = "";
    modalEstado.classList.add("open");
  }
  function closeEstadoModal() {
    modalEstado.classList.remove("open");
    editingId = null;
  }
  btnCancelEstado?.addEventListener("click", closeEstadoModal);
  modalEstado?.addEventListener("click", (e) => { if (e.target === modalEstado) closeEstadoModal(); });

  formEstado?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!editingId) return;
    const res = await mockFetch(`Admin/averias/material/estado/${editingId}`, {
      method: "POST",
      body: JSON.stringify({ estado: selectEstado.value, comentario_admin: comentarioAdminInput.value.trim() }),
    });
    const data = await safeJson(res);
    if (!res.ok) { window.MOCK?.toast(data?.message || "Error al actualizar."); return; }
    window.MOCK?.toast(data.message || "Estado actualizado.");
    closeEstadoModal();
    load();
  });

  async function deleteAveria(id) {
    if (!confirm("¿Eliminar esta avería?")) return;
    const res = await mockFetch(`Admin/averias/material/eliminar/${id}`, { method: "POST" });
    const data = await safeJson(res);
    if (!res.ok) { window.MOCK?.toast(data?.message || "Error"); return; }
    window.MOCK?.toast(data.message || "Avería eliminada.");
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

  /* ---- Exportar CSV (estadísticas de material, igual que la vista real) ---- */
  function csvEscape(v) {
    const s = String(v ?? "");
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }

  btnExportCsv?.addEventListener("click", async () => {
    const res = await mockFetch("Admin/estadisticas/material");
    const data = await safeJson(res);
    const rows = data.materialesDetallados || [];
    const header = ["Material", "Unidades", "Estado", "Reservas", "Averias totales", "Arregladas", "Pendientes", "Tasa averia (%)", "Ultima averia"];
    const lines = [header.join(",")];
    rows.forEach(m => {
      const tasa = m.total_reservas > 0 ? Math.round((m.total_averias / m.total_reservas) * 1000) / 10 : "";
      lines.push([
        csvEscape(m.name), m.total_units, m.active ? "Activo" : "Inactivo",
        m.total_reservas, m.total_averias, m.averias_arregladas, m.averias_pendientes,
        tasa, m.ultima_averia || "Nunca",
      ].join(","));
    });
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "estadisticas-material.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    window.MOCK?.toast("CSV exportado.");
  });

  load();
});
