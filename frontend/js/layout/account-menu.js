// Menú desplegable de cuenta: avatar, datos básicos, copia de ID y cierre de sesión.

import { fetchCurrentUser, logoutUser } from "../api/auth.js";
import {
  clearToken,
  hasSession,
  getSessionUser,
  saveSessionUser,
} from "../core/session.js";
import { appUrl, safeHttpUrl, cloneTemplate, getFriendlyErrorMessage } from "../core/helpers.js";
import "../core/loading.js";

// Copia texto al portapapeles.
async function copyTextToClipboard(value) {
  if (navigator.clipboard?.writeText && window.isSecureContext) {
    await navigator.clipboard.writeText(value);
    return;
  }

  const input = document.createElement("textarea");
  input.value = value;
  input.setAttribute("readonly", "");
  input.style.position = "fixed";
  input.style.opacity = "0";
  document.body.append(input);
  input.select();
  const copied = document.execCommand("copy");
  input.remove();
  if (!copied) throw new Error("No se pudo copiar el ID");
}

// Muestra el avatar o el fallback en un contenedor.
function setAvatar(slot, url) {
  const image = slot.querySelector("img");
  const fallback = slot.querySelector(".account-menu-avatar-fallback");
  const safeAvatar = safeHttpUrl(url);
  image.hidden = !safeAvatar;
  fallback.hidden = Boolean(safeAvatar);
  if (safeAvatar) image.src = safeAvatar;
}

// Activa el botón para copiar el ID de cuenta.
function bindCopyAccountId(copyButton, panel) {
  const status = panel.querySelector(".account-menu-copy-status");
  const icon = copyButton.querySelector(".account-menu-copy-icon");

  return copyTextToClipboard(copyButton.dataset.accountId || "")
    .then(() => {
      copyButton.classList.add("is-copied");
      copyButton.setAttribute("aria-label", "ID de cuenta copiado");
      copyButton.title = "Copiado";
      icon?.classList.replace("icon--copy", "icon--check");
      if (status) {
        status.textContent = "ID copiado";
        status.hidden = false;
      }
      window.setTimeout(() => {
        if (!copyButton.isConnected) return;
        copyButton.classList.remove("is-copied");
        copyButton.setAttribute("aria-label", "Copiar ID de cuenta");
        copyButton.title = "Copiar ID de cuenta";
        icon?.classList.replace("icon--check", "icon--copy");
        if (status) status.hidden = true;
      }, 1800);
    })
    .catch(() => {
      if (status) {
        status.textContent = "No se pudo copiar el ID";
        status.hidden = false;
      }
    });
}

// Inicializa el menú desplegable de cuenta.
export function initAccountMenu(container) {
  const menuTemplate = cloneTemplate("templateAccountMenu");
  if (!menuTemplate) return;
  container.append(menuTemplate);

  const menu = container.querySelector(".account-menu");
  const button = container.querySelector("#accountMenuButton");
  const panel = container.querySelector("#accountMenuPanel");
  const cachedUser = getSessionUser();

  function setOpen(isOpen) {
    if (isOpen) {
      window.dispatchEvent(new CustomEvent("lectorkami:close-popovers", { detail: "account" }));
    }
    panel.hidden = !isOpen;
    button.setAttribute("aria-expanded", String(isOpen));
  }

  function renderAccountMenu(user, statusMessage = "") {
    const username = user?.username || "";
    const createdAt = user?.created_at ? new Date(user.created_at) : null;
    const memberSince = createdAt && !Number.isNaN(createdAt.getTime())
      ? createdAt.toLocaleDateString("es-CO", { month: "short", year: "numeric" })
      : "";
    button.setAttribute(
      "aria-label",
      username ? `Abrir menú de cuenta de ${username}` : "Abrir menú de cuenta",
    );
    const isLoading = !user && statusMessage === "__loading__";
    panel.querySelector("[data-account-loading]").hidden = !isLoading;
    panel.querySelector("[data-account-error]").hidden = Boolean(user) || isLoading;
    panel.querySelector("[data-account-error-message]").textContent = statusMessage;
    const accountContent = panel.querySelector("[data-account-content]");
    accountContent.hidden = !user;
    if (!user) return;

    const displayName = username ? `@${username}` : "Mi cuenta";
    const nameElement = panel.querySelector("[data-account-username]");
    nameElement.textContent = displayName;
    nameElement.title = displayName;
    panel.querySelector("[data-account-email]").textContent = user.email || "";
    panel.querySelector("[data-account-email]").hidden = !user.email;
    panel.querySelector(".account-menu-verified").hidden = !user.is_verified;
    const since = panel.querySelector("[data-account-since]");
    since.hidden = !memberSince;
    panel.querySelector("[data-account-since-label]").textContent = memberSince ? `Desde ${memberSince}` : "";

    const accountIdButton = panel.querySelector("[data-copy-account-id]");
    accountIdButton.hidden = !user.uuid;
    accountIdButton.dataset.accountId = user.uuid || "";
    panel.querySelector("[data-account-id]").textContent = user.uuid || "";
    const bio = user.bio?.trim() || "";
    const bioElement = panel.querySelector("[data-account-bio]");
    bioElement.textContent = bio;
    bioElement.hidden = !bio;
    panel.querySelector("[data-public-profile]").href = username
      ? appUrl(`pages/account/profile.html?username=${encodeURIComponent(username)}`)
      : appUrl("pages/account/profile.html");
    const status = panel.querySelector("[data-account-status]");
    status.textContent = statusMessage === "__loading__" ? "" : statusMessage;
    status.hidden = !statusMessage || statusMessage === "__loading__";
    setAvatar(button.querySelector(".account-avatar"), user.avatar_url);
    setAvatar(panel.querySelector(".account-menu-avatar-wrap"), user.avatar_url);
  }

  renderAccountMenu(cachedUser, cachedUser ? "" : "__loading__");

  window.addEventListener("lectorkami:close-popovers", (event) => {
    if (event.detail !== "account" && !panel.hidden) setOpen(false);
  });

  button.addEventListener("click", (event) => {
    event.stopPropagation();
    setOpen(panel.hidden);
  });

  document.addEventListener("click", (event) => {
    if (!menu.contains(event.target)) setOpen(false);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !panel.hidden) {
      setOpen(false);
      button.focus();
    }
  });

  container.addEventListener("click", async (event) => {
    const clickedElement = event.target instanceof Element ? event.target : null;
    const copyButton = clickedElement?.closest("[data-copy-account-id]");
    if (copyButton instanceof HTMLButtonElement) {
      await bindCopyAccountId(copyButton, panel);
      return;
    }

    if (!clickedElement?.closest("#accountLogoutButton")) return;

    try {
      if (hasSession()) await logoutUser();
    } catch {
      // Cierra la sesión local incluso si el servidor no responde ahora.
    } finally {
      clearToken();
      window.location.href = appUrl("index.html");
    }
  });

  document.addEventListener("lectorkami:profile-updated", (event) => {
    const user = event.detail;
    if (!user?.username) return;
    saveSessionUser(user);
    renderAccountMenu(user);
  });

  (async function loadAccountDetails() {
    try {
      const freshUser = await fetchCurrentUser();
      saveSessionUser(freshUser);
      renderAccountMenu(freshUser);
    } catch (error) {
      if (!hasSession()) return;
      renderAccountMenu(
        cachedUser,
        cachedUser
          ? `No pudimos actualizar los datos de tu cuenta. ${getFriendlyErrorMessage(error)}`
          : getFriendlyErrorMessage(error),
      );
    }
  })();
}
