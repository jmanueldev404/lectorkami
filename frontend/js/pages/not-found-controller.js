import { initPageShell } from "../components/app-shell.js";

initPageShell();

document.getElementById("goBackButton")?.addEventListener("click", () => {
  if (window.history.length > 1 && document.referrer) {
    window.history.back();
    return;
  }

  window.location.assign(new URL("./index.html", document.baseURI));
});
