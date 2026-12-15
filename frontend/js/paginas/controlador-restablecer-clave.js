// ============================================================================
// ARCHIVO: controlador-restablecer-clave.js
// QUÉ HACE: Valida el token recibido por URL y envía la nueva contraseña en
//           reset-password.html.
// SECCIONES:
//   1. Lectura segura del token desde la URL
//   2. Confirmación y actualización de la nueva contraseña
// ============================================================================

import { confirmPasswordReset } from "../servicios-api/api-autenticacion.js";
import { initPasswordToggles } from "../componentes/alternador-contrasena.js";
import { getFriendlyErrorMessage } from "../utilidades/mensajes-de-error.js";

// === SECCIÓN 1: LECTURA SEGURA DEL TOKEN ===
initPasswordToggles();

const params = new URLSearchParams(window.location.search);
const token = params.get("token");
if (token) {
  window.history.replaceState({}, "", window.location.pathname);
}

const confirmForm = document.getElementById("resetConfirmForm");
const button = document.getElementById("resetConfirmSubmit");
const message = document.getElementById("resetConfirmMessage");

if (!token) {
  confirmForm.hidden = true;
  document.getElementById("resetIntro").textContent =
    "Abre el enlace que recibiste por correo para cambiar tu contraseña.";
}

// === SECCIÓN 2: CONFIRMACIÓN DE NUEVA CONTRASEÑA ===
confirmForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const formData = new FormData(confirmForm);
  message.classList.remove("is-error", "is-success");

  if (formData.get("password") !== formData.get("password_confirm")) {
    message.textContent = "Las contraseñas no coinciden.";
    message.classList.add("is-error");
    return;
  }

  button.disabled = true;
  try {
    await confirmPasswordReset(token, formData.get("password"));
    message.textContent = "Contraseña actualizada. Ya puedes iniciar sesión.";
    message.classList.add("is-success");
    confirmForm.reset();
  } catch (error) {
    message.textContent = getFriendlyErrorMessage(error);
    message.classList.add("is-error");
    button.disabled = false;
  }
});
