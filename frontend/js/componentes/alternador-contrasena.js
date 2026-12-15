// ============================================================================
// ARCHIVO: alternador-contrasena.js
// QUÉ HACE: Activa los botones para mostrar u ocultar la contraseña en los
//           formularios de inicio de sesión, registro y restablecimiento.
// SECCIONES:
//   1. Enlace de eventos para alternar tipo de campo e icono
// ============================================================================

// === SECCIÓN 1: ALTERNADOR DE VISIBILIDAD DE CONTRASEÑA ===
export function initPasswordToggles(root = document) {
  root.querySelectorAll("[data-password-toggle]").forEach((button) => {
    const input = document.getElementById(button.dataset.passwordToggle);
    const icon = button.querySelector(".icon");
    if (!input || !icon) return;

    button.addEventListener("click", () => {
      const shouldReveal = input.type === "password";
      input.type = shouldReveal ? "text" : "password";

      const label = shouldReveal ? "Ocultar contraseña" : "Mostrar contraseña";
      button.setAttribute("aria-label", label);
      button.setAttribute("title", label);
      button.setAttribute("aria-pressed", String(shouldReveal));

      icon.classList.toggle("icon--eye", !shouldReveal);
      icon.classList.toggle("icon--eye-off", shouldReveal);
    });
  });
}
