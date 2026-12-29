// Valida y envía el registro de cuenta (register.html).

import { appUrl, getFriendlyErrorMessage } from "../../core/helpers.js";
import { registerUser } from "../../api/auth.js";
import { loadLayout } from "../../layout/loader.js";
import { initPasswordToggles } from "../../core/password-toggle.js";
import {
  saveSessionUser,
  saveToken,
} from "../../core/session.js";

// Inicialización
loadLayout();
initPasswordToggles();

const form = document.getElementById("registerForm");
const message = document.getElementById("registerMessage");
const submitButton = document.getElementById("registerSubmit");

// Validación y registro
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
    window.location.href = appUrl("pages/auth/verify-email.html");
  } catch (error) {
    message.textContent = getFriendlyErrorMessage(error);
    message.classList.add("is-error");
    submitButton.disabled = false;
  }
});
