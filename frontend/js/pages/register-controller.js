// ============================================================================
// ARCHIVO: register-controller.js
// QUÉ HACE: Valida y envía el formulario de creación de cuenta (register.html)
//           y guarda la sesión inicial cuando el registro tiene éxito.
// SECCIONES:
//   1. Inicialización del marco y alternadores de contraseña
//   2. Validación de coincidencia de contraseñas y envío del formulario
// ============================================================================

import { registerUser } from "../api/auth-api.js";
import { initPageShell } from "../components/app-shell.js";
import { initPasswordToggles } from "../components/password-toggle.js";
import {
  saveSessionUser,
  saveToken,
} from "../storage/session-store.js";
import { getFriendlyErrorMessage } from "../utils/error-messages.js";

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
    saveSessionUser(result.user);
    message.textContent = "Cuenta creada. Revisa tu correo para verificarla.";
    message.classList.add("is-success");
    window.location.href = "./verify-email.html";
  } catch (error) {
    message.textContent = getFriendlyErrorMessage(error);
    message.classList.add("is-error");
    submitButton.disabled = false;
  }
});
