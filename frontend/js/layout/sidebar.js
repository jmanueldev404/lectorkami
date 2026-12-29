// Controla la barra lateral fija, el menú móvil y la ruta activa.

import { APP_CONFIG } from "../config.js";

// Control del menú lateral
export function initSidebar() {
  const marco = document.getElementById("appLayout");
  const toggleBtn = document.getElementById("sidebarToggleBtn");
  const mobileToggleBtn = document.getElementById("mobileSidebarToggleBtn");
  const overlay = document.getElementById("mobileOverlay");

  if (!marco || !toggleBtn || !overlay) return;

  const currentPage = window.location.pathname.split("/").pop() || "index.html";
  document.querySelectorAll(".sidebar-link[href]").forEach((link) => {
    const linkPage = new URL(link.href, window.location.href).pathname.split("/").pop();
    if (linkPage === currentPage) {
      link.classList.add("is-current");
      link.setAttribute("aria-current", "page");
    }
  });

  function updateExpandedState(isExpanded) {
    toggleBtn.setAttribute("aria-expanded", String(isExpanded));
    toggleBtn.setAttribute("aria-label", isExpanded ? "Colapsar menú" : "Expandir menú");
    mobileToggleBtn?.setAttribute("aria-expanded", String(isExpanded));
  }

  function closeMobileDrawer() {
    marco.classList.remove("mobile-open");
    overlay.hidden = true;
    updateExpandedState(false);
  }

  if (window.innerWidth > 768) {
    const savedState = localStorage.getItem(APP_CONFIG.sidebarStorageKey);
    const isCollapsed = savedState === null || savedState === "true";

    marco.classList.toggle("sidebar-collapsed", isCollapsed);
    document.documentElement.classList.toggle("sidebar-collapsed", isCollapsed);
    updateExpandedState(!isCollapsed);
  } else {
    updateExpandedState(false);
  }

  // Habilita transiciones después del primer pintado para evitar parpadeos al navegar.
  window.requestAnimationFrame(() => {
    marco.classList.add("has-sidebar-transition");
  });

  function toggleSidebar() {
    if (window.innerWidth <= 768) {
      const isOpen = marco.classList.toggle("mobile-open");
      overlay.hidden = !isOpen;
      updateExpandedState(isOpen);
    } else {
      const isCollapsed = marco.classList.toggle("sidebar-collapsed");
      document.documentElement.classList.toggle("sidebar-collapsed", isCollapsed);
      localStorage.setItem(APP_CONFIG.sidebarStorageKey, String(isCollapsed));
      updateExpandedState(!isCollapsed);
    }
  }

  toggleBtn.addEventListener("click", toggleSidebar);
  mobileToggleBtn?.addEventListener("click", toggleSidebar);
  overlay.addEventListener("click", closeMobileDrawer);

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && marco.classList.contains("mobile-open")) {
      closeMobileDrawer();
    }
  });
}
