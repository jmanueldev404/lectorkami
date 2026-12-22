// Solicitud de enlace para recuperar contraseña (forgot-password.html).

import { requestPasswordReset } from "../api/auth-api.js";
import { getFriendlyErrorMessage } from "../utils/error-messages.js";

// Solicitud de enlace de recuperación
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
