// ============================================================================
// ARCHIVO: controlador-novedades.js
// QUÉ HACE: Inicializa el marco compartido en updates.html y resalta
//           automáticamente la versión visible al desplazarse por el historial.
// SECCIONES:
//   1. Inicialización del marco compartido
//   2. Seguimiento de desplazamiento (IntersectionObserver) del índice lateral
// ============================================================================

import { initPageShell } from "../componentes/marco-aplicacion.js";

// === SECCIÓN 1: INICIALIZACIÓN DEL MARCO ===
initPageShell();

// === SECCIÓN 2: SEGUIMIENTO DE VERSIÓN ACTIVA EN EL ÍNDICE ===
const navigation = document.querySelector(".changelog-version-nav");

if (navigation) {
  const links = [...navigation.querySelectorAll('a[href^="#"]')];
  const sections = links
    .map((link) => document.querySelector(link.getAttribute("href")))
    .filter(Boolean);

  function setActiveSection(sectionId) {
    for (const link of links) {
      const isActive = link.hash === `#${sectionId}`;
      link.classList.toggle("is-active", isActive);
      if (isActive) {
        link.setAttribute("aria-current", "location");
      } else {
        link.removeAttribute("aria-current");
      }
    }
  }

  if ("IntersectionObserver" in window && sections.length > 1) {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActiveSection(visible[0].target.id);
      },
      { rootMargin: "-18% 0px -68% 0px", threshold: 0 },
    );

    sections.forEach((section) => observer.observe(section));
  }

  navigation.addEventListener("click", (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (!link) return;
    const target = document.querySelector(link.getAttribute("href"));
    if (!target) return;
    setActiveSection(target.id);
  });
}
