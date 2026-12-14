import { loginUser } from "../api/auth.api.js";
import { initPageShell } from "../components/pageShell.js";
import {
  saveRefreshToken,
  saveSessionUser,
  saveToken,
} from "../storage/sessionToken.js";
import { getFriendlyErrorMessage } from "../utils/errors.js";
import { initPasswordToggles } from "../components/passwordToggle.js";

initPageShell();
initPasswordToggles();

const form = document.getElementById("loginForm");
const message = document.getElementById("loginMessage");
const submitButton = document.getElementById("loginSubmit");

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
