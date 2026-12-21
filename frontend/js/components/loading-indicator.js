// Barra de carga compartida para consultas que no necesitan un esqueleto.
const LOADING_BAR_TAG = "kami-loading-bar";

if (!customElements.get(LOADING_BAR_TAG)) {
  customElements.define(
    LOADING_BAR_TAG,
    class LoadingBar extends HTMLElement {
      connectedCallback() {
        this.classList.add("loading-bar");
        this.setAttribute("role", "progressbar");
        this.setAttribute("aria-label", this.getAttribute("label") || "Cargando");
        this.setAttribute("aria-valuetext", this.getAttribute("label") || "Cargando");
      }
    },
  );
}

export function createLoadingBar(className = "") {
  const loadingBar = document.createElement(LOADING_BAR_TAG);
  className.split(/\s+/).filter(Boolean).forEach((name) => loadingBar.classList.add(name));
  return loadingBar;
}
