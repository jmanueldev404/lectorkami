// Renderiza perfiles públicos y muestra avisos privados al propietario.
import { fetchCurrentUser } from "../api/auth-api.js";
import { fetchUserProfile } from "../api/users-api.js";
import { initPageShell } from "../components/app-shell.js";
import { clearToken, hasSession } from "../storage/session-store.js";
import { safeHttpUrl } from "../utils/html-url-helpers.js";
import { getFriendlyErrorMessage } from "../utils/error-messages.js";

const hasStoredSession = hasSession();
const requestedUsername = new URLSearchParams(window.location.search).get("username")?.trim();

if (!hasStoredSession && !requestedUsername) {
  window.location.replace("./login.html");
}

initPageShell();

const profileLoadMessage = document.getElementById("profileLoadMessage");

function renderAvatar(user) {
  const avatar = document.getElementById("profileAvatar");
  const initial = (user?.username || "?").trim().charAt(0).toLocaleUpperCase("es-CO");
  avatar.replaceChildren();

  const fallback = document.createElement("span");
  fallback.className = "profile-avatar-fallback";
  fallback.textContent = initial;
  avatar.append(fallback);

  const imageUrl = safeHttpUrl(user?.avatar_url);
  if (!imageUrl) return;
  const image = document.createElement("img");
  image.src = imageUrl;
  image.alt = "";
  image.addEventListener("error", () => image.remove(), { once: true });
  avatar.append(image);
}

function renderBanner(user) {
  const banner = document.getElementById("profileBanner");
  const imageUrl = safeHttpUrl(user?.banner_url);
  if (!imageUrl) return;
  const image = document.createElement("img");
  image.className = "profile-banner-image";
  image.src = imageUrl;
  image.alt = "";
  image.addEventListener("error", () => image.remove(), { once: true });
  banner.prepend(image);
}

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

async function loadProfile() {
  try {
    let viewer = null;
    if (hasStoredSession) {
      try {
        viewer = await fetchCurrentUser();
      } catch (error) {
        if (!requestedUsername && error?.status === 401) {
          clearToken();
          window.location.replace("./login.html");
          return;
        }
        if (!requestedUsername) throw error;
      }
    }

    const username = requestedUsername || viewer?.username;
    if (!username) {
      window.location.replace("./login.html");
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
