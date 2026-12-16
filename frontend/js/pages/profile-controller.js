// ============================================================================
// ARCHIVO: profile-controller.js
// QUÉ HACE: Gestiona la página de perfil (profile.html): vista pública por
//           usuario (?username=...) y panel de edición propia (avatar, portada
//           con vista previa en vivo y biografía con contador de caracteres).
// SECCIONES:
//   1. Verificación inicial de sesión y referencias del DOM
//   2. Renderizado del avatar, portada, datos y contador de biografía
//   3. Carga del perfil y manejo de formularios de actualización
// ============================================================================

import { fetchCurrentUser } from "../api/auth-api.js";
import {
  fetchUserProfile,
  updateMyProfile,
  uploadMyAvatar,
  uploadMyBanner,
} from "../api/users-api.js";
import { initPageShell } from "../components/app-shell.js";
import {
  clearToken,
  getRefreshToken,
  getToken,
  saveSessionUser,
} from "../storage/session-store.js";
import { escapeHtml, safeHttpUrl } from "../utils/html-url-helpers.js";
import { getFriendlyErrorMessage } from "../utils/error-messages.js";

// === SECCIÓN 1: VERIFICACIÓN INICIAL Y REFERENCIAS ===
const hasSession = Boolean(getToken() || getRefreshToken());
const requestedUsername = new URLSearchParams(window.location.search).get("username")?.trim();

if (!hasSession && !requestedUsername) {
  window.location.replace("./login.html");
}

initPageShell();

const profileForm = document.getElementById("profileForm");
const avatarForm = document.getElementById("avatarForm");
const bannerForm = document.getElementById("bannerForm");
const avatarInput = document.getElementById("profileAvatarFile");
const bannerInput = document.getElementById("profileBannerFile");
const profileBio = document.getElementById("profileBio");
const bioCounter = document.getElementById("profileBioCounter");
const profileMessage = document.getElementById("profileMessage");
const profileLoadMessage = document.getElementById("profileLoadMessage");
const profileSubmit = document.getElementById("profileSubmit");
const avatarSubmit = document.getElementById("avatarSubmit");
const bannerSubmit = document.getElementById("bannerSubmit");
const profileEditorModal = document.getElementById("profileEditorModal");
const profileEditToggle = document.getElementById("profileEditToggle");
const profileEditClose = document.getElementById("profileEditClose");
let currentUser = null;
let isProfileEditing = false;

function setProfileEditing(isEditing, isOwner = Boolean(currentUser)) {
  isProfileEditing = Boolean(isEditing && isOwner);
  profileEditToggle.hidden = !isOwner;
  profileEditToggle.setAttribute("aria-expanded", String(isProfileEditing));
  if (isProfileEditing && !profileEditorModal.open) profileEditorModal.showModal();
  if (!isProfileEditing && profileEditorModal.open) profileEditorModal.close();
}

function showMessage(message, type = "") {
  profileMessage.textContent = message;
  profileMessage.hidden = !message;
  profileMessage.classList.remove("is-error", "is-success");
  if (type) profileMessage.classList.add(type);
}

function updateBioCounter() {
  if (!bioCounter || !profileBio) return;
  bioCounter.textContent = `${profileBio.value.length} / 1000 caracteres`;
}

// === SECCIÓN 2: RENDERIZADO DE AVATAR, PORTADA Y PERFIL ===
function renderAvatar(user, previewObjectUrl = "") {
  const avatar = document.getElementById("profileAvatar");
  const initial = (user?.username || user?.email || "?")
    .trim()
    .charAt(0)
    .toLocaleUpperCase("es-CO");

  avatar.replaceChildren();
  const fallback = document.createElement("span");
  fallback.className = "profile-avatar-fallback";
  fallback.textContent = initial;
  avatar.append(fallback);

  const imageUrl = previewObjectUrl || safeHttpUrl(user?.avatar_url);
  if (!imageUrl) return;

  const image = document.createElement("img");
  image.src = imageUrl;
  image.alt = "";
  image.addEventListener("error", () => image.remove(), { once: true });
  avatar.append(image);
}

function renderBanner(user, previewObjectUrl = "") {
  const banner = document.getElementById("profileBanner");
  banner.querySelector(":scope > .profile-banner-image")?.remove();

  const imageUrl = previewObjectUrl || safeHttpUrl(user?.banner_url);
  if (!imageUrl) return;

  banner.insertAdjacentHTML(
    "afterbegin",
    `<img class="profile-banner-image" src="${escapeHtml(imageUrl)}" alt="" />`,
  );
  banner.querySelector(":scope > .profile-banner-image")?.addEventListener(
    "error",
    (event) => event.currentTarget.remove(),
    { once: true },
  );
}

function renderProfile(user, { isOwner }) {
  currentUser = user;
  document.title = `${isOwner ? "Mi perfil" : `Perfil de ${user.username}`} — LectorKami`;
  document.getElementById("profileUsername").textContent = user.username;

  const email = document.getElementById("profileEmail");
  email.textContent = isOwner ? user.email || "" : "";
  document.getElementById("profileEmailRow").hidden = !isOwner || !user.email;

  const profileUuid = document.getElementById("profileUuid");
  profileUuid.textContent = user.uuid || "";
  profileUuid.hidden = !user.uuid;
  document.getElementById("profileUuidRow").hidden = !user.uuid;

  profileBio.value = user.bio || "";
  updateBioCounter();

  document.getElementById("profileBioPreview").textContent =
    user.bio?.trim() || "Aún no has agregado una presentación.";

  const verifiedBadge = document.getElementById("profileVerified");
  verifiedBadge.hidden = !user.is_verified;

  setProfileEditing(isProfileEditing, isOwner);
  profileMessage.hidden = true;
  profileLoadMessage.hidden = true;

  const createdAt = user.created_at ? new Date(user.created_at) : null;
  document.getElementById("profileMemberSince").textContent =
    createdAt && !Number.isNaN(createdAt.getTime())
      ? createdAt.toLocaleDateString("es-CO", { month: "long", year: "numeric" })
      : "—";

  renderAvatar(user);
  renderBanner(user);
}

function saveUpdatedProfile(profile) {
  currentUser = { ...currentUser, ...profile };
  saveSessionUser(currentUser);
  renderProfile(currentUser, { isOwner: true });
  document.dispatchEvent(
    new CustomEvent("lectorkami:profile-updated", { detail: currentUser }),
  );
}

// === SECCIÓN 3: CARGA Y ENVÍO DE FORMULARIOS ===
async function loadProfile() {
  try {
    let viewer = null;
    if (hasSession) {
      try {
        viewer = await fetchCurrentUser();
      } catch (error) {
        if (!requestedUsername) {
          if (error?.status === 401) {
            clearToken();
            window.location.replace("./login.html");
            return;
          }
          throw error;
        }
      }
    }

    const profileUsername = requestedUsername || viewer?.username;
    if (!profileUsername) {
      window.location.replace("./login.html");
      return;
    }

    const profile = await fetchUserProfile(profileUsername);
    const isOwner =
      viewer?.username?.toLocaleLowerCase("es-CO") ===
      profile.username.toLocaleLowerCase("es-CO");
    const fullUser = isOwner ? { ...viewer, ...profile } : profile;

    if (isOwner) saveSessionUser(fullUser);
    renderProfile(fullUser, { isOwner });

    if (isOwner) {
      profileSubmit.disabled = false;
      avatarSubmit.disabled = !avatarInput.files.length;
      bannerSubmit.disabled = !bannerInput.files.length;
    }
  } catch (error) {
    document.getElementById("profileUsername").textContent = "Perfil no disponible";
    document.getElementById("profileBioPreview").textContent = "";
    profileLoadMessage.textContent = getFriendlyErrorMessage(error);
    profileLoadMessage.classList.add("is-error");
    profileLoadMessage.hidden = false;
  }
}

profileEditToggle.addEventListener("click", () => {
  if (!isProfileEditing) showMessage("");
  setProfileEditing(!isProfileEditing);
});
profileEditClose.addEventListener("click", () => profileEditorModal.close());
profileEditorModal.addEventListener("close", () => {
  isProfileEditing = false;
  profileEditToggle.setAttribute("aria-expanded", "false");
});

profileBio?.addEventListener("input", updateBioCounter);

profileForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  profileSubmit.disabled = true;
  showMessage("");

  try {
    const profile = await updateMyProfile({
      bio: profileBio.value.trim() || null,
    });
    saveUpdatedProfile(profile);
    showMessage("Guardamos los cambios de tu perfil.", "is-success");
  } catch (error) {
    document.getElementById("profileUsername").textContent = "Perfil no disponible";
    document.getElementById("profileBioPreview").textContent = "";
    profileMessage.hidden = false;
    showMessage(getFriendlyErrorMessage(error), "is-error");
  } finally {
    profileSubmit.disabled = false;
  }
});

function bindAssetUpload({ form, input, submitButton, upload, onPreview, successMessage }) {
  let previewUrl = "";

  input.addEventListener("change", () => {
    submitButton.disabled = !input.files.length;
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      previewUrl = "";
    }
    const file = input.files[0];
    if (file && currentUser) {
      previewUrl = URL.createObjectURL(file);
      onPreview(currentUser, previewUrl);
    }
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const file = input.files[0];
    if (!file) return;

    submitButton.disabled = true;
    showMessage("");

    try {
      const profile = await upload(file);
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        previewUrl = "";
      }
      saveUpdatedProfile(profile);
      form.reset();
      showMessage(successMessage, "is-success");
    } catch (error) {
      showMessage(getFriendlyErrorMessage(error), "is-error");
    } finally {
      submitButton.disabled = !input.files.length;
    }
  });
}

bindAssetUpload({
  form: avatarForm,
  input: avatarInput,
  submitButton: avatarSubmit,
  upload: uploadMyAvatar,
  onPreview: renderAvatar,
  successMessage: "Actualizamos tu foto de perfil.",
});

bindAssetUpload({
  form: bannerForm,
  input: bannerInput,
  submitButton: bannerSubmit,
  upload: uploadMyBanner,
  onPreview: renderBanner,
  successMessage: "Actualizamos la portada de tu perfil.",
});

if (hasSession || requestedUsername) loadProfile();
