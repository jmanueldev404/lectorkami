// Inicializa el marco compartido y el botón volver en la página 404.
import { loadLayout } from "../layout/loader.js";

loadLayout();

document.getElementById("goBackButton")?.addEventListener("click", () => {
  if (window.history.length > 1 && document.referrer) {
    window.history.back();
    return;
  }

  window.location.assign(new URL("./index.html", document.baseURI));
});
