// Verifica el correo electrónico usando el token recibido en la URL.
import { appUrl, getFriendlyErrorMessage } from "../../core/helpers.js";
import { confirmEmailVerification } from "../../api/auth.js";
import { loadLayout } from "../../layout/loader.js";
import { getSessionUser, saveSessionUser } from "../../core/session.js";
import { createLoadingBar } from "../../core/loading.js";

loadLayout();

const message = document.getElementById("verifyEmailMessage");
const actions = document.getElementById("verifyEmailActions");
const settingsLink = document.getElementById("verifyEmailSettingsLink");
const loginLink = document.getElementById("verifyEmailLoginLink");
const token = new URLSearchParams(window.location.search).get("token");
const hasCachedSession = Boolean(getSessionUser());

settingsLink.hidden = !hasCachedSession;
loginLink.hidden = hasCachedSession;
actions.hidden = false;

if (!token) {
  message.textContent = hasCachedSession
    ? "Si necesitas otro enlace, puedes solicitarlo desde Ajustes de cuenta."
    : "Abre el enlace que enviamos a tu correo. Si expiró, inicia sesión para solicitar otro desde Ajustes de cuenta.";
} else {
  message.replaceChildren(createLoadingBar("loading-bar--spaced"));
  message.setAttribute("aria-busy", "true");
  confirmEmailVerification(token)
    .then(() => {
      const user = getSessionUser();
      if (user) {
        const verifiedUser = { ...user, email_verified: true };
        saveSessionUser(verifiedUser);
        document.dispatchEvent(
          new CustomEvent("lectorkami:profile-updated", { detail: verifiedUser }),
        );
      }
      document.title = "Correo verificado — LectorKami";
      document.getElementById("verifyEmailTitle").textContent = "Correo verificado";
      message.textContent = "Correo verificado. Ya puedes continuar usando LectorKami.";
      message.removeAttribute("aria-busy");
      history.replaceState(null, "", appUrl("pages/auth/verify-email.html"));
    })
    .catch((error) => {
      message.textContent = `${getFriendlyErrorMessage(error)} Puedes solicitar otro enlace desde Ajustes de cuenta.`;
      message.removeAttribute("aria-busy");
    });
}
