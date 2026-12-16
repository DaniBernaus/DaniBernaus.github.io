/* ============================================================
   ADMIN-USUARIOS-DEMO.JS — adaptado del panel de administración
   real (resources/views/Admin/gestion/usuarios.blade.php).

   La vista real es un listado renderizado por Blade con formularios
   POST de página completa (@foreach + <form method="POST"> por fila).
   Aquí no hay servidor: la tabla se pinta con JS a partir de
   window.MOCK (vía mockFetch a las mismas rutas "/Admin/gestion/usuarios...")
   y cada acción (crear / buscar / pausar / reactivar / eliminar)
   llama a mockFetch y vuelve a pintar la tabla, en vez de recargar
   la página.
   ============================================================ */

document.addEventListener("DOMContentLoaded", () => {

  const tbody       = document.getElementById("tbodyUsuarios");
  const formSearch  = document.getElementById("formSearchUsuarios");
  const formCrear   = document.getElementById("formCrearUsuario");
  const btnClear    = document.getElementById("btnClearFilter");
  const searchNom   = document.getElementById("searchNom");

  const PAGE_SIZE = 6;
  let page = 0;
  let currentRows = [];

  async function safeJson(res) {
    try { return await res.json(); } catch { return {}; }
  }

  function rolLabel(rol) {
    return rol === "admin" ? "admin" : "profe";
  }

  function renderPagination(total) {
    const totalPages = Math.max(Math.ceil(total / PAGE_SIZE), 1);
    let bar = document.getElementById("usuariosPagination");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "usuariosPagination";
      bar.style.cssText = "display:flex;align-items:center;justify-content:space-between;padding:.6rem 0;";
      document.getElementById("table-usuarios").closest("div").after(bar);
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
      tbody.innerHTML = `<tr><td colspan="6" style="padding:1rem;color:#6b7280;">No hay usuarios.</td></tr>`;
      renderPagination(0);
      return;
    }
    const totalPages = Math.max(Math.ceil(currentRows.length / PAGE_SIZE), 1);
    if (page >= totalPages) page = totalPages - 1;
    if (page < 0) page = 0;
    const pageRows = currentRows.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

    tbody.innerHTML = pageRows.map(u => `
      <tr>
        <td>${u.id}</td>
        <td>${u.nom}</td>
        <td>${u.email}</td>
        <td>${rolLabel(u.rol)}</td>
        <td>${u.activo ? "si" : "no"}</td>
        <td>
          ${u.activo
            ? `<button type="button" class="btn-action btn-pause" data-pause="${u.id}">Pausar</button>`
            : `<button type="button" class="btn-action btn-reactivate" data-reactivate="${u.id}">Reactivar</button>`}
          <button type="button" class="btn-action btn-delete" data-delete="${u.id}">Eliminar</button>
        </td>
      </tr>`).join("");

    tbody.querySelectorAll("[data-pause]").forEach(btn => {
      btn.addEventListener("click", () => setActivo(btn.dataset.pause, false));
    });
    tbody.querySelectorAll("[data-reactivate]").forEach(btn => {
      btn.addEventListener("click", () => setActivo(btn.dataset.reactivate, true));
    });
    tbody.querySelectorAll("[data-delete]").forEach(btn => {
      btn.addEventListener("click", () => deleteUser(btn.dataset.delete));
    });

    renderPagination(currentRows.length);
  }

  async function load(nom) {
    tbody.innerHTML = `<tr><td colspan="6" style="padding:1rem;color:#6b7280;">Cargando...</td></tr>`;
    const url = "Admin/gestion/usuarios" + (nom ? `?nom=${encodeURIComponent(nom)}` : "");
    const res = await mockFetch(url);
    const data = await safeJson(res);
    currentRows = data.users || [];
    page = 0;
    renderRows();
  }

  async function setActivo(id, activo) {
    const res = await mockFetch(`Admin/gestion/usuarios/${activo ? "reactivar" : "pausar"}/${id}`, { method: "POST" });
    const data = await safeJson(res);
    if (!res.ok) { window.MOCK?.toast(data?.message || "Error"); return; }
    window.MOCK?.toast(data.message || "Actualizado.");
    load(searchNom.value.trim());
  }

  async function deleteUser(id) {
    if (!confirm("¿Eliminar este usuario?")) return;
    const res = await mockFetch(`Admin/gestion/usuarios/eliminar/${id}`, { method: "POST" });
    const data = await safeJson(res);
    if (!res.ok) { window.MOCK?.toast(data?.message || "Error"); return; }
    window.MOCK?.toast(data.message || "Usuario eliminado.");
    load(searchNom.value.trim());
  }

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
      email: (fd.get("email") || "").trim(),
      rol: fd.get("rol") || "profe",
      contrasenya: fd.get("contrasenya") || "",
    };
    const res = await mockFetch("Admin/gestion/usuarios", { method: "POST", body: JSON.stringify(body) });
    const data = await safeJson(res);
    if (!res.ok) { window.MOCK?.toast(data?.message || "Error al crear el usuario."); return; }
    window.MOCK?.toast(data.message || "Usuario creado correctamente.");
    formCrear.reset();
    load(searchNom.value.trim());
  });

  load("");
});
