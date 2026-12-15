// ============================================================================
// ARCHIVO: controlador-recuperar-clave.js
// QUÉ HACE: Gestiona el formulario de solicitud de enlace para recuperar la
//           contraseña (forgot-password.html).
// SECCIONES:
//   1. Envío del correo electrónico al endpoint de recuperación
// ============================================================================

import { requestPasswordReset } from "../servicios-api/api-autenticacion.js";
import { getFriendlyErrorMessage } from "../utilidades/mensajes-de-error.js";

// === SECCIÓN 1: SOLICITUD DE ENLACE DE RECUPERACIÓN ===
const form = document.getElementById("resetRequestForm");
const button = document.getElementById("resetRequestSubmit");
const message = document.getElementById("resetRequestMessage");

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  button.disabled = true;
  message.classList.remove("is-error", "is-success");

  try {
    const email = new FormData(form).get("email").trim();
    await requestPasswordReset(email);
    message.textContent =
      "Si el correo está registrado, recibirás un enlace para elegir una contraseña nueva.";
    message.classList.add("is-success");
  } catch (error) {
    message.textContent = getFriendlyErrorMessage(error);
    message.classList.add("is-error");
    button.disabled = false;
  }
});
