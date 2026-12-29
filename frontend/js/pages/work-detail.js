// Controlador de la ficha completa de una obra (work-detail.html).

import { appUrl, cloneTemplate, cloneTemplates, formatChapterNumber, getFriendlyErrorMessage } from "../core/helpers.js";
import { fetchWorkChapters, fetchWorkBySlug, fetchWorks, fetchWorkReadProgress } from "../api/works.js";
import { loadLayout } from "../layout/loader.js";
import { createLoadingBar } from "../core/loading.js";
import {
  buildChapterRowElement,
  buildRelatedWorkElement,
  buildWorkHeroElement,
  buildWorkSidebarElement,
  buildWorkSynopsisElement,
} from "./work-detail-view.js";
import { hasSession } from "../core/session.js";

loadLayout();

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

// Monta hero, sinopsis y ficha de la obra.
function renderWorkDetails(item) {
  const { element, safeBackdrop } = buildWorkHeroElement(item);
  workContent.replaceChildren(element);

  if (safeBackdrop) {
    const backdropEl = workContent.querySelector(".work-detail-backdrop");
    if (backdropEl) backdropEl.style.backgroundImage = `url(${JSON.stringify(safeBackdrop)})`;
  }

  workSynopsisPanel.replaceChildren(buildWorkSynopsisElement(item));
  workInfoSidebar.replaceChildren(buildWorkSidebarElement(item));
  workDetailLayout.hidden = false;
}

// Actualiza el botón principal de lectura.
function updateQuickReadAction(chapter = latestChapter) {
  const quickActions = document.getElementById("workQuickActions");
  const resumeChapterId = latestReadProgress && !latestReadProgress.is_completed
    ? latestReadProgress.chapter_id
    : null;
  const targetChapterId = resumeChapterId || chapter?.id;
  if (!quickActions || !targetChapterId) return;

  const href = appUrl(`pages/reader.html?work=${encodeURIComponent(work.slug)}&chapter=${encodeURIComponent(targetChapterId)}`);
  const action = cloneTemplate("templateReadAction");
  action.href = href;
  action.querySelector("[data-action-label]").textContent = resumeChapterId
    ? "Continuar leyendo"
    : `Leer capítulo ${formatChapterNumber(chapter.chapter_number)}`;
  quickActions.replaceChildren(action);
}

// Carga la siguiente tanda de capítulos.
async function loadMoreChapters() {
  if (chapterLoading || !work) return;

  chapterLoading = true;
  loadMoreButton.disabled = true;
  sortChaptersButton.disabled = true;
  const nextPage = currentChapterPage + 1;

  if (nextPage === 1) {
    chapterList.setAttribute("aria-busy", "true");
    chapterList.replaceChildren(...cloneTemplates("templateChapterSkeleton", 6));
  } else {
    chapterList.insertAdjacentElement("beforebegin", createLoadingBar("loading-bar--spaced chapter-loading-bar"));
  }

  try {
    const result = await fetchWorkChapters(work.id, {
      page: nextPage,
      pageSize: 20,
      order: chapterOrder,
    });
    const chapterRows = result.items.map((chapter) => buildChapterRowElement(chapter, work.slug));
    if (nextPage === 1) chapterList.replaceChildren(...chapterRows);
    else chapterList.append(...chapterRows);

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
      const emptyMessage = document.createElement("p");
      emptyMessage.className = "page-status";
      emptyMessage.textContent = "Aún no hay capítulos publicados.";
      chapterList.replaceChildren(emptyMessage);
    }
  } catch (error) {
    const errorMessage = document.createElement("p");
    errorMessage.className = "page-status is-error";
    errorMessage.textContent = getFriendlyErrorMessage(error);
    if (nextPage === 1) {
      chapterList.replaceChildren(errorMessage);
      loadMoreButton.hidden = true;
    } else {
      chapterList.querySelector(".chapter-load-error")?.remove();
      errorMessage.classList.add("chapter-load-error");
      chapterList.append(errorMessage);
    }
  } finally {
    document.querySelector(".chapter-loading-bar")?.remove();
    chapterList.removeAttribute("aria-busy");
    chapterLoading = false;
    loadMoreButton.disabled = false;
    sortChaptersButton.disabled = false;
  }
}

// Carga obras relacionadas del mismo género.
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

    relatedList.replaceChildren(...related.map(buildRelatedWorkElement));
    relatedPanel.hidden = false;
  } catch {
    // La ficha principal sigue funcionando si fallan las recomendaciones.
  }
}

// Carga los datos completos de la ficha.
async function loadWorkPage() {
  if (!slug) {
    const message = document.createElement("p");
    message.className = "page-status is-error";
    message.textContent = "No encontramos la historia solicitada.";
    workContent.replaceChildren(message);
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
    const message = document.createElement("p");
    message.className = "page-status is-error";
    message.textContent = getFriendlyErrorMessage(error);
    workContent.replaceChildren(message);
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
