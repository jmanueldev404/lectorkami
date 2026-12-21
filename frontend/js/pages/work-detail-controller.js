// ============================================================================
// ARCHIVO: work-detail-controller.js
// QUÉ HACE: Carga la ficha completa de una obra (work-detail.html), muestra un acceso
//           directo al último capítulo disponible y pagina su lista de capítulos.
// SECCIONES:
//   1. Inicialización y renderizado de la ficha técnica con fondo ambiental
//   2. Renderizado y carga paginada de capítulos
//   3. Flujo principal de carga de la página
// ============================================================================

import { fetchWorkChapters } from "../api/chapters-api.js";
import { fetchWorkBySlug, fetchWorks } from "../api/works-api.js";
import { fetchWorkReadProgress } from "../api/reading-api.js";
import { initPageShell } from "../components/app-shell.js";
import { createLoadingBar } from "../components/loading-indicator.js";
import {
  getDemographicLabel,
  getWorkStatusLabel,
  getWorkTypeLabel,
} from "../utils/work-labels.js";
import { createChapterSkeletonHtml, escapeHtml, safeHttpUrl } from "../utils/html-url-helpers.js";
import { getFriendlyErrorMessage } from "../utils/error-messages.js";
import { hasSession } from "../storage/session-store.js";

// === SECCIÓN 1: INICIALIZACIÓN Y FICHA DE OBRA ===
initPageShell();

const workContent = document.getElementById("workContent");
const chapterList = document.getElementById("chapterList");
const chapterCount = document.getElementById("chapterCount");
const loadMoreButton = document.getElementById("loadMoreChapters");
const sortChaptersButton = document.getElementById("chapterSortToggle");
const workDetailLayout = document.getElementById("workDetailLayout");
const workSynopsisPanel = document.getElementById("workSynopsisPanel");
const workInfoSidebar = document.getElementById("workInfoSidebar");
const slug = new URLSearchParams(window.location.search).get("slug");

let work;
let currentChapterPage = 0;
let chapterLoading = false;
let chapterOrder = "desc";
let latestChapter = null;
let latestReadProgress = null;

function renderWorkDetails(item) {
  const title = escapeHtml(item.title);
  const safeCover = safeHttpUrl(item.cover_url);
  const safeBackdrop = safeHttpUrl(item.banner_url) || safeCover;

  const backdropHtml = safeBackdrop
    ? `<div class="work-detail-backdrop" style="background-image: url('${escapeHtml(safeBackdrop)}')" aria-hidden="true"></div>`
    : "";

  const coverHtml = safeCover
    ? `<img class="work-detail-cover" src="${escapeHtml(safeCover)}" alt="Portada de ${title}" fetchpriority="high" />`
    : `<div class="work-detail-cover work-detail-cover-fallback" aria-hidden="true">Sin portada</div>`;

  const alternativeTitles = item.alternative_titles?.length
    ? `<p class="work-alternative-title">También conocida como ${item.alternative_titles.map(escapeHtml).join(", ")}</p>`
    : "";

  const type = getWorkTypeLabel(item.work_type);
  const status = getWorkStatusLabel(item.status);
  const demographic = getDemographicLabel(item.demographic);
  const genreTags = item.genres?.length
    ? item.genres.map((genre) => `<span class="work-hero-genre">${escapeHtml(genre.name)}</span>`).join("")
    : "";
  const credits = [
    item.author ? `<span>Autor <strong>${escapeHtml(item.author)}</strong></span>` : "",
    item.artist ? `<span>Arte <strong>${escapeHtml(item.artist)}</strong></span>` : "",
  ]
    .filter(Boolean)
    .join("");

  const facts = [
    ["Tipo", type],
    ["Estado", status],
    item.release_year ? ["Año", item.release_year] : null,
    demographic ? ["Público", demographic] : null,
    item.author ? ["Autor", item.author] : null,
    item.artist ? ["Ilustración", item.artist] : null,
  ].filter(Boolean);
  const factsHtml = facts
    .map(
      ([label, value]) => `
        <div class="work-fact">
          <dt>${escapeHtml(label)}</dt>
          <dd>${escapeHtml(value)}</dd>
        </div>
      `,
    )
    .join("");

  const ratingCount = Number(item.rating_count || 0);
  const ratingValue = ratingCount > 0 ? Number(item.rating_avg || 0).toFixed(1) : "—";
  const ratingDetail = ratingCount > 0
    ? `${ratingCount.toLocaleString("es-CO")} valoraciones`
    : "Sin valoraciones";

  workContent.innerHTML = `
    <section class="work-hero" aria-label="Detalle de ${title}">
      ${backdropHtml}
      <div class="work-hero-overlay" aria-hidden="true"></div>
      <div class="work-hero-inner">
        <div class="work-hero-main">
          <div class="work-detail-art">${coverHtml}</div>
          <div class="work-hero-copy">
            <a class="work-detail-back-link" href="./works.html">
              <span aria-hidden="true">←</span>
              <span>Volver al catálogo</span>
            </a>
            <div class="work-detail-tags">
              <span class="work-type-badge">${escapeHtml(type)}</span>
              ${status ? `<span class="work-status-badge">${escapeHtml(status)}</span>` : ""}
              ${demographic ? `<span class="work-demographic-badge">${escapeHtml(demographic)}</span>` : ""}
              ${genreTags}
            </div>
            <h1 class="work-detail-title">${title}</h1>
            ${alternativeTitles}
            ${credits ? `<div class="work-credits">${credits}</div>` : ""}
            <div id="workQuickActions" class="work-detail-actions"></div>
          </div>
        </div>
      </div>
    </section>
  `;

  workSynopsisPanel.innerHTML = `
    <div class="work-panel-heading">
      <div class="work-panel-title-group">
        <span class="icon icon--updates" aria-hidden="true"></span>
        <h2 id="workSynopsisTitle">Sinopsis</h2>
      </div>
    </div>
    <p class="work-synopsis">${escapeHtml(item.synopsis || "Esta historia todavía no tiene una descripción.")}</p>
  `;

  workInfoSidebar.innerHTML = `
    <section class="work-panel work-stats-panel" aria-labelledby="workStatsTitle">
      <div class="work-panel-heading">
        <div class="work-panel-title-group">
          <span class="icon icon--trophy" aria-hidden="true"></span>
          <h2 id="workStatsTitle">Estadísticas</h2>
        </div>
        <span class="work-rating-count">${escapeHtml(ratingDetail)}</span>
      </div>
      <div class="work-stats-grid">
        <div class="work-stat-card is-rating">
          <span>Valoración</span>
          <strong><span class="icon icon--star" aria-hidden="true"></span>${ratingValue}</strong>
        </div>
        <div class="work-stat-card">
          <span>Lecturas</span>
          <strong>${Number(item.views_count || 0).toLocaleString("es-CO")}</strong>
        </div>
        <div class="work-stat-card is-library">
          <span>En biblioteca</span>
          <strong>${Number(item.bookmarks_count || 0).toLocaleString("es-CO")}</strong>
        </div>
        <div class="work-stat-card">
          <span>Capítulos</span>
          <strong id="workChapterStat">—</strong>
        </div>
      </div>
    </section>
    <section class="work-panel work-facts-panel" aria-labelledby="workFactsTitle">
      <div class="work-panel-heading">
        <h2 id="workFactsTitle">Ficha de la obra</h2>
      </div>
      <dl class="work-facts">${factsHtml}</dl>
    </section>
    <section id="relatedWorksPanel" class="work-panel work-related-panel" aria-labelledby="relatedWorksTitle" hidden>
      <div class="work-panel-heading">
        <h2 id="relatedWorksTitle">También te puede gustar</h2>
      </div>
      <div id="relatedWorksList" class="related-works-list"></div>
    </section>
  `;
  workDetailLayout.hidden = false;
}

// === SECCIÓN 2: LISTA PAGINADA DE CAPÍTULOS ===
function renderChapter(chapter) {
  const chapterNumber = String(chapter.chapter_number ?? "");
  const title = escapeHtml(chapter.title || `Capítulo ${chapterNumber}`);
  const publishedAt = chapter.published_at ? new Date(chapter.published_at) : null;
  const publishedLabel =
    publishedAt && !Number.isNaN(publishedAt.getTime())
      ? new Intl.DateTimeFormat("es-CO", { day: "2-digit", month: "short" }).format(publishedAt)
      : "";

  return `
    <a class="chapter-row" href="./reader.html?work=${encodeURIComponent(work.slug)}&chapter=${encodeURIComponent(chapter.id)}">
      <div class="chapter-row-main">
        <span class="chapter-number">Cap. ${escapeHtml(chapterNumber)}</span>
        <div class="chapter-row-copy">
          <h3 class="chapter-name">${title}</h3>
          <p class="chapter-meta">${Number(chapter.page_count || 0)} páginas</p>
        </div>
      </div>
      <div class="chapter-row-details">
        <span class="chapter-views-pill"><span class="icon icon--eye" aria-hidden="true"></span>${Number(chapter.views_count || 0).toLocaleString("es-CO")}</span>
        ${publishedLabel ? `<time datetime="${escapeHtml(chapter.published_at)}">${escapeHtml(publishedLabel)}</time>` : ""}
      </div>
    </a>
  `;
}

function updateQuickReadAction(chapter = latestChapter) {
  const quickActions = document.getElementById("workQuickActions");
  const resumeChapterId = latestReadProgress && !latestReadProgress.is_completed
    ? latestReadProgress.chapter_id
    : null;
  const targetChapterId = resumeChapterId || chapter?.id;
  if (!quickActions || !targetChapterId) return;

  const href = `./reader.html?work=${encodeURIComponent(work.slug)}&chapter=${encodeURIComponent(targetChapterId)}`;
  const actionLabel = resumeChapterId
    ? "Continuar leyendo"
    : `Leer capítulo ${escapeHtml(chapter.chapter_number)}`;
  quickActions.innerHTML = `
    <a class="btn-solid-accent work-read-button" href="${escapeHtml(href)}">
      <span class="icon icon--catalog" aria-hidden="true"></span>
      ${actionLabel}
      <span class="icon icon--arrow-right" style="width: 15px; height: 15px;" aria-hidden="true"></span>
    </a>
  `;
}

async function loadMoreChapters() {
  if (chapterLoading || !work) return;

  chapterLoading = true;
  loadMoreButton.disabled = true;
  sortChaptersButton.disabled = true;
  const nextPage = currentChapterPage + 1;
  if (nextPage === 1) {
    chapterList.setAttribute("aria-busy", "true");
    chapterList.innerHTML = createChapterSkeletonHtml(6);
  } else {
    chapterList.insertAdjacentElement("beforebegin", createLoadingBar("loading-bar--spaced chapter-loading-bar"));
  }

  try {
    const result = await fetchWorkChapters(work.id, {
      page: nextPage,
      pageSize: 20,
      order: chapterOrder,
    });
    const chaptersHtml = result.items.map(renderChapter).join("");
    if (nextPage === 1) chapterList.innerHTML = chaptersHtml;
    else chapterList.insertAdjacentHTML("beforeend", chaptersHtml);
    currentChapterPage = result.page;
    chapterCount.textContent = `${result.total} en total`;
    chapterCount.removeAttribute("aria-label");
    const chapterStat = document.getElementById("workChapterStat");
    if (chapterStat) chapterStat.textContent = Number(result.total || 0).toLocaleString("es-CO");
    loadMoreButton.hidden = result.page >= result.total_pages;

    if (nextPage === 1 && result.items.length && chapterOrder === "desc") {
      latestChapter = result.items[0];
      updateQuickReadAction(latestChapter);
    }

    if (!result.items.length && result.page === 1) {
      chapterList.innerHTML = '<p class="page-status">Aún no hay capítulos publicados.</p>';
    }
  } catch (error) {
    const errorHtml = `<p class="page-status is-error">${escapeHtml(getFriendlyErrorMessage(error))}</p>`;
    if (nextPage === 1) {
      chapterList.innerHTML = errorHtml;
      loadMoreButton.hidden = true;
    } else {
      chapterList.querySelector(".chapter-load-error")?.remove();
      chapterList.insertAdjacentHTML(
        "beforeend",
        `<p class="page-status is-error chapter-load-error">${escapeHtml(getFriendlyErrorMessage(error))}</p>`,
      );
    }
  } finally {
    document.querySelector(".chapter-loading-bar")?.remove();
    chapterList.removeAttribute("aria-busy");
    chapterLoading = false;
    loadMoreButton.disabled = false;
    sortChaptersButton.disabled = false;
  }
}

function renderRelatedWork(item) {
  const cover = safeHttpUrl(item.cover_url);
  const ratingCount = Number(item.rating_count || 0);
  const coverHtml = cover
    ? `<img src="${escapeHtml(cover)}" alt="" loading="lazy" />`
    : '<span class="related-work-fallback">Sin portada</span>';
  const rating = ratingCount > 0 ? `★ ${Number(item.rating_avg || 0).toFixed(1)}` : "Sin valoraciones";

  return `
    <a class="related-work-card" href="./work-detail.html?slug=${encodeURIComponent(item.slug)}">
      <span class="related-work-cover">${coverHtml}</span>
      <span class="related-work-copy">
        <strong>${escapeHtml(item.title || "")}</strong>
        <span>${escapeHtml(getWorkTypeLabel(item.work_type))}</span>
        <small>${escapeHtml(rating)}</small>
      </span>
    </a>
  `;
}

async function loadRelatedWorks(item) {
  const relatedPanel = document.getElementById("relatedWorksPanel");
  const relatedList = document.getElementById("relatedWorksList");
  const genre = item.genres?.[0];
  if (!relatedPanel || !relatedList || !genre?.slug) return;

  try {
    const result = await fetchWorks({
      page: 1,
      pageSize: 6,
      genre: genre.slug,
      sort: "popular",
    });
    const related = (result.items || [])
      .filter((candidate) => candidate.slug !== item.slug)
      .slice(0, 3);
    if (!related.length) return;

    relatedList.innerHTML = related.map(renderRelatedWork).join("");
    relatedPanel.hidden = false;
  } catch {
    // Si falla la consulta, la ficha principal sigue funcionando sin recomendaciones.
  }
}

// === SECCIÓN 3: CARGA PRINCIPAL ===
async function loadWorkPage() {
  if (!slug) {
    workContent.innerHTML =
      '<p class="page-status is-error">No encontramos la historia solicitada.</p>';
    workContent.removeAttribute("aria-busy");
    return;
  }

  try {
    work = await fetchWorkBySlug(slug);
    document.title = `${work.title} — LectorKami`;
    renderWorkDetails(work);
    workContent.removeAttribute("aria-busy");
    const progressRequest = hasSession()
      ? fetchWorkReadProgress(work.id).catch(() => [])
      : Promise.resolve([]);
    loadRelatedWorks(work);
    await loadMoreChapters();
    const progress = await progressRequest;
    latestReadProgress = progress.find((entry) => !entry.is_completed) || null;
    updateQuickReadAction(latestChapter);
  } catch (error) {
    workContent.innerHTML =
      `<p class="page-status is-error">${escapeHtml(getFriendlyErrorMessage(error))}</p>`;
    workContent.removeAttribute("aria-busy");
    workDetailLayout.hidden = true;
    loadMoreButton.hidden = true;
  }
}

loadMoreButton.addEventListener("click", loadMoreChapters);
sortChaptersButton.addEventListener("click", () => {
  chapterOrder = chapterOrder === "desc" ? "asc" : "desc";
  const nextOrderLabel = chapterOrder === "desc" ? "Más recientes" : "Más antiguos";
  sortChaptersButton.querySelector("span:last-child").textContent = nextOrderLabel;
  sortChaptersButton.setAttribute(
    "aria-label",
    `Cambiar orden: ${chapterOrder === "desc" ? "mostrar los más antiguos primero" : "mostrar los más recientes primero"}`,
  );
  chapterList.replaceChildren();
  currentChapterPage = 0;
  loadMoreButton.hidden = true;
  loadMoreChapters();
});
loadWorkPage();
