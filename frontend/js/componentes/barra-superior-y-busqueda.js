// ============================================================================
// ARCHIVO: barra-superior-y-busqueda.js
// QUÉ HACE: Conecta el buscador global de la cabecera, muestra los botones de
//           acceso cuando no hay sesión y gestiona el menú de cuenta + campana
//           de notificaciones cuando la persona está autenticada.
// SECCIONES:
//   1. Inicialización del buscador y estado de sesión
//   2. Menú desplegable de cuenta y cierre de sesión
// ============================================================================

import { fetchCurrentUser, logoutUser } from "../servicios-api/api-autenticacion.js";
import {
  clearToken,
  getRefreshToken,
  getSessionUser,
  getToken,
  saveSessionUser,
} from "../almacenamiento/sesion-local.js";
import { escapeHtml, safeHttpUrl } from "../utilidades/ayuda-html-y-urls.js";
import { getFriendlyErrorMessage } from "../utilidades/mensajes-de-error.js";
import { initNotificationMenu } from "./menu-notificaciones.js";

// === SECCIÓN 1: INICIALIZACIÓN DE BÚSQUEDA Y SESIÓN ===
export function initHeader() {
  const actionsContainer = document.getElementById("headerAuthActions");
  const searchMenu = document.querySelector(".header-search-menu");
  const searchPopover = document.getElementById("headerSearchPopover");
  const searchForm = document.getElementById("headerSearchForm");
  const searchInput = document.getElementById("headerSearchInput");
  const searchToggle = document.getElementById("headerSearchToggleBtn");
  const hasSession = Boolean(getToken() || getRefreshToken());

  if (actionsContainer && hasSession) {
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
      ? `<img class="account-avatar-image" src="${escapeHtml(safeAvatar)}" alt="" />`
      : `<span class="account-avatar-initial">${escapeHtml(initial)}</span>`;

    button.setAttribute(
      "aria-label",
      username ? `Abrir menú de cuenta de ${username}` : "Abrir menú de cuenta",
    );
    button.querySelector(".account-avatar").innerHTML = avatar;
    panel.innerHTML = `
      ${
        user
          ? `<div class="account-menu-summary">
               <strong>${escapeHtml(username || "Mi cuenta")}</strong>
               <span>${escapeHtml(user.email || "")}</span>
             </div>
             <a class="account-menu-link" href="./profile.html">Mi perfil</a>`
          : `<p class="account-menu-status" role="status">${escapeHtml(statusMessage)}</p>
             <a class="account-menu-link" href="./login.html">Iniciar sesión</a>`
      }
      ${statusMessage && user ? `<p class="account-menu-status" role="status">${escapeHtml(statusMessage)}</p>` : ""}
      <button type="button" id="accountLogoutButton" class="account-menu-link account-menu-logout">Cerrar sesión</button>
    `;

    const image = button.querySelector(".account-avatar-image");
    image?.addEventListener("error", () => {
      button.querySelector(".account-avatar").innerHTML =
        `<span class="account-avatar-initial">${escapeHtml(initial)}</span>`;
    });
  }

  renderAccountMenu(cachedUser, cachedUser ? "" : "Cargando los datos de tu cuenta...");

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
    if (!clickedElement?.closest("#accountLogoutButton")) return;

    try {
      const refreshToken = getRefreshToken();
      if (refreshToken) await logoutUser(refreshToken);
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
      if (!getToken()) return;
      renderAccountMenu(
        cachedUser,
        cachedUser
          ? `No pudimos actualizar los datos de tu cuenta. ${getFriendlyErrorMessage(error)}`
          : getFriendlyErrorMessage(error),
      );
    }
  })();
}
