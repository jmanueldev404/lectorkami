import { fetchCurrentUser, requestEmailVerification } from "../api/auth-api.js";
import { updateMyProfile, uploadMyAvatar, uploadMyBanner } from "../api/users-api.js";
import { initPageShell } from "../components/app-shell.js";
import { clearToken, hasSession, saveSessionUser } from "../storage/session-store.js";
import { getFriendlyErrorMessage } from "../utils/error-messages.js";
import { safeHttpUrl } from "../utils/html-url-helpers.js";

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
const accountPreview = document.getElementById("accountPreview");
const previewUsername = document.getElementById("settingsPreviewUsername");
const previewHandle = document.getElementById("settingsPreviewHandle");
const previewBio = document.getElementById("settingsPreviewBio");
const previewAvatar = document.getElementById("settingsPreviewAvatar");
const previewAvatarFallback = document.getElementById("settingsPreviewAvatarFallback");
const previewBanner = document.getElementById("settingsPreviewBanner");
const accountAvatarPreview = document.getElementById("accountAvatarPreview");
const accountAvatarFallback = document.querySelector(".account-asset-avatar-fallback");
const accountBannerPreview = document.getElementById("accountBannerPreview");
const accountBannerFallback = document.querySelector(".account-asset-banner-fallback");

let currentUser = null;
let avatarObjectUrl = "";
let bannerObjectUrl = "";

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

function setPreviewImage(image, fallback, url, fallbackText = "") {
  const safeUrl = typeof url === "string" && url.startsWith("blob:") ? url : safeHttpUrl(url);
  image.hidden = !safeUrl;
  if (safeUrl) image.src = safeUrl;
  else image.removeAttribute("src");
  if (fallback) {
    fallback.hidden = Boolean(safeUrl);
    if (fallbackText) fallback.textContent = fallbackText;
  }
}

function renderAccountPreview(user) {
  const username = user.username || "";
  const initial = username.trim().charAt(0).toLocaleUpperCase("es-CO") || "L";
  accountPreview.removeAttribute("aria-busy");
  previewUsername.classList.remove("skeleton-text-line");
  previewUsername.textContent = username;
  previewHandle.textContent = username ? `@${username}` : "";
  previewBio.textContent = user.bio?.trim() || "Sin presentación todavía.";
  previewAvatarFallback.classList.remove("skeleton-avatar");

  setPreviewImage(previewAvatar, previewAvatarFallback, user.avatar_url, initial);
  setPreviewImage(accountAvatarPreview, accountAvatarFallback, user.avatar_url);
  setPreviewImage(previewBanner, null, user.banner_url);
  setPreviewImage(accountBannerPreview, accountBannerFallback, user.banner_url);
}

function showSelectedImage(kind, file) {
  const previousUrl = kind === "avatar" ? avatarObjectUrl : bannerObjectUrl;
  if (previousUrl) URL.revokeObjectURL(previousUrl);
  const objectUrl = URL.createObjectURL(file);
  if (kind === "avatar") {
    avatarObjectUrl = objectUrl;
    setPreviewImage(previewAvatar, previewAvatarFallback, objectUrl, previewUsername.textContent.trim().charAt(0).toLocaleUpperCase("es-CO") || "L");
    setPreviewImage(accountAvatarPreview, accountAvatarFallback, objectUrl);
    return;
  }
  bannerObjectUrl = objectUrl;
  setPreviewImage(previewBanner, null, objectUrl);
  setPreviewImage(accountBannerPreview, accountBannerFallback, objectUrl);
}

function saveCurrentUser(user) {
  currentUser = { ...currentUser, ...user };
  saveSessionUser(currentUser);
  renderVerificationState(currentUser);
  renderAccountPreview(currentUser);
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
    document.getElementById("avatarPickButton").disabled = false;
    document.getElementById("bannerPickButton").disabled = false;
    renderVerificationState(currentUser);
    renderAccountPreview(currentUser);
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
    accountPreview.removeAttribute("aria-busy");
    previewUsername.classList.remove("skeleton-text-line");
    previewUsername.textContent = "Perfil no disponible";
    previewBio.textContent = "";
    const accountEmail = document.getElementById("accountEmail");
    accountEmail.classList.remove("skeleton-lines");
    accountEmail.textContent = "";
  }
}

profileBio.addEventListener("input", () => {
  updateBioCounter();
  previewBio.textContent = profileBio.value.trim() || "Sin presentación todavía.";
});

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

function bindAssetUpload(formId, inputId, buttonId, pickerId, kind, upload, successMessage) {
  const form = document.getElementById(formId);
  const input = document.getElementById(inputId);
  const button = document.getElementById(buttonId);
  const pickerButton = document.getElementById(pickerId);

  pickerButton.addEventListener("click", () => input.click());

  input.addEventListener("change", () => {
    const file = input.files[0];
    button.disabled = !file;
    button.hidden = !file;
    pickerButton.hidden = Boolean(file);
    if (file) showSelectedImage(kind, file);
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
      button.hidden = true;
      pickerButton.hidden = false;
      if (kind === "avatar" && avatarObjectUrl) {
        URL.revokeObjectURL(avatarObjectUrl);
        avatarObjectUrl = "";
      }
      if (kind === "banner" && bannerObjectUrl) {
        URL.revokeObjectURL(bannerObjectUrl);
        bannerObjectUrl = "";
      }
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
  "avatarPickButton",
  "avatar",
  uploadMyAvatar,
  "Actualizamos tu foto de perfil.",
);
bindAssetUpload(
  "bannerForm",
  "profileBannerFile",
  "bannerSubmit",
  "bannerPickButton",
  "banner",
  uploadMyBanner,
  "Actualizamos la portada de tu perfil.",
);

loadSettings();
