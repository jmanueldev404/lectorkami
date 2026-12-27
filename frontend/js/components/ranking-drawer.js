// Controla el panel Top ranking accesible desde el botón de trofeo en la cabecera de cualquier página.

import { fetchRankingWorks } from "../api/ranking-api.js";
import { escapeHtml, safeHttpUrl } from "../utils/html-url-helpers.js";
import { createRankingSkeletonHtml } from "./skeletons.js";
import { getFriendlyErrorMessage } from "../utils/error-messages.js";

// Inicialización del cajón de ranking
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
            <span class="icon icon--flame ranking-drawer-trophy" aria-hidden="true"></span>
            <div>
              <h2 id="rankingDrawerTitle">Top ranking</h2>
              <p id="rankingDrawerSubtitle">TOP 30 POPULARES · HOY</p>
            </div>
          </div>
          <button
            id="rankingDrawerCloseBtn"
            type="button"
            class="header-icon-btn"
            aria-label="Cerrar Top ranking"
          >
            <span class="icon icon--close ranking-drawer-close-icon" aria-hidden="true"></span>
          </button>
        </header>

        <div class="ranking-drawer-tabs" role="tablist" aria-label="Periodo del ranking">
          <button type="button" class="ranking-drawer-tab is-active" role="tab" data-ranking-period="day" aria-selected="true">
            Hoy
          </button>
          <button type="button" class="ranking-drawer-tab" role="tab" data-ranking-period="week" aria-selected="false">
            Semana
          </button>
          <button type="button" class="ranking-drawer-tab" role="tab" data-ranking-period="month" aria-selected="false">
            Mes
          </button>
        </div>

        <div id="rankingDrawerList" class="ranking-drawer-list" aria-live="polite"></div>
        <footer class="ranking-drawer-footer" aria-label="Métricas mostradas">
          <span><span class="icon icon--eye" aria-hidden="true"></span>Leídas</span>
          <span><span class="icon icon--bookmark" aria-hidden="true"></span>Guardadas</span>
        </footer>
      </aside>
    `,
  );

  const drawer = document.getElementById("rankingDrawer");
  const backdrop = document.getElementById("rankingDrawerBackdrop");
  const closeBtn = document.getElementById("rankingDrawerCloseBtn");
  const listEl = document.getElementById("rankingDrawerList");
  const periodTabs = [...drawer.querySelectorAll("[data-ranking-period]")];
  const subtitleEl = document.getElementById("rankingDrawerSubtitle");

  let activePeriod = "day";
  const periodLabels = { day: "HOY", week: "SEMANA", month: "MES" };
  const loadedPeriods = new Map();
  const inFlightPeriods = new Map();
  let bodyOverflowBeforeOpen = "";

  // Carga y renderizado desde la API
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
        const rank = Number(entry?.rank ?? idx + 1);
        const posClass =
          rank === 1
            ? "is-first"
            : rank === 2
              ? "is-second"
              : rank === 3
                ? "is-third"
                : "";
        const views = formatCompactViews(entry?.period_views ?? work.views_count);
        const bookmarks = formatCompactViews(entry?.period_bookmarks ?? work.bookmarks_count);
        const coverUrl = safeHttpUrl(work.cover_url);
        const rankLabel = String(rank).padStart(2, "0");

        return `
          <a href="./work-detail.html?slug=${encodeURIComponent(work.slug)}" class="ranking-drawer-row">
            <span class="ranking-drawer-pos ${posClass}">${rankLabel}</span>
            ${coverUrl
              ? `<img class="ranking-drawer-cover" src="${escapeHtml(coverUrl)}" alt="Portada de ${escapeHtml(work.title || "la obra")}" loading="lazy" decoding="async" />`
              : '<span class="ranking-drawer-cover ranking-drawer-cover--empty" aria-hidden="true"><span class="icon icon--catalog"></span></span>'}
            <div class="ranking-drawer-info">
              <strong>${escapeHtml(work.title || "")}</strong>
              <div class="ranking-drawer-metrics">
                <span class="ranking-drawer-views" aria-label="${escapeHtml(views)} leídas">
                  <span class="icon icon--eye" aria-hidden="true"></span>${escapeHtml(views)}
                </span>
                <span class="ranking-drawer-bookmarks" aria-label="${escapeHtml(bookmarks)} guardadas">
                  <span class="icon icon--bookmark" aria-hidden="true"></span>${escapeHtml(bookmarks)}
                </span>
              </div>
            </div>
          </a>
        `;
      })
      .join("");
  }

  async function loadRanking(period) {
    const cached = loadedPeriods.get(period);

    if (cached) {
      renderEntries(cached);
    }
    subtitleEl.textContent = `TOP 30 POPULARES · ${periodLabels[period]}`;
    if (inFlightPeriods.has(period)) return inFlightPeriods.get(period);

    if (!cached) listEl.innerHTML = createRankingSkeletonHtml(10);

    const request = (async () => {
      try {
        const response = await fetchRankingWorks({ metric: "trending", period, page: 1, pageSize: 30 });
        const items = response?.items || [];
        loadedPeriods.set(period, items);
        if (activePeriod === period) renderEntries(items);
      } catch (error) {
        if (activePeriod === period && !cached) {
          listEl.innerHTML = `<p class="page-status is-error">${escapeHtml(getFriendlyErrorMessage(error))}</p>`;
        }
      } finally {
        inFlightPeriods.delete(period);
      }
    })();
    inFlightPeriods.set(period, request);
    return request;
  }

  // Apertura, cierre y pestañas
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
      loadRanking(activePeriod);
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

  periodTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      activePeriod = tab.dataset.rankingPeriod || "day";
      periodTabs.forEach((item) => {
        const selected = item === tab;
        item.classList.toggle("is-active", selected);
        item.setAttribute("aria-selected", String(selected));
      });
      loadRanking(activePeriod);
    });
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !drawer.hidden) {
      setOpen(false);
      openBtn.focus();
    }
  });
}
