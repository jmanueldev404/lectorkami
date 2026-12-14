import { fetchGenres, fetchWorks } from "../api/works.api.js";
import { initPageShell } from "../components/pageShell.js";
import { createWorkCardHtml } from "../components/workCard.js";
import { createSkeletonCardsHtml, escapeHtml } from "../utils/dom.js";
import { getFriendlyErrorMessage } from "../utils/errors.js";

const WORKS_PAGE_SIZE = 16;

initPageShell();

const form = document.getElementById("workSearchForm");
const searchInput = document.getElementById("workSearchInput");
const typeFilter = document.getElementById("workTypeFilter");
const statusFilter = document.getElementById("workStatusFilter");
const genreFilter = document.getElementById("workGenreFilter");
const sortFilter = document.getElementById("workSortFilter");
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
}

function showStatus(message, isError = false) {
  worksStatus.textContent = message;
  worksStatus.classList.toggle("is-error", isError);
}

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
    // Keep the default "all genres" option if genres fail to load.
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
          : `Encontramos ${result.total} historias.`,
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

loadMoreButton.addEventListener("click", () => loadWorks(false));
loadGenres();
loadWorks(true);
