// ============================================================================
// ARCHIVO: cajon-ranking.js
// QUÉ HACE: Controla el cajón lateral derecho del Ranking Top 100 accesible
//           desde el botón de trofeo en la cabecera de cualquier página.
// SECCIONES:
//   1. Construcción HTML del cajón y su fondo oscuro
//   2. Carga del ranking al abrir el panel o cambiar de métrica
//   3. Eventos de apertura, cierre y teclado (Escape)
// ============================================================================

import { fetchRankingWorks } from "../servicios-api/api-ranking.js";
import { escapeHtml, createRankingSkeletonHtml } from "../utilidades/ayuda-html-y-urls.js";
import { getWorkTypeLabel } from "../utilidades/etiquetas-de-obras.js";
import { getFriendlyErrorMessage } from "../utilidades/mensajes-de-error.js";

// === SECCIÓN 1: INICIALIZACIÓN DEL CAJÓN DE RANKING ===
export function initRankingDrawer() {
  const openBtn = document.getElementById("rankingDrawerOpenBtn");
  if (!openBtn) return;

  document.body.insertAdjacentHTML(
    "beforeend",
    `
      <div id="rankingDrawerBackdrop" class="ranking-drawer-backdrop" hidden aria-hidden="true"></div>
      <aside
        id="rankingDrawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="rankingDrawerTitle"
        class="ranking-drawer"
        hidden
      >
        <header class="ranking-drawer-header">
          <div class="ranking-drawer-title-group">
            <span class="icon icon--trophy" style="width: 20px; height: 20px; color: var(--gold);" aria-hidden="true"></span>
            <div>
              <h2 id="rankingDrawerTitle">Ranking Top 100</h2>
              <p>Obras destacadas del santuario</p>
            </div>
          </div>
          <button
            id="rankingDrawerCloseBtn"
            type="button"
            class="header-icon-btn"
            aria-label="Cerrar Ranking Top 100"
          >
            <span class="icon icon--close" style="width: 17px; height: 17px;" aria-hidden="true"></span>
          </button>
        </header>

        <div class="ranking-drawer-tabs" role="tablist" aria-label="Criterio de clasificación">
          <button type="button" class="ranking-drawer-tab is-active" role="tab" data-ranking-metric="views" aria-selected="true">
            Más leídas
          </button>
          <button type="button" class="ranking-drawer-tab" role="tab" data-ranking-metric="rating" aria-selected="false">
            Valoración
          </button>
          <button type="button" class="ranking-drawer-tab" role="tab" data-ranking-metric="trending" aria-selected="false">
            Tendencia
          </button>
        </div>

        <div id="rankingDrawerList" class="ranking-drawer-list" aria-live="polite"></div>
      </aside>
    `,
  );

  const drawer = document.getElementById("rankingDrawer");
  const backdrop = document.getElementById("rankingDrawerBackdrop");
  const closeBtn = document.getElementById("rankingDrawerCloseBtn");
  const listEl = document.getElementById("rankingDrawerList");
  const metricTabs = [...drawer.querySelectorAll("[data-ranking-metric]")];

  let activeMetric = "views";
  let loadedMetrics = new Map();
  const inFlightMetrics = new Map();
  let bodyOverflowBeforeOpen = "";

  // === SECCIÓN 2: CARGA Y RENDERIZADO DESDE LA API ===
  function formatCompactViews(count) {
    const value = Number(count || 0);
    if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
    if (value >= 1_000) return `${Math.round(value / 1_000)}K`;
    return value.toLocaleString("es-CO");
  }

  function renderEntries(items) {
    if (!items?.length) {
      listEl.innerHTML = '<p class="page-status">Aún no hay obras en esta clasificación.</p>';
      return;
    }

    listEl.innerHTML = items
      .map((entry, idx) => {
        const work = entry?.work || entry;
        const rank = entry?.rank ?? idx + 1;
        const posClass =
          rank === 1
            ? "is-first"
            : rank === 2
              ? "is-second"
              : rank === 3
                ? "is-third"
                : "";
        const rating = Number(work.rating_avg || 0).toFixed(1);
        const views = formatCompactViews(work.views_count);

        return `
          <a href="./work.html?slug=${encodeURIComponent(work.slug)}" class="ranking-drawer-row">
            <div class="ranking-drawer-left">
              <span class="ranking-drawer-pos ${posClass}">#${rank}</span>
              <div class="ranking-drawer-info">
                <strong>${escapeHtml(work.title || "")}</strong>
                <span>${escapeHtml(getWorkTypeLabel(work.work_type))}</span>
              </div>
            </div>
            <div class="ranking-drawer-metrics">
              <div class="ranking-drawer-rating">
                <span class="icon icon--star" style="width: 12px; height: 12px;" aria-hidden="true"></span>
                <span>${rating}</span>
              </div>
              <div class="ranking-drawer-views" aria-label="${escapeHtml(views)} vistas">
                <span class="icon icon--eye" aria-hidden="true"></span>
                <span>${escapeHtml(views)}</span>
              </div>
            </div>
          </a>
        `;
      })
      .join("");
  }

  async function loadRanking(metric) {
    const cached = loadedMetrics.get(metric);

    if (cached) {
      renderEntries(cached);
    }
    if (inFlightMetrics.has(metric)) return inFlightMetrics.get(metric);

    if (!cached) listEl.innerHTML = createRankingSkeletonHtml(8);

    const request = (async () => {
      try {
        const response = await fetchRankingWorks({ metric, period: "all", page: 1, pageSize: 100 });
        const items = response?.items || [];
        loadedMetrics.set(metric, items);
        if (activeMetric === metric) renderEntries(items);
      } catch (error) {
        if (activeMetric === metric && !cached) {
          listEl.innerHTML = `<p class="page-status is-error">${escapeHtml(getFriendlyErrorMessage(error))}</p>`;
        }
      } finally {
        inFlightMetrics.delete(metric);
      }
    })();
    inFlightMetrics.set(metric, request);
    return request;
  }

  // === SECCIÓN 3: APERTURA, CIERRE Y PESTAÑAS ===
  function setOpen(open) {
    const wasOpen = !drawer.hidden;
    if (open) {
      window.dispatchEvent(new CustomEvent("lectorkami:close-popovers", { detail: "ranking" }));
      if (!wasOpen) {
        bodyOverflowBeforeOpen = document.body.style.overflow;
        document.body.style.overflow = "hidden";
      }
    }
    drawer.hidden = !open;
    backdrop.hidden = !open;
    openBtn.setAttribute("aria-expanded", String(open));
    if (open) {
      loadRanking(activeMetric);
      closeBtn.focus();
    } else if (wasOpen) {
      document.body.style.overflow = bodyOverflowBeforeOpen;
    }
  }

  window.addEventListener("lectorkami:close-popovers", (event) => {
    if (event.detail !== "ranking" && !drawer.hidden) setOpen(false);
  });

  openBtn.addEventListener("click", () => setOpen(true));
  closeBtn.addEventListener("click", () => setOpen(false));
  backdrop.addEventListener("click", () => setOpen(false));

  metricTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      activeMetric = tab.dataset.rankingMetric || "views";
      metricTabs.forEach((item) => {
        const selected = item === tab;
        item.classList.toggle("is-active", selected);
        item.setAttribute("aria-selected", String(selected));
      });
      loadRanking(activeMetric);
    });
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !drawer.hidden) {
      setOpen(false);
      openBtn.focus();
    }
  });
}
