// ============================================================================
// ARCHIVO: reader-controller.js
// QUÉ HACE: Controla la lectura de un capítulo (reader.html): muestra páginas,
//           permite elegir modo de ancho/webtoon, habilita atajos de teclado y
//           guarda el progreso cuando hay sesión iniciada.
// SECCIONES:
//   1. Inicialización, barra de modos de lectura y enlace de retorno
//   2. Navegación entre capítulo anterior y siguiente (con atajos de teclado)
//   3. Carga del capítulo, manejo de errores por imagen y guardado de progreso
// ============================================================================

import { fetchChapter, fetchWorkChapters } from "../api/chapters-api.js";
import { saveReadProgress } from "../api/reading-api.js";
import { initPageShell } from "../components/app-shell.js";
import { createLoadingBar } from "../components/loading-indicator.js";
import {
  getReaderModePreference,
  hasSession,
  saveReaderModePreference,
} from "../storage/session-store.js";
import { createLinesSkeletonHtml, escapeHtml, safeHttpUrl } from "../utils/html-url-helpers.js";
import { getFriendlyErrorMessage } from "../utils/error-messages.js";

// === SECCIÓN 1: INICIALIZACIÓN Y MODOS DE LECTURA ===
initPageShell();

const readerParams = new URLSearchParams(window.location.search);
const chapterId = readerParams.get("chapter");
const workSlug = readerParams.get("work");

const backLink = document.getElementById("backToWork");
const title = document.getElementById("chapterTitle");
const details = document.getElementById("chapterDetails");
const pagesContainer = document.getElementById("readerPages");
const navContainers = document.querySelectorAll("[data-reader-nav]");
const modeButtons = document.querySelectorAll("[data-reader-mode]");

let prevChapterHref = "";
let nextChapterHref = "";

if (workSlug && backLink) {
  backLink.href = `./work-detail.html?slug=${encodeURIComponent(workSlug)}`;
}

function applyReaderMode(mode) {
  pagesContainer.classList.remove("mode-wide", "mode-webtoon");
  if (mode === "wide") pagesContainer.classList.add("mode-wide");
  if (mode === "webtoon") pagesContainer.classList.add("mode-webtoon");

  modeButtons.forEach((button) => {
    const isActive = button.dataset.readerMode === mode;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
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

// === SECCIÓN 2: NAVEGACIÓN ENTRE CAPÍTULOS Y TECLADO ===
function buildChapterHref(targetChapterId) {
  const params = new URLSearchParams({ chapter: String(targetChapterId) });
  if (workSlug) params.set("work", workSlug);
  return `./reader.html?${params.toString()}`;
}

function renderChapterNav(prevChapter, nextChapter) {
  const workHref = workSlug ? `./work-detail.html?slug=${encodeURIComponent(workSlug)}` : "./works.html";
  prevChapterHref = prevChapter ? buildChapterHref(prevChapter.id) : "";
  nextChapterHref = nextChapter ? buildChapterHref(nextChapter.id) : "";

  const html = `
    <div class="reader-nav-group">
      ${
        prevChapter
          ? `<a class="btn-outline-accent" href="${escapeHtml(prevChapterHref)}">← Cap. ${escapeHtml(prevChapter.chapter_number)}</a>`
          : '<span class="btn-outline-accent is-disabled" aria-disabled="true">← Anterior</span>'
      }
      <a class="btn-outline-accent" href="${escapeHtml(workHref)}">Índice</a>
      ${
        nextChapter
          ? `<a class="btn-solid-accent" href="${escapeHtml(nextChapterHref)}">Cap. ${escapeHtml(nextChapter.chapter_number)} →</a>`
          : '<span class="btn-outline-accent is-disabled" aria-disabled="true">Siguiente →</span>'
      }
    </div>
  `;

  navContainers.forEach((container) => {
    container.innerHTML = html;
    container.hidden = false;
  });
}

document.addEventListener("keydown", (event) => {
  const activeTag = document.activeElement?.tagName;
  if (activeTag === "INPUT" || activeTag === "TEXTAREA" || activeTag === "SELECT") return;

  if (event.key === "ArrowLeft" && prevChapterHref) {
    window.location.assign(prevChapterHref);
  } else if (event.key === "ArrowRight" && nextChapterHref) {
    window.location.assign(nextChapterHref);
  }
});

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

// === SECCIÓN 3: CARGA DEL CAPÍTULO Y PROGRESO ===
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
    title.textContent = chapter.title || `Capítulo ${chapter.chapter_number}`;
    title.classList.remove("skeleton-heading-line");
    document.title = `${title.textContent} — LectorKami`;

    const totalPages = chapter.page_count ?? chapter.pages.length;
    details.textContent = `${totalPages} ${totalPages === 1 ? "página" : "páginas"}`;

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

    loadSiblingChapters(chapter);

    if (hasSession()) {
      saveReadProgress({
        chapterId: chapter.id,
        lastPageRead: Math.max(1, totalPages),
        isCompleted: true,
      }).catch(() => {});
    }
  } catch (error) {
    title.textContent = "No pudimos abrir el capítulo.";
    title.classList.remove("skeleton-heading-line");
    details.textContent = getFriendlyErrorMessage(error);
    details.classList.add("is-error");
    pagesContainer.innerHTML = "";
    pagesContainer.removeAttribute("aria-busy");
  }
}

loadChapter();
