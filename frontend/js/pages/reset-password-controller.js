// Valida el token recibido por URL y envía la nueva contraseña en reset-password.

import { confirmPasswordReset } from "../api/auth-api.js";
import { initPasswordToggles } from "../components/password-toggle.js";
import { getFriendlyErrorMessage } from "../utils/error-messages.js";

// Lectura segura del token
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

// Confirmación de nueva contraseña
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
