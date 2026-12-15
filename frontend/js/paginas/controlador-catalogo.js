// ============================================================================
// ARCHIVO: controlador-catalogo.js
// QUÉ HACE: Gestiona el catálogo completo (works.html): búsqueda por texto,
//           filtros de tipo/estado/género/orden, limpieza de filtros y paginación.
// SECCIONES:
//   1. Estado inicial, referencias del DOM y sincronización con la URL
//   2. Carga de géneros y consulta paginada de obras
//   3. Eventos de filtros, reinicio rápido y botón "Mostrar más"
// ============================================================================

import { fetchGenres, fetchWorks } from "../servicios-api/api-obras.js";
import { initPageShell } from "../componentes/marco-aplicacion.js";
import { createWorkCardHtml } from "../componentes/tarjeta-de-obra.js";
import { createSkeletonCardsHtml, escapeHtml } from "../utilidades/ayuda-html-y-urls.js";
import { getFriendlyErrorMessage } from "../utilidades/mensajes-de-error.js";

const WORKS_PAGE_SIZE = 16;

// === SECCIÓN 1: INICIALIZACIÓN Y SINCRONIZACIÓN DE URL ===
initPageShell();

const form = document.getElementById("workSearchForm");
const searchInput = document.getElementById("workSearchInput");
const typeFilter = document.getElementById("workTypeFilter");
const statusFilter = document.getElementById("workStatusFilter");
const genreFilter = document.getElementById("workGenreFilter");
const sortFilter = document.getElementById("workSortFilter");
const clearFiltersBtn = document.getElementById("clearCatalogFilters");
const worksGrid = document.getElementById("worksGrid");
const worksStatus = document.getElementById("worksStatus");
const loadMoreButton = document.getElementById("loadMoreWorks");
const searchButton = form.querySelector('button[type="submit"]');

const initialParams = new URLSearchParams(window.location.search);
let searchText = initialParams.get("q") || "";
let workType = initialParams.get("work_type") || "";
let workStatus = initialParams.get("status") || "";
let genreSlug = initialParams.get("genre") || "";
let sortBy = initialParams.get("sort") || "latest";
let currentPage = 0;
let isLoading = false;

searchInput.value = searchText;
if (typeFilter) typeFilter.value = workType;
if (statusFilter) statusFilter.value = workStatus;
if (sortFilter) sortFilter.value = sortBy;

function updateClearButtonVisibility() {
  if (!clearFiltersBtn) return;
  const hasFilters = Boolean(
    searchText || workType || workStatus || genreSlug || sortBy !== "latest",
  );
  clearFiltersBtn.hidden = !hasFilters;
}

function syncUrlParams() {
  const params = new URLSearchParams();
  if (searchText) params.set("q", searchText);
  if (workType) params.set("work_type", workType);
  if (workStatus) params.set("status", workStatus);
  if (genreSlug) params.set("genre", genreSlug);
  if (sortBy && sortBy !== "latest") params.set("sort", sortBy);

  const query = params.toString();
  const nextUrl = query ? `${window.location.pathname}?${query}` : window.location.pathname;
  window.history.replaceState({}, "", nextUrl);
  updateClearButtonVisibility();
}

function showStatus(message, isError = false) {
  worksStatus.textContent = message;
  worksStatus.classList.toggle("is-error", isError);
}

// === SECCIÓN 2: CARGA DE GÉNEROS Y CATÁLOGO PAGINADO ===
async function loadGenres() {
  if (!genreFilter) return;
  try {
    const genres = await fetchGenres();
    genreFilter.innerHTML = [
      '<option value="">Todos los géneros</option>',
      ...genres.map(
        (genre) =>
          `<option value="${escapeHtml(genre.slug)}">${escapeHtml(genre.name)}</option>`,
      ),
    ].join("");
    if (genreSlug) genreFilter.value = genreSlug;
  } catch {
    // Mantiene la opción predeterminada si falla la carga de géneros.
  }
}

async function loadWorks(resetList) {
  if (isLoading) return;

  isLoading = true;
  loadMoreButton.disabled = true;
  searchInput.disabled = true;
  searchButton.disabled = true;

  if (resetList) {
    currentPage = 0;
    worksGrid.innerHTML = createSkeletonCardsHtml(WORKS_PAGE_SIZE);
  }

  const requestedPage = currentPage + 1;

  try {
    const result = await fetchWorks({
      page: requestedPage,
      pageSize: WORKS_PAGE_SIZE,
      q: searchText,
      workType,
      status: workStatus,
      genre: genreSlug,
      sort: sortBy,
    });
    const cards = result.items.map(createWorkCardHtml).join("");

    if (resetList) {
      worksGrid.innerHTML = cards;
    } else {
      worksGrid.insertAdjacentHTML("beforeend", cards);
    }

    currentPage = result.page;
    loadMoreButton.hidden = result.page >= result.total_pages;

    if (!result.items.length) {
      showStatus(
        searchText || workType || workStatus || genreSlug
          ? "No encontramos historias con esos filtros."
          : "Aún no hay historias disponibles.",
      );
    } else {
      showStatus(
        result.total === 1
          ? "Encontramos 1 historia."
          : `Mostrando ${worksGrid.children.length} de ${result.total} historias.`,
      );
    }
  } catch (error) {
    if (resetList) worksGrid.innerHTML = "";
    showStatus(getFriendlyErrorMessage(error), true);
    loadMoreButton.hidden = true;
  } finally {
    isLoading = false;
    loadMoreButton.disabled = false;
    searchInput.disabled = false;
    searchButton.disabled = false;
  }
}

// === SECCIÓN 3: EVENTOS DE FILTRO Y REINICIO ===
function applyFiltersAndReload() {
  searchText = searchInput.value.trim();
  workType = typeFilter?.value || "";
  workStatus = statusFilter?.value || "";
  genreSlug = genreFilter?.value || "";
  sortBy = sortFilter?.value || "latest";
  syncUrlParams();
  loadWorks(true);
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  applyFiltersAndReload();
});

[typeFilter, statusFilter, genreFilter, sortFilter].forEach((control) => {
  control?.addEventListener("change", applyFiltersAndReload);
});

clearFiltersBtn?.addEventListener("click", () => {
  searchInput.value = "";
  if (typeFilter) typeFilter.value = "";
  if (statusFilter) statusFilter.value = "";
  if (genreFilter) genreFilter.value = "";
  if (sortFilter) sortFilter.value = "latest";
  applyFiltersAndReload();
});

loadMoreButton.addEventListener("click", () => loadWorks(false));

updateClearButtonVisibility();
loadGenres();
loadWorks(true);
