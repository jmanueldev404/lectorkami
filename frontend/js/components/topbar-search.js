// ============================================================================
// ARCHIVO: topbar-search.js
// QUÉ HACE: Conecta el buscador global de la cabecera, muestra los botones de
//           acceso cuando no hay sesión y gestiona el menú de cuenta + campana
//           de notificaciones cuando la persona está autenticada.
// SECCIONES:
//   1. Inicialización del buscador y estado de sesión
//   2. Menú desplegable de cuenta y cierre de sesión
// ============================================================================

import { fetchCurrentUser, logoutUser } from "../api/auth-api.js";
import {
  clearToken,
  hasSession,
  getSessionUser,
  saveSessionUser,
} from "../storage/session-store.js";
import { escapeHtml, safeHttpUrl } from "../utils/html-url-helpers.js";
import { getFriendlyErrorMessage } from "../utils/error-messages.js";
import { initNotificationMenu } from "./notifications-menu.js";
import "./loading-indicator.js";

// === SECCIÓN 1: INICIALIZACIÓN DE BÚSQUEDA Y SESIÓN ===
export function initHeader() {
  const actionsContainer = document.getElementById("headerAuthActions");
  const searchMenu = document.querySelector(".header-search-menu");
  const searchPopover = document.getElementById("headerSearchPopover");
  const searchForm = document.getElementById("headerSearchForm");
  const searchInput = document.getElementById("headerSearchInput");
  const searchToggle = document.getElementById("headerSearchToggleBtn");
  const userHasSession = hasSession();

  if (actionsContainer && userHasSession) {
    initAccountMenu(actionsContainer);
    initNotificationMenu(actionsContainer);
  }

  function setSearchOpen(isOpen) {
    if (!searchPopover || !searchToggle) return;
    searchPopover.hidden = !isOpen;
    searchToggle.setAttribute("aria-expanded", String(isOpen));
    if (isOpen) {
      window.dispatchEvent(new CustomEvent("lectorkami:close-popovers", { detail: "search" }));
      window.setTimeout(() => searchInput?.focus(), 30);
    }
  }

  searchToggle?.addEventListener("click", (event) => {
    event.stopPropagation();
    setSearchOpen(Boolean(searchPopover?.hidden));
  });

  document.addEventListener("click", (event) => {
    if (searchMenu && searchPopover && !searchPopover.hidden && !searchMenu.contains(event.target)) {
      setSearchOpen(false);
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && searchPopover && !searchPopover.hidden) {
      setSearchOpen(false);
      searchToggle?.focus();
    }
  });

  window.addEventListener("lectorkami:close-popovers", (event) => {
    if (event.detail !== "search" && searchPopover && !searchPopover.hidden) {
      setSearchOpen(false);
    }
  });

  window.addEventListener("lectorkami:auth-expired", () => {
    if (!actionsContainer) return;
    actionsContainer.innerHTML = `
      <a href="./login.html" class="btn-outline-accent">Iniciar sesión</a>
      <a href="./register.html" class="btn-solid-accent">Registrarse</a>
    `;
  });

  searchForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    const query = searchInput?.value.trim();
    if (!query) return;
    window.location.href = `./works.html?q=${encodeURIComponent(query)}`;
  });
}

// === SECCIÓN 2: MENÚ DESPLEGABLE DE CUENTA ===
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

function initAccountMenu(container) {
  container.innerHTML = `
    <div class="account-menu">
      <button
        type="button"
        id="accountMenuButton"
        class="account-menu-button"
        aria-label="Abrir menú de cuenta"
        aria-controls="accountMenuPanel"
        aria-expanded="false"
      >
        <span class="account-avatar" aria-hidden="true"></span>
      </button>
      <div id="accountMenuPanel" class="account-menu-panel" aria-label="Opciones de cuenta" hidden></div>
    </div>
  `;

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

  window.addEventListener("lectorkami:close-popovers", (event) => {
    if (event.detail !== "account" && !panel.hidden) setOpen(false);
  });

  function renderAccountMenu(user, statusMessage = "") {
    const username = user?.username || "";
    const initial = (username || user?.email || "?")
      .trim()
      .charAt(0)
      .toLocaleUpperCase("es-CO");
    const safeAvatar = safeHttpUrl(user?.avatar_url);
    const avatar = safeAvatar
      ? `<img class="pm-avatar" src="${escapeHtml(safeAvatar)}" alt="" />`
      : `<span class="pm-avatar pm-avatar-fallback" aria-hidden="true">${escapeHtml(initial)}</span>`;
    const createdAt = user?.created_at ? new Date(user.created_at) : null;
    const memberSince = createdAt && !Number.isNaN(createdAt.getTime())
      ? createdAt.toLocaleDateString("es-CO", { month: "short", year: "numeric" })
      : "";
    const bio = user?.bio?.trim() || "";
    const accountId = user?.uuid || "";
    const publicProfileHref = username
      ? `./profile.html?username=${encodeURIComponent(username)}`
      : "./profile.html";

    button.setAttribute(
      "aria-label",
      username ? `Abrir menú de cuenta de ${username}` : "Abrir menú de cuenta",
    );
    button.querySelector(".account-avatar").innerHTML = avatar;
    panel.innerHTML = `
      ${
        user
          ? `<div class="pm-body">
               <div class="pm-header">
                 <div class="pm-avatar-wrap">${avatar}</div>
                 <div class="pm-identity">
                   <div class="pm-name-row">
                     <span class="pm-username" title="${escapeHtml(username ? `@${username}` : "Mi cuenta")}">${escapeHtml(username ? `@${username}` : "Mi cuenta")}</span>
                     ${user.is_verified ? '<img class="verified-badge-icon pm-verified" src="./assets/icons/account/verified.svg" alt="Creador verificado" />' : ""}
                   </div>
                   ${user.email ? `<span class="pm-email">${escapeHtml(user.email)}</span>` : ""}
                   ${memberSince ? `<span class="pm-since"><span class="icon icon--calendar" aria-hidden="true"></span><span>Desde ${escapeHtml(memberSince)}</span></span>` : ""}
                 </div>
               </div>
               ${accountId ? `<section class="pm-section" aria-label="ID de cuenta">
                 <span class="pm-label">ID de cuenta</span>
                 <button class="pm-id-box" type="button" data-copy-account-id data-account-id="${escapeHtml(accountId)}" title="Copiar ID de cuenta" aria-label="Copiar ID de cuenta">
                   <code>${escapeHtml(accountId)}</code>
                   <span class="icon icon--copy pm-copy-icon" aria-hidden="true"></span>
                 </button>
                 <span class="pm-copy-status" role="status" aria-live="polite" hidden></span>
               </section>` : ""}
               ${bio ? `<p class="pm-bio">${escapeHtml(bio)}</p>` : ""}
             </div>
             <div class="pm-divider" aria-hidden="true"></div>
             <div class="pm-actions">
               <a href="${publicProfileHref}" class="pm-action">
                 <span class="icon icon--profile pm-action-icon" aria-hidden="true"></span>
                 <span>Mi perfil</span>
               </a>
               <a href="./account-settings.html" class="pm-action">
                 <span class="icon icon--edit pm-action-icon" aria-hidden="true"></span>
                 <span>Ajustes de cuenta</span>
               </a>
               <button type="button" id="accountLogoutButton" class="pm-action pm-logout">
                 <span class="icon icon--logout pm-action-icon" aria-hidden="true"></span>
                 <span>Cerrar sesión</span>
               </button>
             </div>`
          : statusMessage === "__loading__"
            ? `<div class="pm-loading" aria-busy="true"><kami-loading-bar></kami-loading-bar><span class="skeleton-lines" aria-hidden="true"><span class="skeleton-text-line"></span><span class="skeleton-text-line is-short"></span></span></div>`
            : `<p class="pm-status" role="status">${escapeHtml(statusMessage)}</p>
               <div class="pm-actions"><a class="pm-action" href="./login.html">Iniciar sesión</a></div>`
      }
      ${statusMessage && user ? `<p class="pm-status" role="status">${escapeHtml(statusMessage)}</p>` : ""}
    `;

    const image = button.querySelector(".account-avatar img");
    image?.addEventListener("error", () => {
      button.querySelector(".account-avatar").innerHTML =
        `<span class="pm-avatar pm-avatar-fallback" aria-hidden="true">${escapeHtml(initial)}</span>`;
    });
    panel.querySelector(".pm-avatar-wrap img")?.addEventListener("error", (event) => {
      const fallback = document.createElement("span");
      fallback.className = "pm-avatar pm-avatar-fallback";
      fallback.textContent = initial;
      event.currentTarget.replaceWith(fallback);
    }, { once: true });
  }

  renderAccountMenu(cachedUser, cachedUser ? "" : "__loading__");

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
      const status = panel.querySelector(".pm-copy-status");
      const icon = copyButton.querySelector(".pm-copy-icon");

      try {
        await copyTextToClipboard(copyButton.dataset.accountId || "");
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
      } catch {
        if (status) {
          status.textContent = "No se pudo copiar el ID";
          status.hidden = false;
        }
      }
      return;
    }

    if (!clickedElement?.closest("#accountLogoutButton")) return;

    try {
      if (hasSession()) await logoutUser();
    } catch {
      // Cierra la sesión local incluso si el servidor no responde ahora.
    } finally {
      clearToken();
      window.location.href = "./index.html";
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
