// ============================================================================
// ARCHIVO: scans-controller.js
// QUÉ HACE: Lista y busca equipos de scanlation en scans.html con paginación.
// SECCIONES:
//   1. Inicialización y referencias de búsqueda
//   2. Renderizado de tarjetas y carga paginada de equipos
// ============================================================================

import { fetchScanGroups } from "../api/scans-api.js";
import { initPageShell } from "../components/app-shell.js";
import { createLoadingBar } from "../components/loading-indicator.js";
import { createScanSkeletonCardsHtml, escapeHtml, safeHttpUrl } from "../utils/html-url-helpers.js";
import { getFriendlyErrorMessage } from "../utils/error-messages.js";

// === SECCIÓN 1: INICIALIZACIÓN ===
initPageShell();

const form = document.getElementById("scanSearchForm");
const searchInput = document.getElementById("scanSearchInput");
const scansGrid = document.getElementById("scansGrid");
const scanStatus = document.getElementById("scanStatus");
const loadMoreButton = document.getElementById("loadMoreScans");
const searchButton = form.querySelector('button[type="submit"]');

let searchText = new URLSearchParams(window.location.search).get("q") || "";
let currentPage = 0;
let isLoading = false;

searchInput.value = searchText;

// === SECCIÓN 2: RENDERIZADO Y CARGA DE EQUIPOS ===
function renderScanGroup(group) {
  const name = escapeHtml(group.name);
  const safeLogo = safeHttpUrl(group.logo_url);
  const logo = safeLogo
    ? `<img class="scan-group-logo" src="${escapeHtml(safeLogo)}" alt="" loading="lazy" />`
    : `<span class="scan-group-logo scan-group-placeholder icon icon--scanlations" aria-hidden="true"></span>`;
  const verifiedLabel = group.is_verified
    ? '<span class="verified-label">Equipo verificado</span>'
    : "";

  return `
    <a class="scan-group-card" href="./scan.html?slug=${encodeURIComponent(group.slug)}">
      ${logo}
      <div>
        <h2 class="scan-group-name">${name}</h2>
        <p class="scan-group-description">${escapeHtml(group.description || "Este equipo aún no agregó una descripción.")}</p>
        ${verifiedLabel}
      </div>
    </a>
  `;
}

function showStatus(message, isError = false) {
  scanStatus.textContent = message;
  scanStatus.classList.toggle("is-error", isError);
}

async function loadScanGroups(resetList) {
  if (isLoading) return;

  isLoading = true;
  loadMoreButton.disabled = true;
  searchInput.disabled = true;
  searchButton.disabled = true;

  if (resetList) {
    currentPage = 0;
    scansGrid.setAttribute("aria-busy", "true");
    scansGrid.innerHTML = "";
    scanStatus.textContent = "";
    scansGrid.innerHTML = createScanSkeletonCardsHtml(8);
  } else {
    scansGrid.insertAdjacentElement("beforebegin", createLoadingBar("loading-bar--spaced scans-loading-bar"));
  }

  try {
    const result = await fetchScanGroups({
      page: currentPage + 1,
      pageSize: 16,
      q: searchText,
    });
    const cards = result.items.map(renderScanGroup).join("");

    if (resetList) {
      scansGrid.innerHTML = cards;
      scansGrid.removeAttribute("aria-busy");
    } else {
      scansGrid.insertAdjacentHTML("beforeend", cards);
    }

    currentPage = result.page;
    loadMoreButton.hidden = result.page >= result.total_pages;

    if (!result.items.length) {
      showStatus(
        searchText
          ? "No encontramos equipos con ese nombre."
          : "Aún no hay equipos disponibles.",
      );
    } else {
      showStatus(
        result.total === 1
          ? "Encontramos 1 equipo."
          : `Encontramos ${result.total} equipos.`,
      );
    }
  } catch (error) {
    if (resetList) {
      scansGrid.innerHTML = "";
      scansGrid.removeAttribute("aria-busy");
    }
    showStatus(getFriendlyErrorMessage(error), true);
    loadMoreButton.hidden = true;
  } finally {
    document.querySelector(".scans-loading-bar")?.remove();
    isLoading = false;
    loadMoreButton.disabled = false;
    searchInput.disabled = false;
    searchButton.disabled = false;
  }
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  searchText = searchInput.value.trim();
  const nextUrl = searchText
    ? `${window.location.pathname}?q=${encodeURIComponent(searchText)}`
    : window.location.pathname;
  window.history.replaceState({}, "", nextUrl);
  loadScanGroups(true);
});

loadMoreButton.addEventListener("click", () => loadScanGroups(false));
loadScanGroups(true);
