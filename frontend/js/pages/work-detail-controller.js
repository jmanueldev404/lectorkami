// Controlador de la ficha completa de una obra (work-detail.html).

import { fetchWorkChapters } from "../api/chapters-api.js";
import { fetchWorkBySlug, fetchWorks } from "../api/works-api.js";
import { fetchWorkReadProgress } from "../api/reading-api.js";
import { initPageShell } from "../components/app-shell.js";
import { createLoadingBar } from "../components/loading-indicator.js";
import { createChapterSkeletonHtml } from "../components/skeletons.js";
import {
  buildChapterRowHtml,
  buildRelatedWorkHtml,
  buildWorkHeroHtml,
  buildWorkSidebarHtml,
  buildWorkSynopsisHtml,
} from "../components/work-detail-view.js";
import { formatChapterNumber } from "../utils/formatters.js";
import { escapeHtml } from "../utils/html-url-helpers.js";
import { getFriendlyErrorMessage } from "../utils/error-messages.js";
import { hasSession } from "../storage/session-store.js";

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
  const { html, safeBackdrop } = buildWorkHeroHtml(item);
  workContent.innerHTML = html;

  if (safeBackdrop) {
    const backdropEl = workContent.querySelector(".work-detail-backdrop");
    if (backdropEl) backdropEl.style.backgroundImage = `url(${JSON.stringify(safeBackdrop)})`;
  }

  workSynopsisPanel.innerHTML = buildWorkSynopsisHtml(item);
  workInfoSidebar.innerHTML = buildWorkSidebarHtml(item);
  workDetailLayout.hidden = false;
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
    : `Leer capítulo ${escapeHtml(formatChapterNumber(chapter.chapter_number))}`;

  quickActions.innerHTML = `
    <a class="btn-solid-accent work-read-button" href="${escapeHtml(href)}">
      <span class="icon icon--catalog" aria-hidden="true"></span>
      ${actionLabel}
      <span class="icon icon--arrow-right icon--15" aria-hidden="true"></span>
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
    const chaptersHtml = result.items.map((chapter) => buildChapterRowHtml(chapter, work.slug)).join("");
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

    relatedList.innerHTML = related.map(buildRelatedWorkHtml).join("");
    relatedPanel.hidden = false;
  } catch {
    // La ficha principal sigue funcionando si fallan las recomendaciones.
  }
}

async function loadWorkPage() {
  if (!slug) {
    workContent.innerHTML = '<p class="page-status is-error">No encontramos la historia solicitada.</p>';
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
    workContent.innerHTML = `<p class="page-status is-error">${escapeHtml(getFriendlyErrorMessage(error))}</p>`;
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
