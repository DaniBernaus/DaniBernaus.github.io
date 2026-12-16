/* ============================================================
   ADMIN-ESPACIOS-DEMO.JS — adaptado de
   resources/views/Admin/gestion/espacios.blade.php.
     - @foreach de espacios -> tabla pintada por JS desde mockFetch.
     - Formularios POST de página completa -> mockFetch + re-render.
     - Subida de imagen deshabilitada (no hay backend que la guarde).
   ============================================================ */

document.addEventListener("DOMContentLoaded", () => {

  const tbody      = document.getElementById("tbodyEspacios");
  const formSearch = document.getElementById("formSearchEspacios");
  const formCrear  = document.getElementById("formCrearEspacio");
  const btnClear   = document.getElementById("btnClearFilter");
  const searchNom  = document.getElementById("searchNom");

  const modal        = document.getElementById("modalEdit");
  const formEdit      = document.getElementById("formEdit");
  const btnCancelEdit = document.getElementById("btnCancelEdit");
  let editingId = null;

  const PAGE_SIZE = 8;
  let page = 0;
  let currentRows = [];

  async function safeJson(res) {
    try { return await res.json(); } catch { return {}; }
  }

  function renderPagination(total) {
    const totalPages = Math.max(Math.ceil(total / PAGE_SIZE), 1);
    let bar = document.getElementById("espaciosPagination");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "espaciosPagination";
      bar.style.cssText = "display:flex;align-items:center;justify-content:space-between;padding:.6rem 0;";
      document.getElementById("table-espacios").closest("div").after(bar);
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
    if (!currentRows.length) {
      tbody.innerHTML = `<tr><td colspan="7" style="padding:1rem;color:#6b7280;">No hay espacios.</td></tr>`;
      renderPagination(0);
      return;
    }
    const totalPages = Math.max(Math.ceil(currentRows.length / PAGE_SIZE), 1);
    if (page >= totalPages) page = totalPages - 1;
    if (page < 0) page = 0;
    const pageRows = currentRows.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

    tbody.innerHTML = pageRows.map(e => `
      <tr>
        <td><span style="color:#9ca3af;font-size:.8rem;">—</span></td>
        <td>${e.id}</td>
        <td>
          <strong>${e.name}</strong>
          ${e.descripcion ? `<br><span style="font-size:.78rem;color:#6b7280;">${e.descripcion.slice(0, 40)}</span>` : ""}
        </td>
        <td>${e.ubicacion || "—"}</td>
        <td>${e.total_units}</td>
        <td>${e.active ? `<span class="pill ok">Activo</span>` : `<span class="pill inactive">Pausado</span>`}</td>
        <td>
          <button type="button" class="btn-action btn-reactivate" data-edit="${e.id}">Editar</button>
          ${e.active
            ? `<button type="button" class="btn-action btn-pause" data-pause="${e.id}">Pausar</button>`
            : `<button type="button" class="btn-action btn-reactivate" data-reactivate="${e.id}">Reactivar</button>`}
          <button type="button" class="btn-action btn-delete" data-delete="${e.id}">Eliminar</button>
        </td>
      </tr>`).join("");

    tbody.querySelectorAll("[data-edit]").forEach(btn => {
      btn.addEventListener("click", () => {
        const item = currentRows.find(r => r.id == btn.dataset.edit);
        if (item) openEditModal(item);
      });
    });
    tbody.querySelectorAll("[data-pause]").forEach(btn => {
      btn.addEventListener("click", () => setActivo(btn.dataset.pause, false));
    });
    tbody.querySelectorAll("[data-reactivate]").forEach(btn => {
      btn.addEventListener("click", () => setActivo(btn.dataset.reactivate, true));
    });
    tbody.querySelectorAll("[data-delete]").forEach(btn => {
      btn.addEventListener("click", () => deleteEspacio(btn.dataset.delete));
    });

    renderPagination(currentRows.length);
  }

  async function load(nom) {
    tbody.innerHTML = `<tr><td colspan="7" style="padding:1rem;color:#6b7280;">Cargando...</td></tr>`;
    const url = "Admin/gestion/espacios" + (nom ? `?nom=${encodeURIComponent(nom)}` : "");
    const res = await mockFetch(url);
    const data = await safeJson(res);
    currentRows = data.espacios || [];
    page = 0;
    renderRows();
  }

  async function setActivo(id, activo) {
    const res = await mockFetch(`Admin/gestion/espacios/${activo ? "reactivar" : "pausar"}/${id}`, { method: "POST" });
    const data = await safeJson(res);
    if (!res.ok) { window.MOCK?.toast(data?.message || "Error"); return; }
    window.MOCK?.toast(data.message || "Actualizado.");
    load(searchNom.value.trim());
  }

  async function deleteEspacio(id) {
    if (!confirm("¿Eliminar este espacio?")) return;
    const res = await mockFetch(`Admin/gestion/espacios/eliminar/${id}`, { method: "POST" });
    const data = await safeJson(res);
    if (!res.ok) { window.MOCK?.toast(data?.message || "Error"); return; }
    window.MOCK?.toast(data.message || "Espacio eliminado.");
    load(searchNom.value.trim());
  }

  function openEditModal(item) {
    editingId = item.id;
    document.getElementById("editNom").value = item.name;
    document.getElementById("editCapacidad").value = item.total_units;
    document.getElementById("editDescripcion").value = item.descripcion || "";
    document.getElementById("editUbicacion").value = item.ubicacion || "";
    modal.classList.add("open");
  }
  function closeEditModal() {
    modal.classList.remove("open");
    editingId = null;
  }
  btnCancelEdit?.addEventListener("click", closeEditModal);
  modal?.addEventListener("click", (e) => { if (e.target === modal) closeEditModal(); });

  formEdit?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!editingId) return;
    const body = {
      nom: document.getElementById("editNom").value,
      capacidad: document.getElementById("editCapacidad").value,
      descripcion: document.getElementById("editDescripcion").value,
      ubicacion: document.getElementById("editUbicacion").value,
    };
    const res = await mockFetch(`Admin/gestion/espacios/actualizar/${editingId}`, { method: "POST", body: JSON.stringify(body) });
    const data = await safeJson(res);
    if (!res.ok) { window.MOCK?.toast(data?.message || "Error al actualizar."); return; }
    window.MOCK?.toast(data.message || "Espacio actualizado.");
    closeEditModal();
    load(searchNom.value.trim());
  });

  formSearch?.addEventListener("submit", (e) => {
    e.preventDefault();
    load(searchNom.value.trim());
  });

  btnClear?.addEventListener("click", () => {
    searchNom.value = "";
    load("");
  });

  formCrear?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(formCrear);
    const body = {
      nom: (fd.get("nom") || "").trim(),
      capacidad: fd.get("capacidad") || "1",
      ubicacion: fd.get("ubicacion") || "",
      descripcion: fd.get("descripcion") || "",
    };
    if (!body.nom) { window.MOCK?.toast("El nombre es obligatorio."); return; }
    const res = await mockFetch("Admin/gestion/espacios", { method: "POST", body: JSON.stringify(body) });
    const data = await safeJson(res);
    if (!res.ok) { window.MOCK?.toast(data?.message || "Error al crear el espacio."); return; }
    window.MOCK?.toast(data.message || "Espacio creado correctamente.");
    formCrear.reset();
    load(searchNom.value.trim());
  });

  load("");
});
