// Gestiona el catálogo (works.html): búsqueda, filtros, chips y paginación.

import { fetchGenres, fetchWorks } from "../api/works.js";
import { loadLayout } from "../layout/loader.js";
import { createLoadingBar } from "../core/loading.js";
import { createWorkCardElement } from "../core/work-card.js";
import { cloneTemplate, cloneTemplates, getFriendlyErrorMessage } from "../core/helpers.js";

const WORKS_PAGE_SIZE = 16;

// Inicialización y sincronización de url
loadLayout();

const form = document.getElementById("workSearchForm");
const searchInput = document.getElementById("workSearchInput");
const typeFilter = document.getElementById("workTypeFilter");
const statusFilter = document.getElementById("workStatusFilter");
const genreFilter = document.getElementById("workGenreFilter");
const sortFilter = document.getElementById("workSortFilter");
const activeChipsContainer = document.getElementById("catalogActiveChips");
const clearFiltersBtn = document.getElementById("clearCatalogFilters");
const worksGrid = document.getElementById("worksGrid");
const worksStatus = document.getElementById("worksStatus");
const loadMoreButton = document.getElementById("loadMoreWorks");

// Valida que un valor exista en un select.
function resolveValidSelectValue(selectEl, candidate, fallback = "") {
  if (!selectEl || !candidate) return fallback;
  const exists = [...selectEl.options].some((option) => option.value === candidate);
  return exists ? candidate : fallback;
}

const initialParams = new URLSearchParams(window.location.search);
let searchText = (initialParams.get("q") || "").trim();
let workType = resolveValidSelectValue(typeFilter, initialParams.get("work_type") || "");
let workStatus = resolveValidSelectValue(statusFilter, initialParams.get("status") || "");
let genreSlug = initialParams.get("genre") || "";
let sortBy = resolveValidSelectValue(sortFilter, initialParams.get("sort") || "latest", "latest");
let currentPage = 0;
let activeController = null;
let loadedGenres = [];

searchInput.value = searchText;
if (typeFilter) typeFilter.value = workType;
if (statusFilter) statusFilter.value = workStatus;
if (sortFilter) sortFilter.value = sortBy;

// Devuelve la etiqueta visible de un select.
function getSelectedLabel(selectEl) {
  if (!selectEl || !selectEl.value) return "";
  return selectEl.options[selectEl.selectedIndex]?.textContent?.trim() || selectEl.value;
}

// Dibuja los chips de filtros activos.
function renderActiveChips() {
  if (!activeChipsContainer) return;
  const chips = [];
  if (searchText) chips.push({ key: "q", label: `“${searchText}”` });
  if (workType) chips.push({ key: "work_type", label: getSelectedLabel(typeFilter) });
  if (workStatus) chips.push({ key: "status", label: getSelectedLabel(statusFilter) });
  if (genreSlug) {
    const matched = loadedGenres.find((item) => item.slug === genreSlug);
    chips.push({ key: "genre", label: matched?.name || genreSlug });
  }

  const elements = chips.map((chip) => {
    const element = cloneTemplate("templateCatalogFilter");
    element.dataset.clearFilter = chip.key;
    element.setAttribute("aria-label", `Quitar filtro ${chip.label}`);
    element.querySelector("[data-filter-label]").textContent = chip.label;
    return element;
  });
  activeChipsContainer.replaceChildren(...elements);
}

// Muestra u oculta el botón limpiar filtros.
function updateClearButtonVisibility() {
  const hasFilters = Boolean(
    searchText || workType || workStatus || genreSlug || sortBy !== "latest",
  );
  if (clearFiltersBtn) clearFiltersBtn.hidden = !hasFilters;
  renderActiveChips();
}

// Sincroniza los filtros con la URL.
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

// Muestra un mensaje de estado en el catálogo.
function showStatus(message, isError = false) {
  worksStatus.textContent = message;
  worksStatus.classList.toggle("is-error", isError);
}

// Carga de géneros y catálogo paginado
async function loadGenres() {
  if (!genreFilter) return;
  try {
    loadedGenres = await fetchGenres();
    const options = [new Option("Todos", ""), ...loadedGenres.map((genre) => new Option(genre.name, genre.slug))];
    genreFilter.replaceChildren(...options);
    if (genreSlug) {
      genreSlug = resolveValidSelectValue(genreFilter, genreSlug);
      genreFilter.value = genreSlug;
      syncUrlParams();
    }
  } catch {
    // Mantiene la opción predeterminada si falla la carga de géneros.
  }
}

// Consulta y muestra las obras filtradas.
async function loadWorks(resetList) {
  if (activeController) activeController.abort();
  const controller = new AbortController();
  activeController = controller;

  loadMoreButton.disabled = true;

  if (resetList) {
    currentPage = 0;
    worksGrid.setAttribute("aria-busy", "true");
    worksGrid.replaceChildren(...cloneTemplates("templateWorkCardSkeleton", WORKS_PAGE_SIZE));
    document.querySelector(".catalog-loading-bar")?.remove();
  } else {
    document.querySelector(".catalog-loading-bar")?.remove();
    worksGrid.insertAdjacentElement("beforebegin", createLoadingBar("loading-bar--spaced catalog-loading-bar"));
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
      signal: controller.signal,
    });
    if (activeController !== controller) return;

    const cards = result.items.map(createWorkCardElement);
    if (resetList) {
      worksGrid.replaceChildren(...cards);
      worksGrid.removeAttribute("aria-busy");
    } else {
      worksGrid.append(...cards);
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
          ? "1 historia"
          : `Mostrando ${worksGrid.children.length} de ${result.total} historias`,
      );
    }
  } catch (error) {
    if (error?.name === "AbortError" || activeController !== controller) return;
    if (resetList) {
      worksGrid.replaceChildren();
      worksGrid.removeAttribute("aria-busy");
    }
    showStatus(getFriendlyErrorMessage(error), true);
    loadMoreButton.hidden = true;
  } finally {
    if (activeController === controller) {
      document.querySelector(".catalog-loading-bar")?.remove();
      activeController = null;
      loadMoreButton.disabled = false;
    }
  }
}

// Eventos de filtro y reinicio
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

activeChipsContainer?.addEventListener("click", (event) => {
  const button = event.target.closest("[data-clear-filter]");
  if (!button) return;
  const key = button.dataset.clearFilter;
  if (key === "q") searchInput.value = "";
  if (key === "work_type" && typeFilter) typeFilter.value = "";
  if (key === "status" && statusFilter) statusFilter.value = "";
  if (key === "genre" && genreFilter) genreFilter.value = "";
  applyFiltersAndReload();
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

syncUrlParams();
loadGenres();
loadWorks(true);
