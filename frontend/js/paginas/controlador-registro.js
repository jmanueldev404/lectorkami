// ============================================================================
// ARCHIVO: controlador-registro.js
// QUÉ HACE: Valida y envía el formulario de creación de cuenta (register.html)
//           y guarda la sesión inicial cuando el registro tiene éxito.
// SECCIONES:
//   1. Inicialización del marco y alternadores de contraseña
//   2. Validación de coincidencia de contraseñas y envío del formulario
// ============================================================================

import { registerUser } from "../servicios-api/api-autenticacion.js";
import { initPageShell } from "../componentes/marco-aplicacion.js";
import { initPasswordToggles } from "../componentes/alternador-contrasena.js";
import {
  saveRefreshToken,
  saveSessionUser,
  saveToken,
} from "../almacenamiento/sesion-local.js";
import { getFriendlyErrorMessage } from "../utilidades/mensajes-de-error.js";

// === SECCIÓN 1: INICIALIZACIÓN ===
initPageShell();
initPasswordToggles();

const form = document.getElementById("registerForm");
const message = document.getElementById("registerMessage");
const submitButton = document.getElementById("registerSubmit");

// === SECCIÓN 2: VALIDACIÓN Y REGISTRO ===
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  message.textContent = "";
  message.classList.remove("is-error", "is-success");

  const formData = new FormData(form);
  const password = formData.get("password");
  if (password !== formData.get("password_confirm")) {
    message.textContent = "Las contraseñas no coinciden.";
    message.classList.add("is-error");
    return;
  }

  submitButton.disabled = true;

  try {
    const result = await registerUser({
      username: formData.get("username").trim(),
      email: formData.get("email").trim(),
      password,
    });
    saveToken(result.tokens.access_token);
    saveRefreshToken(result.tokens.refresh_token);
    saveSessionUser(result.user);
    message.textContent = "Tu cuenta está lista. Abriendo la página de inicio...";
    message.classList.add("is-success");
    window.location.href = "./index.html";
  } catch (error) {
    message.textContent = getFriendlyErrorMessage(error);
    message.classList.add("is-error");
    submitButton.disabled = false;
  }
});
