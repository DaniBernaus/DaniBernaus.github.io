/* ============================================================
   PERFIL-DEMO.JS — adaptado del script inline de
   resources/views/Profesors/perfil.blade.php.
     - los valores iniciales de los campos (antes inyectados por
       Blade con {{ $user->... }}) se rellenan aquí desde
       window.MOCK.TEACHER / window.MOCK.state.profile
     - fetch('/Profesors/perfil', ...) -> mockFetch(...)
   ============================================================ */

document.addEventListener("DOMContentLoaded", () => {

  const inpNom     = document.getElementById("inpNom");
  const inpEmail   = document.getElementById("inpEmail");
  const inpCorreo  = document.getElementById("inpCorreo");

  if (window.MOCK) {
    const { TEACHER, state } = window.MOCK;
    if (inpNom)    inpNom.value    = state.profile.nom || TEACHER.nom;
    if (inpEmail)  inpEmail.value  = TEACHER.email;
    if (inpCorreo) inpCorreo.value = state.profile.correo_notificaciones || TEACHER.email;
  }

  function showAlert(msg, type) {
    const box = document.getElementById("alertBox");
    box.textContent = msg;
    box.className = "alert " + type;
    box.style.display = "block";
    setTimeout(() => { box.style.display = "none"; }, 4000);
  }

  async function apiPost(payload) {
    const res = await mockFetch("/Profesors/perfil", {
      method: "POST",
      body: JSON.stringify(payload)
    });
    return res.json();
  }

  document.getElementById("btnGuardarDatos").addEventListener("click", async function() {
    this.disabled = true;
    try {
      const data = await apiPost({
        nom: document.getElementById("inpNom").value.trim(),
        correo_notificaciones: document.getElementById("inpCorreo").value.trim()
      });
      if (data.ok) showAlert("Datos guardados correctamente.", "success");
      else showAlert(data.error || "Error al guardar.", "error");
    } catch(e) {
      showAlert("Error de conexión.", "error");
    } finally {
      this.disabled = false;
    }
  });

  document.getElementById("btnGuardarPass").addEventListener("click", async function() {
    const actual     = document.getElementById("inpActual").value;
    const nueva      = document.getElementById("inpNueva").value;
    const confirmar  = document.getElementById("inpConfirmar").value;

    if (!actual || !nueva) {
      showAlert("Rellena todos los campos de contraseña.", "error");
      return;
    }
    if (nueva !== confirmar) {
      showAlert("Las contraseñas no coinciden.", "error");
      return;
    }
    if (nueva.length < 6) {
      showAlert("La nueva contraseña debe tener al menos 6 caracteres.", "error");
      return;
    }

    this.disabled = true;
    try {
      const data = await apiPost({
        contrasenya_actual: actual,
        nueva_contrasenya: nueva
      });
      if (data.ok) {
        showAlert("Contraseña cambiada correctamente (simulado).", "success");
        document.getElementById("inpActual").value = "";
        document.getElementById("inpNueva").value = "";
        document.getElementById("inpConfirmar").value = "";
      } else {
        showAlert(data.error || "Error al cambiar contraseña.", "error");
      }
    } catch(e) {
      showAlert("Error de conexión.", "error");
    } finally {
      this.disabled = false;
    }
  });

});
