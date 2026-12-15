// ============================================================================
// ARCHIVO: controlador-login.js
// QUÉ HACE: Coordina la página de inicio de sesión (login.html), envía las
//           credenciales al backend y guarda los tokens al autenticar.
// SECCIONES:
//   1. Inicialización del marco y alternador de contraseña
//   2. Envío del formulario y redirección al inicio
// ============================================================================

import { loginUser } from "../servicios-api/api-autenticacion.js";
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

const form = document.getElementById("loginForm");
const message = document.getElementById("loginMessage");
const submitButton = document.getElementById("loginSubmit");

// === SECCIÓN 2: ENVÍO DEL FORMULARIO ===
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
    saveRefreshToken(result.tokens.refresh_token);
    saveSessionUser(result.user);
    message.textContent = "Listo. Abriendo tu página de inicio...";
    message.classList.add("is-success");
    window.location.href = "./index.html";
  } catch (error) {
    message.textContent = getFriendlyErrorMessage(error);
    message.classList.add("is-error");
    submitButton.disabled = false;
  }
});
