// Buscador global de la cabecera y montaje de acciones de sesión.

import { appUrl } from "../core/helpers.js";
import { hasSession } from "../core/session.js";
import { initAccountMenu } from "./account-menu.js";
import { initNotificationMenu } from "./notifications.js";

// Conecta el buscador global y las acciones de sesión.
export function initHeader() {
  const actionsContainer = document.getElementById("headerAuthActions");
  const searchMenu = document.querySelector(".header-search-menu");
  const searchPopover = document.getElementById("headerSearchPopover");
  const searchForm = document.getElementById("headerSearchForm");
  const searchInput = document.getElementById("headerSearchInput");
  const searchToggle = document.getElementById("headerSearchToggleBtn");
  const guestActions = actionsContainer?.querySelector("[data-guest-actions]");

  if (actionsContainer && hasSession()) {
    if (guestActions) guestActions.hidden = true;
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
    actionsContainer.querySelector(".account-menu")?.remove();
    actionsContainer.querySelector(".notification-menu")?.remove();
    if (guestActions) guestActions.hidden = false;
  });

  searchForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    const query = searchInput?.value.trim();
    if (!query) return;
    window.location.href = appUrl(`pages/works.html?q=${encodeURIComponent(query)}`);
  });
}
