// ============================================================================
// ARCHIVO: controlador-detalle-obra.js
// QUÉ HACE: Carga la ficha completa de una obra (work.html), muestra un acceso
//           directo al último capítulo disponible y pagina su lista de capítulos.
// SECCIONES:
//   1. Inicialización y renderizado de la ficha técnica con fondo ambiental
//   2. Renderizado y carga paginada de capítulos
//   3. Flujo principal de carga de la página
// ============================================================================

import { fetchWorkChapters } from "../servicios-api/api-capitulos.js";
import { fetchWorkBySlug } from "../servicios-api/api-obras.js";
import { initPageShell } from "../componentes/marco-aplicacion.js";
import { getWorkStatusLabel, getWorkTypeLabel } from "../utilidades/etiquetas-de-obras.js";
import { escapeHtml, safeHttpUrl } from "../utilidades/ayuda-html-y-urls.js";
import { getFriendlyErrorMessage } from "../utilidades/mensajes-de-error.js";

// === SECCIÓN 1: INICIALIZACIÓN Y FICHA DE OBRA ===
initPageShell();

const workContent = document.getElementById("workContent");
const chapterList = document.getElementById("chapterList");
const chapterCount = document.getElementById("chapterCount");
const loadMoreButton = document.getElementById("loadMoreChapters");
const slug = new URLSearchParams(window.location.search).get("slug");

let work;
let currentChapterPage = 0;
let chapterLoading = false;

function renderWorkDetails(item) {
  const title = escapeHtml(item.title);
  const safeCover = safeHttpUrl(item.cover_url);
  const safeBackdrop = safeHttpUrl(item.banner_url) || safeCover;

  const backdropHtml = safeBackdrop
    ? `<div class="work-detail-backdrop" style="background-image: url('${escapeHtml(safeBackdrop)}')" aria-hidden="true"></div>`
    : "";

  const coverHtml = safeCover
    ? `<img class="work-detail-cover" src="${escapeHtml(safeCover)}" alt="Portada de ${title}" />`
    : `<div class="work-detail-cover work-detail-cover-fallback" aria-hidden="true">Sin portada</div>`;

  const alternativeTitles = item.alternative_titles?.length
    ? `<p class="work-alternative-title">También conocida como: ${item.alternative_titles.map(escapeHtml).join(", ")}</p>`
    : "";

  const facts = [];
  if (item.author) facts.push(["Autor", item.author]);
  if (item.artist) facts.push(["Ilustración", item.artist]);
  if (item.release_year) facts.push(["Año", item.release_year]);
  if (item.status) facts.push(["Estado", getWorkStatusLabel(item.status)]);
  facts.push(["Tipo", getWorkTypeLabel(item.work_type)]);
  facts.push(["Lecturas", Number(item.views_count || 0).toLocaleString("es-CO")]);
  facts.push(["Valoración", Number(item.rating_avg || 0).toFixed(1)]);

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

  const genresHtml = item.genres?.length
    ? `<div class="work-genres">${item.genres.map((genre) => `<span class="work-genre">${escapeHtml(genre.name)}</span>`).join("")}</div>`
    : "";

  workContent.innerHTML = `
    <article class="work-detail-card">
      ${backdropHtml}
      ${coverHtml}
      <div>
        <p class="page-kicker">${escapeHtml(getWorkTypeLabel(item.work_type))}</p>
        <h1 class="work-detail-title">${title}</h1>
        ${alternativeTitles}
        <div id="workQuickActions" class="work-detail-actions"></div>
        <p class="work-synopsis">${escapeHtml(item.synopsis || "Esta historia todavía no tiene una descripción.")}</p>
        <dl class="work-facts">${factsHtml}</dl>
        ${genresHtml}
      </div>
    </article>
  `;
}

// === SECCIÓN 2: LISTA PAGINADA DE CAPÍTULOS ===
function renderChapter(chapter) {
  const chapterNumber = escapeHtml(chapter.chapter_number);
  const title = escapeHtml(chapter.title || `Capítulo ${chapterNumber}`);

  return `
    <a class="chapter-row" href="./reader.html?work=${encodeURIComponent(work.slug)}&chapter=${encodeURIComponent(chapter.id)}">
      <div>
        <h3 class="chapter-name">${title}</h3>
        <p class="chapter-meta">Capítulo ${chapterNumber} · ${chapter.page_count} páginas</p>
      </div>
      <span class="chapter-views-pill">${Number(chapter.views_count || 0).toLocaleString("es-CO")} lecturas</span>
    </a>
  `;
}

function updateQuickReadAction(latestChapter) {
  const quickActions = document.getElementById("workQuickActions");
  if (!quickActions || !latestChapter) return;

  const href = `./reader.html?work=${encodeURIComponent(work.slug)}&chapter=${encodeURIComponent(latestChapter.id)}`;
  quickActions.innerHTML = `
    <a class="btn-solid-accent" href="${escapeHtml(href)}">
      Leer Cap. ${escapeHtml(latestChapter.chapter_number)}
      <span class="icon icon--arrow-right" style="width: 15px; height: 15px;" aria-hidden="true"></span>
    </a>
  `;
}

async function loadMoreChapters() {
  if (chapterLoading || !work) return;

  chapterLoading = true;
  loadMoreButton.disabled = true;
  const nextPage = currentChapterPage + 1;

  try {
    const result = await fetchWorkChapters(work.id, {
      page: nextPage,
      pageSize: 20,
    });
    chapterList.insertAdjacentHTML(
      "beforeend",
      result.items.map(renderChapter).join(""),
    );
    currentChapterPage = result.page;
    chapterCount.textContent = `${result.total} en total`;
    loadMoreButton.hidden = result.page >= result.total_pages;

    if (nextPage === 1 && result.items.length) {
      updateQuickReadAction(result.items[0]);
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
    chapterLoading = false;
    loadMoreButton.disabled = false;
  }
}

// === SECCIÓN 3: CARGA PRINCIPAL ===
async function loadWorkPage() {
  if (!slug) {
    workContent.innerHTML =
      '<p class="page-status is-error">No encontramos la historia solicitada.</p>';
    return;
  }

  try {
    work = await fetchWorkBySlug(slug);
    document.title = `${work.title} — LectorKami`;
    renderWorkDetails(work);
    await loadMoreChapters();
  } catch (error) {
    workContent.innerHTML =
      `<p class="page-status is-error">${escapeHtml(getFriendlyErrorMessage(error))}</p>`;
    loadMoreButton.hidden = true;
  }
}

loadMoreButton.addEventListener("click", loadMoreChapters);
loadWorkPage();
