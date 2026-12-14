const EYE_ICON = "./assets/icons/eye.svg";
const EYE_OFF_ICON = "./assets/icons/eye-off.svg";

export function initPasswordToggles(root = document) {
  root.querySelectorAll("[data-password-toggle]").forEach((button) => {
    const input = document.getElementById(button.dataset.passwordToggle);
    const icon = button.querySelector("img");
    if (!input || !icon) return;

    button.addEventListener("click", () => {
      const shouldReveal = input.type === "password";
      input.type = shouldReveal ? "text" : "password";
      const label = shouldReveal ? "Ocultar contraseña" : "Mostrar contraseña";
      button.setAttribute("aria-label", label);
      button.setAttribute("title", label);
      button.setAttribute("aria-pressed", String(shouldReveal));
      icon.src = shouldReveal ? EYE_OFF_ICON : EYE_ICON;
    });
  });
}
