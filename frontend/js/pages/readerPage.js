import { fetchChapter, fetchWorkChapters } from "../api/chapters.api.js";
import { saveReadProgress } from "../api/reading.api.js";
import { initPageShell } from "../components/pageShell.js";
import { getToken } from "../storage/sessionToken.js";
import { escapeHtml, safeHttpUrl } from "../utils/dom.js";
import { getFriendlyErrorMessage } from "../utils/errors.js";

initPageShell();

const readerParams = new URLSearchParams(window.location.search);
const chapterId = readerParams.get("chapter");
const workSlug = readerParams.get("work");
const backLink = document.getElementById("backToWork");
const title = document.getElementById("chapterTitle");
const details = document.getElementById("chapterDetails");
const pagesContainer = document.getElementById("readerPages");
const navContainers = document.querySelectorAll("[data-reader-nav]");

if (workSlug) {
  backLink.href = `./work.html?slug=${encodeURIComponent(workSlug)}`;
}

function buildChapterHref(targetChapterId) {
  const params = new URLSearchParams({ chapter: String(targetChapterId) });
  if (workSlug) params.set("work", workSlug);
  return `./reader.html?${params.toString()}`;
}

function renderChapterNav(prevChapter, nextChapter) {
  const workHref = workSlug ? `./work.html?slug=${encodeURIComponent(workSlug)}` : "./works.html";
  const html = `
    <div class="reader-nav-group">
      ${
        prevChapter
          ? `<a class="btn-outline-accent" href="${escapeHtml(buildChapterHref(prevChapter.id))}">← Cap. ${escapeHtml(prevChapter.chapter_number)}</a>`
          : '<span class="btn-outline-accent is-disabled" aria-disabled="true">← Anterior</span>'
      }
      <a class="btn-outline-accent" href="${escapeHtml(workHref)}">Índice</a>
      ${
        nextChapter
          ? `<a class="btn-solid-accent" href="${escapeHtml(buildChapterHref(nextChapter.id))}">Cap. ${escapeHtml(nextChapter.chapter_number)} →</a>`
          : '<span class="btn-outline-accent is-disabled" aria-disabled="true">Siguiente →</span>'
      }
    </div>
  `;
  navContainers.forEach((container) => {
    container.innerHTML = html;
    container.hidden = false;
  });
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
    // Non-blocking: reader still displays pages if chapter list fails.
  }
}

async function loadChapter() {
  if (!chapterId) {
    title.textContent = "No encontramos el capítulo.";
    return;
  }

  pagesContainer.innerHTML = '<p class="page-status">Cargando páginas...</p>';

  try {
    const chapter = await fetchChapter(chapterId);
    title.textContent = chapter.title || `Capítulo ${chapter.chapter_number}`;
    document.title = `${title.textContent} — LectorKami`;
    const totalPages = chapter.page_count ?? chapter.pages.length;
    details.textContent = `${totalPages} ${totalPages === 1 ? "página" : "páginas"}`;

    if (!chapter.pages.length) {
      pagesContainer.innerHTML =
        '<p class="page-status">Este capítulo aún no tiene páginas.</p>';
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

    if (getToken()) {
      saveReadProgress({
        chapterId: chapter.id,
        lastPageRead: Math.max(1, totalPages),
        isCompleted: true,
      }).catch(() => {});
    }
  } catch (error) {
    title.textContent = "No pudimos abrir el capítulo.";
    details.textContent = getFriendlyErrorMessage(error);
    details.classList.add("is-error");
    pagesContainer.innerHTML = "";
  }
}

loadChapter();
