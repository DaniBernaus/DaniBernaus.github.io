/* ============================================================
   AVERIA-DEMO.JS — adaptado del script inline de
   resources/views/Profesors/averia-reporte.blade.php.
     - fetch('/api/averias/materiales' | '/api/averias') -> mockFetch(...)
   ============================================================ */

document.addEventListener("DOMContentLoaded", () => {

  async function loadMaterials() {
    try {
      const res = await mockFetch("/api/averias/materiales");
      const data = await res.json();
      const sel = document.getElementById("selMaterial");
      sel.innerHTML = '<option value="">Selecciona un material...</option>';
      data.forEach(m => {
        const opt = document.createElement("option");
        opt.value = m.id;
        opt.textContent = m.name + (m.familia ? " (" + m.familia + ")" : "");
        sel.appendChild(opt);
      });
    } catch(e) {
      document.getElementById("selMaterial").innerHTML = '<option value="">Error cargando materiales</option>';
    }
  }

  document.getElementById("formAveria").addEventListener("submit", async function(e) {
    e.preventDefault();
    const errorBox   = document.getElementById("errorBox");
    const successBox = document.getElementById("successBox");
    const btn        = document.getElementById("btnSubmit");

    errorBox.style.display = "none";
    successBox.style.display = "none";

    const resourceId = document.getElementById("selMaterial").value;
    const comentario = document.getElementById("comentario").value.trim();

    if (!resourceId) {
      errorBox.textContent = "Selecciona el material afectado.";
      errorBox.style.display = "block";
      return;
    }
    if (!comentario) {
      errorBox.textContent = "Describe el problema.";
      errorBox.style.display = "block";
      return;
    }

    btn.disabled = true;
    btn.textContent = "Enviando...";

    try {
      const res = await mockFetch("/api/averias", {
        method: "POST",
        body: JSON.stringify({ resource_id: resourceId, comentario })
      });
      const data = await res.json();

      if (data.ok) {
        successBox.style.display = "block";
        document.getElementById("selMaterial").value = "";
        document.getElementById("comentario").value = "";
        window.MOCK?.toast("Avería reportada. Notificación enviada a administración (simulado).");
      } else {
        errorBox.textContent = data.error || "Error al enviar el reporte.";
        errorBox.style.display = "block";
      }
    } catch(err) {
      errorBox.textContent = "Error de conexión. Inténtalo de nuevo.";
      errorBox.style.display = "block";
    } finally {
      btn.disabled = false;
      btn.textContent = "Enviar reporte";
    }
  });

  loadMaterials();
});
