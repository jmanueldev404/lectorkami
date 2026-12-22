// Controla el lector de capítulos (reader.html).

import { fetchChapter, fetchWorkChapters } from "../api/chapters-api.js";
import { fetchWorkReadProgress, saveReadProgress } from "../api/reading-api.js";
import { fetchWorkBySlug } from "../api/works-api.js";
import { createLoadingBar } from "../components/loading-indicator.js";
import {
  getReaderModePreference,
  getReaderTopbarPreference,
  hasSession,
  saveReaderModePreference,
  saveReaderTopbarPreference,
} from "../storage/session-store.js";
import { createLinesSkeletonHtml, escapeHtml, safeHttpUrl } from "../utils/html-url-helpers.js";
import { getFriendlyErrorMessage } from "../utils/error-messages.js";

// Inicialización y modos de lectura
const readerParams = new URLSearchParams(window.location.search);
const chapterId = readerParams.get("chapter");
const workSlug = readerParams.get("work");

const backLink = document.getElementById("backToWork");
const title = document.getElementById("chapterTitle");
const pagesContainer = document.getElementById("readerPages");
const settingsToggle = document.getElementById("readerSettingsToggle");
const settingsPanel = document.getElementById("readerSettingsPanel");
const settingsClose = document.getElementById("readerSettingsClose");
const fullscreenToggle = document.getElementById("readerFullscreenToggle");
const readerApp = document.querySelector(".reader-app");
const readerTopbar = document.querySelector(".reader-topbar");
const prevChapterControl = document.getElementById("readerPrevChapter");
const nextChapterControl = document.getElementById("readerNextChapter");
const modeButtons = document.querySelectorAll("[data-reader-mode]");
const topbarButtons = document.querySelectorAll("[data-reader-topbar]");

let prevChapterHref = "";
let nextChapterHref = "";
let totalChapterPages = 0;
let highestViewedPage = 0;
let savedReadPage = 0;
let pendingReadPage = 0;
let readProgressTimer = null;
let isSavingReadProgress = false;

if (workSlug && backLink) {
  backLink.href = `./work-detail.html?slug=${encodeURIComponent(workSlug)}`;
  fetchWorkBySlug(workSlug)
    .then((work) => {
      backLink.textContent = work.title || "Volver a la obra";
    })
    .catch(() => {});
}

settingsToggle.addEventListener("click", () => {
  const isOpen = settingsToggle.getAttribute("aria-expanded") === "true";
  settingsToggle.setAttribute("aria-expanded", String(!isOpen));
  settingsPanel.hidden = isOpen;
  if (!isOpen) readerTopbar.classList.remove("is-hidden");
});

function closeReaderSettings() {
  settingsPanel.hidden = true;
  settingsToggle.setAttribute("aria-expanded", "false");
}

settingsClose.addEventListener("click", closeReaderSettings);

document.addEventListener("click", (event) => {
  if (
    !settingsPanel.hidden &&
    !settingsPanel.contains(event.target) &&
    !settingsToggle.contains(event.target)
  ) closeReaderSettings();
});

function updateFullscreenButton() {
  const isFullscreen = Boolean(document.fullscreenElement);
  fullscreenToggle.setAttribute(
    "aria-label",
    isFullscreen ? "Salir de pantalla completa" : "Activar pantalla completa",
  );
  fullscreenToggle.title = isFullscreen ? "Salir de pantalla completa" : "Pantalla completa";
}

fullscreenToggle.addEventListener("click", async () => {
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else {
      await document.documentElement.requestFullscreen();
    }
  } catch {
    // El lector sigue disponible si el navegador bloquea el modo de pantalla completa.
  }
});
document.addEventListener("fullscreenchange", updateFullscreenButton);

function applyReaderMode(mode) {
  const selectedMode = ["wide", "webtoon"].includes(mode) ? "complete" : mode;
  pagesContainer.classList.remove("mode-compact", "mode-wide");
  if (selectedMode === "compact") pagesContainer.classList.add("mode-compact");
  if (selectedMode === "complete") pagesContainer.classList.add("mode-wide");

  modeButtons.forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.readerMode === selectedMode));
  });
}

applyReaderMode(getReaderModePreference());

modeButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const mode = button.dataset.readerMode || "standard";
    saveReaderModePreference(mode);
    applyReaderMode(mode);
  });
});

function applyReaderTopbarBehavior(behavior) {
  readerApp.classList.toggle("reader-app--auto-hide", behavior === "auto-hide");
  readerTopbar.classList.remove("is-hidden");
  topbarButtons.forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.readerTopbar === behavior));
  });
}

let readerTopbarBehavior = getReaderTopbarPreference();
let lastReaderScrollY = window.scrollY;
applyReaderTopbarBehavior(readerTopbarBehavior);
topbarButtons.forEach((button) => {
  button.addEventListener("click", () => {
    readerTopbarBehavior = button.dataset.readerTopbar || "fixed";
    saveReaderTopbarPreference(readerTopbarBehavior);
    applyReaderTopbarBehavior(readerTopbarBehavior);
  });
});

window.addEventListener("scroll", () => {
  if (readerTopbarBehavior !== "auto-hide" || !settingsPanel.hidden) return;
  const currentScrollY = window.scrollY;
  if (currentScrollY < 60 || currentScrollY < lastReaderScrollY - 4) {
    readerTopbar.classList.remove("is-hidden");
  } else if (currentScrollY > lastReaderScrollY + 4) {
    readerTopbar.classList.add("is-hidden");
  }
  lastReaderScrollY = currentScrollY;
}, { passive: true });

// Navegación entre capítulos y teclado
function buildChapterHref(targetChapterId) {
  const params = new URLSearchParams({ chapter: String(targetChapterId) });
  if (workSlug) params.set("work", workSlug);
  return `./reader.html?${params.toString()}`;
}

function renderChapterNav(prevChapter, nextChapter) {
  prevChapterHref = prevChapter ? buildChapterHref(prevChapter.id) : "";
  nextChapterHref = nextChapter ? buildChapterHref(nextChapter.id) : "";

  [
    [prevChapterControl, prevChapter, prevChapterHref, "Capítulo anterior"],
    [nextChapterControl, nextChapter, nextChapterHref, "Capítulo siguiente"],
  ].forEach(([control, chapter, href, label]) => {
    if (!chapter) {
      control.removeAttribute("href");
      control.classList.add("is-disabled");
      control.setAttribute("aria-disabled", "true");
      control.setAttribute("aria-label", `No hay ${label.toLowerCase()}`);
      control.removeAttribute("title");
      return;
    }

    control.href = href;
    control.classList.remove("is-disabled");
    control.removeAttribute("aria-disabled");
    control.setAttribute("aria-label", label);
    control.title = `Capítulo ${chapter.chapter_number}`;
  });
}

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !settingsPanel.hidden) {
    closeReaderSettings();
    settingsToggle.focus();
    return;
  }

  const activeTag = document.activeElement?.tagName;
  if (
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    document.activeElement?.isContentEditable ||
    ["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(activeTag)
  ) return;

  if (event.key === "ArrowLeft" && prevChapterHref) {
    event.preventDefault();
    window.location.assign(prevChapterHref);
  } else if (event.key === "ArrowRight" && nextChapterHref) {
    event.preventDefault();
    window.location.assign(nextChapterHref);
  }
});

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
    renderChapterNav(prevChapter, nextChapter);
  } catch {
    // No bloqueante: el lector sigue mostrando las páginas si falla la lista de capítulos.
  }
}

// Carga del capítulo y progreso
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

    const totalPages = chapter.page_count ?? chapter.pages.length;
    totalChapterPages = totalPages;

    if (!chapter.pages.length) {
      pagesContainer.innerHTML =
        '<p class="page-status">Este capítulo aún no tiene páginas.</p>';
      pagesContainer.removeAttribute("aria-busy");
      loadSiblingChapters(chapter);
      return;
    }

    pagesContainer.innerHTML = chapter.pages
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
    pagesContainer.removeAttribute("aria-busy");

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

    if (hasSession()) {
      try {
        const progressItems = await fetchWorkReadProgress(chapter.work_id);
        const savedProgress = progressItems.find((item) => item.chapter_id === chapter.id);
        if (savedProgress) {
          savedReadPage = Number(savedProgress.last_page_read) || 0;
          highestViewedPage = Math.min(savedReadPage, totalChapterPages);
        }
      } catch {
        // El lector puede continuar aunque no se pueda consultar el progreso guardado.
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
    const errorMessage = getFriendlyErrorMessage(error);
    pagesContainer.innerHTML = "";
    const errorStatus = document.createElement("p");
    errorStatus.className = "page-status is-error";
    errorStatus.textContent = errorMessage;
    pagesContainer.append(errorStatus);
    pagesContainer.removeAttribute("aria-busy");
  }
}

loadChapter();
