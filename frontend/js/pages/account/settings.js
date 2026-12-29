// Ajustes de cuenta: vista previa, imágenes, bio y verificación de correo.
import { fetchCurrentUser, requestEmailVerification, updateMyProfile, uploadMyAvatar, uploadMyBanner } from "../../api/auth.js";
import { loadLayout } from "../../layout/loader.js";
import { clearToken, hasSession, saveSessionUser } from "../../core/session.js";
import { getFriendlyErrorMessage, appUrl, safeHttpUrl } from "../../core/helpers.js";

loadLayout();

if (!hasSession()) {
  window.location.replace(appUrl("pages/auth/login.html"));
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

// Muestra un mensaje de estado en el formulario.
function showMessage(element, message, kind = "") {
  element.textContent = message;
  element.hidden = !message;
  element.classList.remove("is-error", "is-success");
  if (kind) element.classList.add(kind);
}

// Muestra el estado de verificación del correo.
function renderVerificationState(user) {
  const accountEmail = document.getElementById("accountEmail");
  accountEmail.classList.remove("skeleton-lines");
  accountEmail.replaceChildren(document.createTextNode(user.email || "No hay correo asociado."));
  verificationPending.hidden = Boolean(user.email_verified);
  verificationComplete.hidden = !user.email_verified;
  requestVerificationButton.hidden = Boolean(user.email_verified);
}

// Actualiza una imagen y su fallback de vista previa.
function setPreviewImage(image, fallback, url, fallbackText = "Sin imagen") {
  const safeUrl = typeof url === "string" && url.startsWith("blob:") ? url : safeHttpUrl(url);
  image.hidden = !safeUrl;
  if (safeUrl) image.src = safeUrl;
  else image.removeAttribute("src");
  if (fallback) {
    fallback.textContent = safeUrl ? "" : fallbackText;
    fallback.hidden = Boolean(safeUrl);
    fallback.classList.toggle("image-placeholder", !safeUrl && fallbackText === "Sin imagen");
  }
}

// Actualiza la tarjeta de vista previa del perfil.
function renderAccountPreview(user) {
  const username = user.username || "";
  const initial = username.trim().charAt(0).toUpperCase();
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

// Previsualiza una imagen recién elegida.
function showSelectedImage(kind, file) {
  const previousUrl = kind === "avatar" ? avatarObjectUrl : bannerObjectUrl;
  if (previousUrl) URL.revokeObjectURL(previousUrl);
  const objectUrl = URL.createObjectURL(file);
  if (kind === "avatar") {
    avatarObjectUrl = objectUrl;
    setPreviewImage(previewAvatar, previewAvatarFallback, objectUrl, "");
    setPreviewImage(accountAvatarPreview, accountAvatarFallback, objectUrl);
    return;
  }
  bannerObjectUrl = objectUrl;
  setPreviewImage(previewBanner, null, objectUrl);
  setPreviewImage(accountBannerPreview, accountBannerFallback, objectUrl);
}

// Sincroniza el usuario guardado en sesión.
function saveCurrentUser(user) {
  currentUser = { ...currentUser, ...user };
  saveSessionUser(currentUser);
  renderVerificationState(currentUser);
  renderAccountPreview(currentUser);
  publicProfileLink.href = appUrl(`pages/account/profile.html?username=${encodeURIComponent(currentUser.username)}`);
  publicProfileLink.hidden = false;
  document.dispatchEvent(
    new CustomEvent("lectorkami:profile-updated", { detail: currentUser }),
  );
}

// Actualiza el contador de caracteres de la bio.
function updateBioCounter() {
  profileBioCounter.textContent = `${profileBio.value.length} / 1000 caracteres`;
}

// Carga los datos actuales de la cuenta.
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
    publicProfileLink.href = appUrl(`pages/account/profile.html?username=${encodeURIComponent(currentUser.username)}`);
    publicProfileLink.hidden = false;
    saveSessionUser(currentUser);
  } catch (error) {
    if (error?.status === 401) {
      clearToken();
      window.location.replace(appUrl("pages/auth/login.html"));
      return;
    }
    showMessage(profileMessage, getFriendlyErrorMessage(error), "is-error");
    accountPreview.removeAttribute("aria-busy");
    previewUsername.classList.remove("skeleton-text-line");
    previewUsername.textContent = "Perfil no disponible";
    previewAvatarFallback.classList.remove("skeleton-avatar");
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

// Conecta el selector y subida de avatar/portada.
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
