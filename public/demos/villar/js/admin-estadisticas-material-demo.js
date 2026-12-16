/* ============================================================
   ADMIN-ESTADISTICAS-MATERIAL-DEMO.JS — adaptado de
   resources/views/Admin/estadisticas/material.blade.php.
     - Todos los @foreach / KPIs de Blade se pintan aquí con JS a
       partir de mockFetch("Admin/estadisticas/material?page=N"),
       que calcula todo en window.MOCK.state (ver mock-data.js).
     - "Exportar CSV" genera un CSV real en el cliente (Blob +
       <a download>) con la tabla detallada por material — no hay
       backend que genere el fichero, pero la descarga es real.
   ============================================================ */

document.addEventListener("DOMContentLoaded", () => {

  let page = 1;

  async function safeJson(res) {
    try { return await res.json(); } catch { return {}; }
  }

  function pct(part, total) {
    return total > 0 ? Math.round((part / total) * 100) : 0;
  }

  function renderBarList(container, items, valueKey, labelKey, max, colorCss) {
    if (!items.length) {
      container.innerHTML = `<p class="muted-note">Sin datos disponibles.</p>`;
      return;
    }
    container.innerHTML = items.map(it => `
      <div class="bar-row">
        <span>${it[labelKey]}</span>
        <div class="bar-track">
          <div class="bar-fill" style="width:${pct(it[valueKey], max)}%;${colorCss ? ` background:${colorCss};` : ""}"></div>
        </div>
        <strong>${it[valueKey]}</strong>
      </div>`).join("");
  }

  function tasaPill(tasa) {
    if (tasa === null || typeof tasa === "undefined") return `<span style="color:#9ca3af;">N/D</span>`;
    if (tasa == 0) return `<span class="pill ok">0%</span>`;
    if (tasa <= 15) return `<span class="pill warn">${tasa}%</span>`;
    return `<span class="pill bad">${tasa}%</span>`;
  }

  function renderDetalle(data) {
    const tbody = document.getElementById("tbodyMaterialesDetalle");
    const rows = data.materialesPaginados || [];
    if (!rows.length) {
      tbody.innerHTML = `<tr><td colspan="9" style="text-align:center; color:#9ca3af; padding:1.5rem;">No hay materiales registrados.</td></tr>`;
    } else {
      tbody.innerHTML = rows.map(m => {
        const tasa = m.total_reservas > 0 ? Math.round((m.total_averias / m.total_reservas) * 1000) / 10 : null;
        return `
        <tr>
          <td><strong>${m.name}</strong></td>
          <td>${m.total_units}</td>
          <td>${m.active ? `<span class="pill ok">Activo</span>` : `<span class="pill inactive">Inactivo</span>`}</td>
          <td>${m.total_reservas}</td>
          <td>${m.total_averias > 0 ? m.total_averias : `<span style="color:#9ca3af;">0</span>`}</td>
          <td>${m.averias_arregladas > 0 ? `<span class="pill ok">${m.averias_arregladas}</span>` : `<span style="color:#9ca3af;">—</span>`}</td>
          <td>${m.averias_pendientes > 0 ? `<span class="pill bad">${m.averias_pendientes}</span>` : `<span style="color:#9ca3af;">—</span>`}</td>
          <td>${tasaPill(tasa)}</td>
          <td>${m.ultima_averia || `<span style="color:#9ca3af;">Nunca</span>`}</td>
        </tr>`;
      }).join("");
    }

    const pagBar = document.getElementById("paginationDetalle");
    const { totalPages, total } = data.pagination;
    if (totalPages <= 1) {
      pagBar.style.display = "none";
    } else {
      pagBar.style.display = "flex";
      document.getElementById("pagInfoDetalle").textContent =
        `Página ${data.pagination.page} de ${totalPages} · ${total} materiales`;
      document.getElementById("btnPrevDetalle").disabled = data.pagination.page <= 1;
      document.getElementById("btnNextDetalle").disabled = data.pagination.page >= totalPages;
    }
  }

  function render(data) {
    document.getElementById("kpiTotalMateriales").textContent = data.totalMateriales;
    document.getElementById("kpiActivos").textContent = data.activosMateriales;
    document.getElementById("kpiInactivos").textContent = data.inactivosMateriales;
    document.getElementById("kpiInactivos").style.color = data.inactivosMateriales > 0 ? "#92400e" : "#111827";
    document.getElementById("kpiUnidades").textContent = data.totalUnidades;

    document.getElementById("kpiTotalReservas").textContent = data.totalReservas;
    document.getElementById("kpiReservasActivas").textContent = data.reservasActivas;
    document.getElementById("kpiAveriasArregladas").textContent = data.averiasArregladas;
    document.getElementById("kpiAveriasArregladasHelp").textContent = `De ${data.totalAverias} incidencias totales`;
    const kpiPend = document.getElementById("kpiAveriasPendientes");
    kpiPend.textContent = data.averiasPendientes;
    kpiPend.style.color = data.averiasPendientes > 0 ? "#991b1b" : "#166534";

    renderBarList(document.getElementById("barListMateriales"), data.statsPorMaterial, "total_reservas", "name", data.maxReservas || 1);
    renderBarList(document.getElementById("barListAverias"), data.topAverias, "total", "name", data.maxAverias || 1, "linear-gradient(90deg, #f87171, #ef4444)");
    renderBarList(document.getElementById("barListProfesores"), data.statsPorProfesor, "total_reservas", "nom", (data.statsPorProfesor[0]?.total_reservas) || 1, "linear-gradient(90deg,#818cf8,#6366f1)");

    document.getElementById("miActivos").textContent = data.activosMateriales;
    document.getElementById("miInactivos").textContent = data.inactivosMateriales;
    document.getElementById("miInactivos").style.color = data.inactivosMateriales > 0 ? "#92400e" : "";
    document.getElementById("miConAverias").textContent = data.materialesConAveriasPendientes;
    document.getElementById("miConAverias").style.color = data.materialesConAveriasPendientes > 0 ? "#991b1b" : "#166534";
    document.getElementById("miSinAverias").textContent = data.materialesSinAverias;

    document.getElementById("raTotal").textContent = data.totalAverias;
    document.getElementById("raArregladas").textContent = data.averiasArregladas;
    const raPend = document.getElementById("raPendientes");
    raPend.textContent = data.averiasPendientes;
    raPend.style.color = data.averiasPendientes > 0 ? "#991b1b" : "";

    const raTasaWrap = document.getElementById("raTasaWrap");
    if (data.totalAverias > 0) {
      const tasaPctVal = pct(data.averiasArregladas, data.totalAverias);
      raTasaWrap.style.display = "block";
      document.getElementById("raTasaBar").style.width = tasaPctVal + "%";
      document.getElementById("raTasaLabel").textContent = tasaPctVal + "% resueltas";
    } else {
      raTasaWrap.style.display = "none";
    }

    const listGrupos = document.getElementById("listGrupos");
    if (!data.statsPorGrupo.length) {
      listGrupos.innerHTML = `<p class="muted-note">Sin datos de grupos.</p>`;
    } else {
      listGrupos.innerHTML = data.statsPorGrupo.map(g => `
        <div style="display:flex;justify-content:space-between;align-items:center;padding:.4rem 0;border-bottom:1px solid #f3f4f6;">
          <div>
            <span style="font-weight:600;font-size:.88rem;">${g.grupo}</span>
            ${g.asignatura ? `<br><span style="font-size:.78rem;color:#6b7280;">${g.asignatura}</span>` : ""}
          </div>
          <strong style="color:#374151;">${g.total}</strong>
        </div>`).join("");
    }

    renderDetalle(data);
  }

  async function load() {
    const res = await mockFetch(`Admin/estadisticas/material?page=${page}`);
    const data = await safeJson(res);
    page = data.pagination.page;
    render(data);
  }

  document.getElementById("btnPrevDetalle")?.addEventListener("click", () => { page = Math.max(page - 1, 1); load(); });
  document.getElementById("btnNextDetalle")?.addEventListener("click", () => { page = page + 1; load(); });

  /* ---- Exportar CSV (real, generado en el cliente) ---- */
  function csvEscape(v) {
    const s = String(v ?? "");
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }

  document.getElementById("btnExportCsv")?.addEventListener("click", async () => {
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
