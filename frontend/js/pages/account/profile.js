// Renderiza perfiles públicos y muestra avisos privados al propietario.
import { fetchCurrentUser, fetchUserProfile } from "../../api/auth.js";
import { loadLayout } from "../../layout/loader.js";
import { clearToken, hasSession } from "../../core/session.js";
import { appUrl, safeHttpUrl, getFriendlyErrorMessage } from "../../core/helpers.js";

const hasStoredSession = hasSession();
const requestedUsername = new URLSearchParams(window.location.search).get("username")?.trim();

if (!hasStoredSession && !requestedUsername) {
  window.location.replace(appUrl("pages/auth/login.html"));
}

loadLayout();

const profileLoadMessage = document.getElementById("profileLoadMessage");

// Muestra la foto o la inicial del usuario.
function renderAvatar(user) {
  const avatar = document.getElementById("profileAvatar");
  const imageUrl = safeHttpUrl(user?.avatar_url);
  const image = avatar.querySelector("img");
  const fallback = avatar.querySelector(".profile-avatar-fallback");
  fallback.textContent = imageUrl ? "" : (user?.username?.trim().charAt(0).toUpperCase() || "");
  fallback.hidden = Boolean(imageUrl);
  image.hidden = !imageUrl;
  if (imageUrl) image.src = imageUrl;
}

// Muestra la portada del perfil si existe.
function renderBanner(user) {
  const banner = document.getElementById("profileBanner");
  const imageUrl = safeHttpUrl(user?.banner_url);
  const image = banner.querySelector(".profile-banner-image");
  image.hidden = !imageUrl;
  if (imageUrl) image.src = imageUrl;
}

// Rellena los datos visibles del perfil.
function renderProfile(user, isOwner) {
  document.title = `${isOwner ? "Mi perfil" : `Perfil de ${user.username}`} — LectorKami`;
  document.getElementById("profileUsername").textContent = user.username;
  document.getElementById("profileUsername").classList.remove("skeleton-heading-line");
  document.getElementById("profileVerified").hidden = !user.is_verified;

  const uuid = document.getElementById("profileUuid");
  uuid.textContent = user.uuid ? `ID de lector · ${user.uuid}` : "";

  document.getElementById("profileBioPreview").textContent =
    user.bio?.trim() || "Aún no has agregado una presentación.";
  document.getElementById("profileBioPreview").removeAttribute("aria-busy");
  document.getElementById("profileVerificationNotice").hidden = !isOwner || user.email_verified;

  const createdAt = user.created_at ? new Date(user.created_at) : null;
  document.getElementById("profileMemberSince").textContent =
    createdAt && !Number.isNaN(createdAt.getTime())
      ? createdAt.toLocaleDateString("es-CO", { month: "long", year: "numeric" })
      : "—";

  renderAvatar(user);
  renderBanner(user);
}

// Carga el perfil desde la API.
async function loadProfile() {
  try {
    let viewer = null;
    if (hasStoredSession) {
      try {
        viewer = await fetchCurrentUser();
      } catch (error) {
        if (!requestedUsername && error?.status === 401) {
          clearToken();
          window.location.replace(appUrl("pages/auth/login.html"));
          return;
        }
        if (!requestedUsername) throw error;
      }
    }

    const username = requestedUsername || viewer?.username;
    if (!username) {
      window.location.replace(appUrl("pages/auth/login.html"));
      return;
    }

    const profile = await fetchUserProfile(username);
    const isOwner = viewer?.username?.toLocaleLowerCase("es-CO") ===
      profile.username.toLocaleLowerCase("es-CO");
    const visibleProfile = isOwner ? { ...viewer, ...profile } : profile;
    renderProfile(visibleProfile, isOwner);
  } catch (error) {
    document.getElementById("profileUsername").textContent = "Perfil no disponible";
    document.getElementById("profileUsername").classList.remove("skeleton-heading-line");
    document.getElementById("profileBioPreview").textContent = "";
    document.getElementById("profileBioPreview").removeAttribute("aria-busy");
    profileLoadMessage.textContent = getFriendlyErrorMessage(error);
    profileLoadMessage.classList.add("is-error");
    profileLoadMessage.hidden = false;
  }
}

loadProfile();
