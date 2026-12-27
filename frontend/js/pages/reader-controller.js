// Controlador del lector de capítulos (reader.html): carga, páginas y progreso.

import { fetchChapter, fetchWorkChapters } from "../api/chapters-api.js";
import { fetchWorkReadProgress, saveReadProgress } from "../api/reading-api.js";
import { fetchWorkBySlug } from "../api/works-api.js";
import { createLoadingBar } from "../components/loading-indicator.js";
import { initReaderControls } from "../components/reader-controls.js";
import { createLinesSkeletonHtml } from "../components/skeletons.js";
import { hasSession } from "../storage/session-store.js";
import { escapeHtml, safeHttpUrl } from "../utils/html-url-helpers.js";
import { getFriendlyErrorMessage } from "../utils/error-messages.js";

const readerParams = new URLSearchParams(window.location.search);
const chapterId = readerParams.get("chapter");
const workSlug = readerParams.get("work");

const backLink = document.getElementById("backToWork");
const title = document.getElementById("chapterTitle");
const pagesContainer = document.getElementById("readerPages");

let totalChapterPages = 0;
let highestViewedPage = 0;
let savedReadPage = 0;
let pendingReadPage = 0;
let readProgressTimer = null;
let isSavingReadProgress = false;

const { setChapterNav } = initReaderControls({
  pagesContainer,
  readerApp: document.querySelector(".reader-app"),
  readerTopbar: document.querySelector(".reader-topbar"),
  settingsToggle: document.getElementById("readerSettingsToggle"),
  settingsPanel: document.getElementById("readerSettingsPanel"),
  settingsClose: document.getElementById("readerSettingsClose"),
  fullscreenToggle: document.getElementById("readerFullscreenToggle"),
  prevChapterControl: document.getElementById("readerPrevChapter"),
  nextChapterControl: document.getElementById("readerNextChapter"),
  modeButtons: document.querySelectorAll("[data-reader-mode]"),
  topbarButtons: document.querySelectorAll("[data-reader-topbar]"),
  workSlug,
});

if (workSlug && backLink) {
  backLink.href = `./work-detail.html?slug=${encodeURIComponent(workSlug)}`;
  fetchWorkBySlug(workSlug)
    .then((work) => {
      backLink.textContent = work.title || "Volver a la obra";
    })
    .catch(() => {});
}

async function flushReadProgress() {
  if (!hasSession() || isSavingReadProgress || pendingReadPage <= savedReadPage) return;
  isSavingReadProgress = true;

  try {
    while (pendingReadPage > savedReadPage) {
      const pageToSave = pendingReadPage;
      pendingReadPage = savedReadPage;
      await saveReadProgress({
        chapterId,
        lastPageRead: pageToSave,
        isCompleted: pageToSave >= totalChapterPages,
      });
      savedReadPage = pageToSave;
    }
  } catch {
    pendingReadPage = Math.max(pendingReadPage, highestViewedPage);
  } finally {
    isSavingReadProgress = false;
  }
}

function recordViewedPage(pageNumber) {
  highestViewedPage = Math.max(highestViewedPage, pageNumber);
  if (!hasSession() || highestViewedPage <= savedReadPage) return;

  pendingReadPage = Math.max(pendingReadPage, highestViewedPage);
  window.clearTimeout(readProgressTimer);
  readProgressTimer = window.setTimeout(() => void flushReadProgress(), 700);
}

async function loadSiblingChapters(chapter) {
  try {
    const result = await fetchWorkChapters(chapter.work_id, { page: 1, pageSize: 100 });
    const orderedAsc = [...(result.items || [])].sort(
      (a, b) => Number(a.chapter_number) - Number(b.chapter_number),
    );
    const currentIndex = orderedAsc.findIndex((item) => item.id === chapter.id);
    if (currentIndex === -1) return;

    const prevChapter = currentIndex > 0 ? orderedAsc[currentIndex - 1] : null;
    const nextChapter = currentIndex < orderedAsc.length - 1 ? orderedAsc[currentIndex + 1] : null;
    setChapterNav(prevChapter, nextChapter);
  } catch {
    // No bloqueante: el lector sigue mostrando las páginas.
  }
}

function renderChapterPages(pages) {
  pagesContainer.innerHTML = pages
    .map((page) => {
      const safeUrl = safeHttpUrl(page.image_url);
      if (!safeUrl) {
        return `<p class="page-status is-error">No se pudo mostrar la página ${escapeHtml(page.page_number)}.</p>`;
      }
      const widthAttr = page.width ? ` width="${Number(page.width)}"` : "";
      const heightAttr = page.height ? ` height="${Number(page.height)}"` : "";
      return `
        <figure class="reader-page-figure">
          <img
            src="${escapeHtml(safeUrl)}"
            alt="Página ${escapeHtml(page.page_number)}"
            loading="lazy"
            decoding="async"${widthAttr}${heightAttr}
          />
        </figure>
      `;
    })
    .join("");

  pagesContainer.querySelectorAll("img").forEach((img) => {
    img.addEventListener(
      "error",
      () => {
        const figure = img.closest(".reader-page-figure");
        if (!figure) return;
        const fallback = document.createElement("p");
        fallback.className = "page-status is-error";
        fallback.textContent = `No pudimos cargar ${img.alt || "esta página"}.`;
        figure.replaceChildren(fallback);
      },
      { once: true },
    );
  });
}

async function loadChapter() {
  if (!chapterId) {
    title.textContent = "No encontramos el capítulo.";
    title.classList.remove("skeleton-heading-line");
    pagesContainer.removeAttribute("aria-busy");
    return;
  }

  pagesContainer.setAttribute("aria-busy", "true");
  pagesContainer.innerHTML = `<div class="reader-loading-skeleton" aria-hidden="true">${createLinesSkeletonHtml(8)}</div>`;
  pagesContainer.prepend(createLoadingBar("loading-bar--spaced"));

  try {
    const chapter = await fetchChapter(chapterId);
    title.textContent = `Capítulo ${chapter.chapter_number}`;
    title.classList.remove("skeleton-heading-line");
    document.title = `${chapter.title || title.textContent} — LectorKami`;

    totalChapterPages = chapter.page_count ?? chapter.pages.length;

    if (!chapter.pages.length) {
      pagesContainer.innerHTML = '<p class="page-status">Este capítulo aún no tiene páginas.</p>';
      pagesContainer.removeAttribute("aria-busy");
      loadSiblingChapters(chapter);
      return;
    }

    renderChapterPages(chapter.pages);
    pagesContainer.removeAttribute("aria-busy");

    if (hasSession()) {
      try {
        const progressItems = await fetchWorkReadProgress(chapter.work_id);
        const savedProgress = progressItems.find((item) => item.chapter_id === chapter.id);
        if (savedProgress) {
          savedReadPage = Number(savedProgress.last_page_read) || 0;
          highestViewedPage = Math.min(savedReadPage, totalChapterPages);
        }
      } catch {
        // El lector continúa aunque no se pueda consultar el progreso guardado.
      }
    }

    const pageObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const pageNumber = Number(entry.target.dataset.readerPage);
          if (Number.isFinite(pageNumber) && pageNumber > 0) recordViewedPage(pageNumber);
        });
      },
      { rootMargin: "-12% 0px -75% 0px", threshold: 0 },
    );
    pagesContainer.querySelectorAll(".reader-page-figure").forEach((figure, index) => {
      figure.dataset.readerPage = String(Number(chapter.pages[index]?.page_number) || index + 1);
      pageObserver.observe(figure);
    });

    loadSiblingChapters(chapter);
  } catch (error) {
    title.textContent = "No pudimos abrir el capítulo.";
    title.classList.remove("skeleton-heading-line");
    pagesContainer.innerHTML = "";
    const errorStatus = document.createElement("p");
    errorStatus.className = "page-status is-error";
    errorStatus.textContent = getFriendlyErrorMessage(error);
    pagesContainer.append(errorStatus);
    pagesContainer.removeAttribute("aria-busy");
  }
}

loadChapter();
