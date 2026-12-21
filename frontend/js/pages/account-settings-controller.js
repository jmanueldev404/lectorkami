import { fetchCurrentUser, requestEmailVerification } from "../api/auth-api.js";
import { updateMyProfile, uploadMyAvatar, uploadMyBanner } from "../api/users-api.js";
import { initPageShell } from "../components/app-shell.js";
import { clearToken, hasSession, saveSessionUser } from "../storage/session-store.js";
import { getFriendlyErrorMessage } from "../utils/error-messages.js";

initPageShell();

if (!hasSession()) {
  window.location.replace("./login.html");
}

const profileForm = document.getElementById("profileForm");
const profileBio = document.getElementById("profileBio");
const profileBioCounter = document.getElementById("profileBioCounter");
const profileSubmit = document.getElementById("profileSubmit");
const profileMessage = document.getElementById("profileMessage");
const verificationPending = document.getElementById("verificationPending");
const verificationComplete = document.getElementById("verificationComplete");
const verificationMessage = document.getElementById("verificationMessage");
const requestVerificationButton = document.getElementById("requestVerificationButton");
const publicProfileLink = document.getElementById("publicProfileLink");

let currentUser = null;

function showMessage(element, message, kind = "") {
  element.textContent = message;
  element.hidden = !message;
  element.classList.remove("is-error", "is-success");
  if (kind) element.classList.add(kind);
}

function renderVerificationState(user) {
  const accountEmail = document.getElementById("accountEmail");
  accountEmail.classList.remove("skeleton-lines");
  accountEmail.replaceChildren(document.createTextNode(user.email || "No hay correo asociado."));
  verificationPending.hidden = Boolean(user.email_verified);
  verificationComplete.hidden = !user.email_verified;
  requestVerificationButton.hidden = Boolean(user.email_verified);
}

function saveCurrentUser(user) {
  currentUser = { ...currentUser, ...user };
  saveSessionUser(currentUser);
  renderVerificationState(currentUser);
  publicProfileLink.href = `./profile.html?username=${encodeURIComponent(currentUser.username)}`;
  publicProfileLink.hidden = false;
  document.dispatchEvent(
    new CustomEvent("lectorkami:profile-updated", { detail: currentUser }),
  );
}

function updateBioCounter() {
  profileBioCounter.textContent = `${profileBio.value.length} / 1000 caracteres`;
}

async function loadSettings() {
  try {
    currentUser = await fetchCurrentUser();
    profileBio.value = currentUser.bio || "";
    updateBioCounter();
    profileSubmit.disabled = false;
    renderVerificationState(currentUser);
    publicProfileLink.href = `./profile.html?username=${encodeURIComponent(currentUser.username)}`;
    publicProfileLink.hidden = false;
    saveSessionUser(currentUser);
  } catch (error) {
    if (error?.status === 401) {
      clearToken();
      window.location.replace("./login.html");
      return;
    }
    showMessage(profileMessage, getFriendlyErrorMessage(error), "is-error");
    const accountEmail = document.getElementById("accountEmail");
    accountEmail.classList.remove("skeleton-lines");
    accountEmail.textContent = "";
  }
}

profileBio.addEventListener("input", updateBioCounter);

profileForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  profileSubmit.disabled = true;
  showMessage(profileMessage, "");
  try {
    const user = await updateMyProfile({ bio: profileBio.value.trim() || null });
    saveCurrentUser(user);
    showMessage(profileMessage, "Guardamos los cambios de tu perfil.", "is-success");
  } catch (error) {
    showMessage(profileMessage, getFriendlyErrorMessage(error), "is-error");
  } finally {
    profileSubmit.disabled = false;
  }
});

requestVerificationButton.addEventListener("click", async () => {
  requestVerificationButton.disabled = true;
  showMessage(verificationMessage, "");
  try {
    await requestEmailVerification(currentUser.email);
    requestVerificationButton.textContent = "Reenviar enlace";
    showMessage(
      verificationMessage,
      "Si la cuenta necesita verificación, enviamos un enlace a tu correo.",
      "is-success",
    );
  } catch (error) {
    showMessage(verificationMessage, getFriendlyErrorMessage(error), "is-error");
  } finally {
    requestVerificationButton.disabled = false;
  }
});

function bindAssetUpload(formId, inputId, buttonId, upload, successMessage) {
  const form = document.getElementById(formId);
  const input = document.getElementById(inputId);
  const button = document.getElementById(buttonId);

  input.addEventListener("change", () => {
    button.disabled = !input.files.length;
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const file = input.files[0];
    if (!file) return;
    button.disabled = true;
    showMessage(profileMessage, "");
    try {
      const user = await upload(file);
      saveCurrentUser(user);
      form.reset();
      showMessage(profileMessage, successMessage, "is-success");
    } catch (error) {
      showMessage(profileMessage, getFriendlyErrorMessage(error), "is-error");
    } finally {
      button.disabled = !input.files.length;
    }
  });
}

bindAssetUpload(
  "avatarForm",
  "profileAvatarFile",
  "avatarSubmit",
  uploadMyAvatar,
  "Actualizamos tu foto de perfil.",
);
bindAssetUpload(
  "bannerForm",
  "profileBannerFile",
  "bannerSubmit",
  uploadMyBanner,
  "Actualizamos la portada de tu perfil.",
);

loadSettings();
