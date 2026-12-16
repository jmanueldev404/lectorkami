// ============================================================================
// ARCHIVO: home-controller.js
// QUÉ HACE: Coordina la portada (index.html): inicializa el marco, solicita el
//           feed del backend y llena el carrusel hero y la cuadrícula de
//           capítulos recientes (el Ranking Top 100 vive en el cajón superior).
// SECCIONES:
//   1. Inicialización del marco y referencias de portada
//   2. Carga del feed principal desde /home/feed
// ============================================================================

import { fetchHomeFeed } from "../api/home-api.js";
import { initPageShell } from "../components/app-shell.js";
import { createPopularWorksCarousel } from "../components/featured-carousel.js";
import { createRecentWorkCardHtml } from "../components/work-card.js";
import { getFriendlyErrorMessage } from "../utils/error-messages.js";

// === SECCIÓN 1: INICIALIZACIÓN DEL MARCO ===
initPageShell();

const popularWorksCarousel = createPopularWorksCarousel({
  section: document.getElementById("popularWorksCarousel"),
  slide: document.getElementById("popularWorksSlide"),
  dots: document.getElementById("popularWorksDots"),
});

const recentGrid = document.getElementById("worksContainer");

function createRecentSkeletons(count) {
  return Array.from({ length: count }, () => `
    <div class="recent-work-skeleton" aria-hidden="true">
      <span class="recent-skeleton-cover"></span>
      <span class="recent-skeleton-content">
        <span class="recent-skeleton-line"></span>
        <span class="recent-skeleton-line is-short"></span>
        <span class="recent-skeleton-chapter"></span>
        <span class="recent-skeleton-chapter"></span>
        <span class="recent-skeleton-chapter"></span>
      </span>
    </div>
  `).join("");
}

// === SECCIÓN 2: CARGA DEL FEED PRINCIPAL ===
async function loadHomeFeed() {
  popularWorksCarousel.setLoading();
  if (recentGrid) {
    recentGrid.innerHTML = createRecentSkeletons(16);
  }

  try {
    const feed = await fetchHomeFeed();
    popularWorksCarousel.setWorks(feed.featured_works);

    if (recentGrid) {
      const latest = Array.isArray(feed.latest_works) ? feed.latest_works.slice(0, 16) : [];
      recentGrid.innerHTML = latest.length
        ? latest.map(createRecentWorkCardHtml).join("")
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
