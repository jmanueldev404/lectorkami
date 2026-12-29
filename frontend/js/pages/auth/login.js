// Coordina el inicio de sesión (login.html).

import { appUrl, getFriendlyErrorMessage } from "../../core/helpers.js";
import { loginUser } from "../../api/auth.js";
import { loadLayout } from "../../layout/loader.js";
import { initPasswordToggles } from "../../core/password-toggle.js";
import {
  saveSessionUser,
  saveToken,
} from "../../core/session.js";

// Inicialización
loadLayout();
initPasswordToggles();

const form = document.getElementById("loginForm");
const message = document.getElementById("loginMessage");
const submitButton = document.getElementById("loginSubmit");

// Envío del formulario
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  message.textContent = "";
  message.classList.remove("is-error", "is-success");
  submitButton.disabled = true;

  const formData = new FormData(form);

  try {
    const result = await loginUser({
      login: formData.get("login").trim(),
      password: formData.get("password"),
    });
    saveToken(result.tokens.access_token);
    saveSessionUser(result.user);
    message.textContent = "Listo. Abriendo tu página de inicio...";
    message.classList.add("is-success");
    window.location.href = appUrl("index.html");
  } catch (error) {
    message.textContent = getFriendlyErrorMessage(error);
    message.classList.add("is-error");
    submitButton.disabled = false;
  }
});
