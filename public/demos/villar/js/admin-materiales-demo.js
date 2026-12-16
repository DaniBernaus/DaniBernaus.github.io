/* ============================================================
   ADMIN-MATERIALES-DEMO.JS — adaptado de
   resources/views/Admin/gestion/materiales.blade.php.
     - @foreach de materiales -> tabla pintada por JS desde mockFetch.
     - Formularios POST de página completa -> mockFetch + re-render.
     - Subida de imagen deshabilitada (no hay backend que la guarde).
   ============================================================ */

document.addEventListener("DOMContentLoaded", () => {

  const tbody      = document.getElementById("tbodyMateriales");
  const formSearch = document.getElementById("formSearchMateriales");
  const formCrear  = document.getElementById("formCrearMaterial");
  const btnClear   = document.getElementById("btnClearFilter");
  const searchNom  = document.getElementById("searchNom");
  const familiasList = document.getElementById("familias-list");

  const modal         = document.getElementById("modalEdit");
  const formEdit       = document.getElementById("formEdit");
  const btnCancelEdit  = document.getElementById("btnCancelEdit");
  let editingId = null;

  const PAGE_SIZE = 8;
  let page = 0;
  let currentRows = [];

  async function safeJson(res) {
    try { return await res.json(); } catch { return {}; }
  }

  function renderPagination(total) {
    const totalPages = Math.max(Math.ceil(total / PAGE_SIZE), 1);
    let bar = document.getElementById("materialesPagination");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "materialesPagination";
      bar.style.cssText = "display:flex;align-items:center;justify-content:space-between;padding:.6rem 0;";
      document.getElementById("table-materiales").closest("div").after(bar);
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

  function esc(s) { return (s || "").toString().replace(/"/g, "&quot;"); }

  function renderRows() {
    if (!currentRows.length) {
      tbody.innerHTML = `<tr><td colspan="8" style="padding:1rem;color:#6b7280;">No hay materiales.</td></tr>`;
      renderPagination(0);
      return;
    }
    const totalPages = Math.max(Math.ceil(currentRows.length / PAGE_SIZE), 1);
    if (page >= totalPages) page = totalPages - 1;
    if (page < 0) page = 0;
    const pageRows = currentRows.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

    tbody.innerHTML = pageRows.map(m => `
      <tr>
        <td><span style="color:#9ca3af;font-size:.8rem;">—</span></td>
        <td>${m.id}</td>
        <td>
          <strong>${m.name}</strong>
          ${m.descripcion ? `<br><span style="font-size:.78rem;color:#6b7280;">${m.descripcion.slice(0, 50)}</span>` : ""}
        </td>
        <td>${m.familia || "—"}</td>
        <td>${m.ubicacion || "—"}</td>
        <td>${m.total_units}</td>
        <td>${m.active ? `<span class="pill ok">Activo</span>` : `<span class="pill inactive">Pausado</span>`}</td>
        <td>
          <button type="button" class="btn-action btn-reactivate" data-edit="${m.id}">Editar</button>
          ${m.active
            ? `<button type="button" class="btn-action btn-pause" data-pause="${m.id}">Pausar</button>`
            : `<button type="button" class="btn-action btn-reactivate" data-reactivate="${m.id}">Reactivar</button>`}
          <button type="button" class="btn-action btn-delete" data-delete="${m.id}">Eliminar</button>
        </td>
      </tr>`).join("");

    tbody.querySelectorAll("[data-edit]").forEach(btn => {
      btn.addEventListener("click", () => {
        const m = currentRows.find(r => r.id == btn.dataset.edit);
        if (m) openEditModal(m);
      });
    });
    tbody.querySelectorAll("[data-pause]").forEach(btn => {
      btn.addEventListener("click", () => setActivo(btn.dataset.pause, false));
    });
    tbody.querySelectorAll("[data-reactivate]").forEach(btn => {
      btn.addEventListener("click", () => setActivo(btn.dataset.reactivate, true));
    });
    tbody.querySelectorAll("[data-delete]").forEach(btn => {
      btn.addEventListener("click", () => deleteMaterial(btn.dataset.delete));
    });

    renderPagination(currentRows.length);
  }

  function fillFamiliasDatalist(familias) {
    familiasList.innerHTML = (familias || []).map(f => `<option value="${esc(f)}">`).join("");
  }

  async function load(nom) {
    tbody.innerHTML = `<tr><td colspan="8" style="padding:1rem;color:#6b7280;">Cargando...</td></tr>`;
    const url = "Admin/gestion/materiales" + (nom ? `?nom=${encodeURIComponent(nom)}` : "");
    const res = await mockFetch(url);
    const data = await safeJson(res);
    currentRows = data.materiales || [];
    fillFamiliasDatalist(data.familias);
    page = 0;
    renderRows();
  }

  async function setActivo(id, activo) {
    const res = await mockFetch(`Admin/gestion/materiales/${activo ? "reactivar" : "pausar"}/${id}`, { method: "POST" });
    const data = await safeJson(res);
    if (!res.ok) { window.MOCK?.toast(data?.message || "Error"); return; }
    window.MOCK?.toast(data.message || "Actualizado.");
    load(searchNom.value.trim());
  }

  async function deleteMaterial(id) {
    if (!confirm("¿Eliminar este material?")) return;
    const res = await mockFetch(`Admin/gestion/materiales/eliminar/${id}`, { method: "POST" });
    const data = await safeJson(res);
    if (!res.ok) { window.MOCK?.toast(data?.message || "Error"); return; }
    window.MOCK?.toast(data.message || "Material eliminado.");
    load(searchNom.value.trim());
  }

  function openEditModal(m) {
    editingId = m.id;
    document.getElementById("editNom").value = m.name;
    document.getElementById("editCantidad").value = m.total_units;
    document.getElementById("editFamilia").value = m.familia || "";
    document.getElementById("editDescripcion").value = m.descripcion || "";
    document.getElementById("editUbicacion").value = m.ubicacion || "";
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
      cantidad: document.getElementById("editCantidad").value,
      familia: document.getElementById("editFamilia").value,
      descripcion: document.getElementById("editDescripcion").value,
      ubicacion: document.getElementById("editUbicacion").value,
    };
    const res = await mockFetch(`Admin/gestion/materiales/actualizar/${editingId}`, { method: "POST", body: JSON.stringify(body) });
    const data = await safeJson(res);
    if (!res.ok) { window.MOCK?.toast(data?.message || "Error al actualizar."); return; }
    window.MOCK?.toast(data.message || "Material actualizado.");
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
      cantidad: fd.get("cantidad") || "1",
      familia: fd.get("familia") || "",
      ubicacion: fd.get("ubicacion") || "",
      descripcion: fd.get("descripcion") || "",
    };
    if (!body.nom) { window.MOCK?.toast("El nombre es obligatorio."); return; }
    const res = await mockFetch("Admin/gestion/materiales", { method: "POST", body: JSON.stringify(body) });
    const data = await safeJson(res);
    if (!res.ok) { window.MOCK?.toast(data?.message || "Error al crear el material."); return; }
    window.MOCK?.toast(data.message || "Material creado correctamente.");
    formCrear.reset();
    load(searchNom.value.trim());
  });

  load("");
});
