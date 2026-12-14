import { fetchCurrentUser } from "../api/auth.api.js";
import { fetchUserProfile, updateMyProfile, uploadMyAvatar, uploadMyBanner } from "../api/users.api.js";
import { initPageShell } from "../components/pageShell.js";
import { clearToken, getToken, saveSessionUser } from "../storage/sessionToken.js";
import { escapeHtml, safeHttpUrl } from "../utils/dom.js";
import { getFriendlyErrorMessage } from "../utils/errors.js";

const hasSession = Boolean(getToken());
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
const profileMessage = document.getElementById("profileMessage");
const profileSubmit = document.getElementById("profileSubmit");
const avatarSubmit = document.getElementById("avatarSubmit");
const bannerSubmit = document.getElementById("bannerSubmit");
let currentUser = null;

function showMessage(message, type = "") {
  profileMessage.textContent = message;
  profileMessage.hidden = !message;
  profileMessage.classList.remove("is-error", "is-success");
  if (type) profileMessage.classList.add(type);
}

function renderAvatar(user) {
  const avatar = document.getElementById("profileAvatar");
  const initial = (user.username || user.email || "?")
    .trim()
    .charAt(0)
    .toLocaleUpperCase("es-CO");

  avatar.replaceChildren();
  const fallback = document.createElement("span");
  fallback.className = "profile-avatar-fallback";
  fallback.textContent = initial;
  avatar.append(fallback);

  const safeAvatar = safeHttpUrl(user.avatar_url);
  if (!safeAvatar) return;

  const image = document.createElement("img");
  image.src = safeAvatar;
  image.alt = "";
  image.addEventListener("error", () => image.remove(), { once: true });
  avatar.append(image);
}

function renderBanner(user) {
  const banner = document.getElementById("profileBanner");
  banner.querySelector(":scope > .profile-banner-image")?.remove();
  const safeBanner = safeHttpUrl(user.banner_url);
  if (!safeBanner) return;

  banner.insertAdjacentHTML(
    "afterbegin",
    `<img class="profile-banner-image" src="${escapeHtml(safeBanner)}" alt="" />`,
  );
  banner.querySelector(":scope > .profile-banner-image")?.addEventListener("error", (event) => {
    event.currentTarget.remove();
  });
}

function renderProfile(user, { isOwner }) {
  currentUser = user;
  document.title = `${isOwner ? "Mi perfil" : `Perfil de ${user.username}`} — LectorKami`;
  document.getElementById("profileUsername").textContent = user.username;
  const email = document.getElementById("profileEmail");
  email.textContent = isOwner ? user.email || "" : "";
  email.hidden = !isOwner || !user.email;
  profileBio.value = user.bio || "";
  document.getElementById("profileBioPreview").textContent =
    user.bio?.trim() || "Aún no has agregado una presentación.";
  const verifiedBadge = document.getElementById("profileVerified");
  verifiedBadge.hidden = !user.is_verified;
  document.getElementById("profileEditor").hidden = !isOwner;
  document.querySelector(".profile-content-grid").hidden = !isOwner;
  profileMessage.hidden = !isOwner;
  const createdAt = user.created_at ? new Date(user.created_at) : null;
  document.getElementById("profileMemberSince").textContent =
    createdAt && !Number.isNaN(createdAt.getTime())
      ? `En LectorKami desde ${createdAt.toLocaleDateString("es-CO", { month: "long", year: "numeric" })}`
      : "";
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
    const isOwner = viewer?.username?.toLocaleLowerCase("es-CO") ===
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
    showMessage(getFriendlyErrorMessage(error), "is-error");
  }
}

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
    showMessage(getFriendlyErrorMessage(error), "is-error");
  } finally {
    profileSubmit.disabled = false;
  }
});

function bindAssetUpload({ form, inputId, submitButton, upload, successMessage }) {
  const input = document.getElementById(inputId);
  input.addEventListener("change", () => {
    submitButton.disabled = !input.files.length;
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const file = input.files[0];
    if (!file) return;

    submitButton.disabled = true;
    showMessage("");

    try {
      const profile = await upload(file);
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
  inputId: "profileAvatarFile",
  submitButton: avatarSubmit,
  upload: uploadMyAvatar,
  successMessage: "Actualizamos tu foto de perfil.",
});

bindAssetUpload({
  form: bannerForm,
  inputId: "profileBannerFile",
  submitButton: bannerSubmit,
  upload: uploadMyBanner,
  successMessage: "Actualizamos la portada de tu perfil.",
});

if (hasSession || requestedUsername) loadProfile();
