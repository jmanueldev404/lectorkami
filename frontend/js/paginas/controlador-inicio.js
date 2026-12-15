// ============================================================================
// ARCHIVO: controlador-inicio.js
// QUÉ HACE: Coordina la portada (index.html): inicializa el marco, solicita el
//           feed del backend y llena el carrusel hero y la cuadrícula de
//           capítulos recientes (el Ranking Top 100 vive en el cajón superior).
// SECCIONES:
//   1. Inicialización del marco y referencias de portada
//   2. Carga del feed principal desde /home/feed
// ============================================================================

import { fetchHomeFeed } from "../servicios-api/api-inicio.js";
import { initPageShell } from "../componentes/marco-aplicacion.js";
import { createPopularWorksCarousel } from "../componentes/carrusel-destacados.js";
import { createWorkCardHtml } from "../componentes/tarjeta-de-obra.js";
import { createSkeletonCardsHtml } from "../utilidades/ayuda-html-y-urls.js";
import { getFriendlyErrorMessage } from "../utilidades/mensajes-de-error.js";

// === SECCIÓN 1: INICIALIZACIÓN DEL MARCO ===
initPageShell();

const popularWorksCarousel = createPopularWorksCarousel({
  section: document.getElementById("popularWorksCarousel"),
  slide: document.getElementById("popularWorksSlide"),
  dots: document.getElementById("popularWorksDots"),
});

const recentGrid = document.getElementById("worksContainer");

// === SECCIÓN 2: CARGA DEL FEED PRINCIPAL ===
async function loadHomeFeed() {
  popularWorksCarousel.setLoading();
  if (recentGrid) {
    recentGrid.innerHTML = createSkeletonCardsHtml(10);
  }

  try {
    const feed = await fetchHomeFeed();
    popularWorksCarousel.setWorks(feed.featured_works);

    if (recentGrid) {
      const latest = Array.isArray(feed.latest_works) ? feed.latest_works.slice(0, 10) : [];
      recentGrid.innerHTML = latest.length
        ? latest.map(createWorkCardHtml).join("")
        : '<p class="home-empty-state">Aún no hay actualizaciones recientes.</p>';
    }
  } catch (error) {
    const message = getFriendlyErrorMessage(error);
    if (recentGrid) {
      const empty = document.createElement("p");
      empty.className = "home-empty-state";
      empty.textContent = message;
      recentGrid.replaceChildren(empty);
    }
  }
}

loadHomeFeed();
