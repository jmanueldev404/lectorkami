// Controla el panel Top ranking accesible desde el botón de trofeo en la cabecera de cualquier página.

import { fetchRankingWorks } from "../api/works.js";
import { appUrl, safeHttpUrl, cloneTemplate, cloneTemplates, getFriendlyErrorMessage } from "../core/helpers.js";

// Inicialización del cajón de ranking
export function initRankingDrawer() {
  const openBtn = document.getElementById("rankingDrawerOpenBtn");
  const drawer = document.getElementById("rankingDrawer");
  if (!openBtn || !drawer) return;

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
      const emptyMessage = document.createElement("p");
      emptyMessage.className = "page-status";
      emptyMessage.textContent = "Aún no hay obras en esta clasificación.";
      listEl.replaceChildren(emptyMessage);
      return;
    }

    const rows = items.map((entry, index) => {
      const work = entry?.work || entry;
      const rank = Number(entry?.rank ?? index + 1);
      const views = formatCompactViews(entry?.period_views ?? work.views_count);
      const bookmarks = formatCompactViews(entry?.period_bookmarks ?? work.bookmarks_count);
      const coverUrl = safeHttpUrl(work.cover_url);
      const row = cloneTemplate("templateRankingRow");
      if (!row) return document.createDocumentFragment();

      row.href = appUrl(`pages/work-detail.html?slug=${encodeURIComponent(work.slug || "")}`);
      const position = row.querySelector(".ranking-drawer-pos");
      position.textContent = String(rank).padStart(2, "0");
      if (rank <= 3) position.classList.add(["is-first", "is-second", "is-third"][rank - 1]);
      row.querySelector("[data-work-title]").textContent = work.title || "";
      row.querySelector("[data-view-count]").textContent = views;
      row.querySelector("[data-bookmark-count]").textContent = bookmarks;
      row.querySelector(".ranking-drawer-views").setAttribute("aria-label", `${views} leídas`);
      row.querySelector(".ranking-drawer-bookmarks").setAttribute("aria-label", `${bookmarks} guardadas`);

      const image = row.querySelector(".ranking-drawer-cover img");
      const fallback = row.querySelector(".ranking-drawer-cover-fallback");
      image.hidden = !coverUrl;
      fallback.hidden = Boolean(coverUrl);
      if (coverUrl) {
        image.src = coverUrl;
        image.alt = `Portada de ${work.title || "la obra"}`;
      }
      return row;
    });
    listEl.replaceChildren(...rows);
  }

  async function loadRanking(period) {
    const cached = loadedPeriods.get(period);

    if (cached) {
      renderEntries(cached);
    }
    subtitleEl.textContent = `TOP 30 POPULARES · ${periodLabels[period]}`;
    if (inFlightPeriods.has(period)) return inFlightPeriods.get(period);

    if (!cached) {
      const skeleton = cloneTemplate("templateRankingLoading");
      skeleton.append(...cloneTemplates("templateRankingRowSkeleton", 10));
      listEl.replaceChildren(skeleton);
    }

    const request = (async () => {
      try {
        const response = await fetchRankingWorks({ metric: "trending", period, page: 1, pageSize: 30 });
        const items = response?.items || [];
        loadedPeriods.set(period, items);
        if (activePeriod === period) renderEntries(items);
      } catch (error) {
        if (activePeriod === period && !cached) {
          const errorMessage = document.createElement("p");
          errorMessage.className = "page-status is-error";
          errorMessage.textContent = getFriendlyErrorMessage(error);
          listEl.replaceChildren(errorMessage);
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
