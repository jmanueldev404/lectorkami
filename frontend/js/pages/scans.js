// Lista y busca equipos de scanlation en scans.

import { fetchScanGroups } from "../api/scans.js";
import { loadLayout } from "../layout/loader.js";
import { createLoadingBar } from "../core/loading.js";
import { appUrl, safeHttpUrl, cloneTemplate, cloneTemplates, getFriendlyErrorMessage } from "../core/helpers.js";

// Inicialización
loadLayout();

const form = document.getElementById("scanSearchForm");
const searchInput = document.getElementById("scanSearchInput");
const scansGrid = document.getElementById("scansGrid");
const scanStatus = document.getElementById("scanStatus");
const loadMoreButton = document.getElementById("loadMoreScans");
const searchButton = form.querySelector('button[type="submit"]');

let searchText = new URLSearchParams(window.location.search).get("q") || "";
let currentPage = 0;
let activeController = null;

searchInput.value = searchText;

// Renderizado y carga de equipos
function renderScanGroup(group) {
  const card = cloneTemplate("templateScanTeamCard");
  if (!card) return document.createDocumentFragment();
  const name = group.name || "";
  const safeLogo = safeHttpUrl(group.logo_url);
  card.href = appUrl(`pages/scan.html?slug=${encodeURIComponent(group.slug || "")}`);
  card.querySelector("[data-name]").textContent = name;
  card.querySelector("[data-description]").textContent = group.description || "Este equipo aún no agregó una descripción.";
  card.querySelector(".verified-label").hidden = !group.is_verified;
  const image = card.querySelector("img");
  image.hidden = !safeLogo;
  if (safeLogo) image.src = safeLogo;
  card.querySelector(".scan-group-placeholder-label").hidden = Boolean(safeLogo);
  return card;
}

// Muestra un mensaje de estado en scanlations.
function showStatus(message, isError = false) {
  scanStatus.textContent = message;
  scanStatus.classList.toggle("is-error", isError);
}

// Consulta y muestra los equipos scan.
async function loadScanGroups(resetList) {
  if (activeController) activeController.abort();
  const controller = new AbortController();
  activeController = controller;

  loadMoreButton.disabled = true;

  if (resetList) {
    currentPage = 0;
    scansGrid.setAttribute("aria-busy", "true");
    scansGrid.replaceChildren();
    scanStatus.textContent = "";
    scansGrid.replaceChildren(...cloneTemplates("templateScanTeamSkeleton", 8));
    document.querySelector(".scans-loading-bar")?.remove();
  } else {
    document.querySelector(".scans-loading-bar")?.remove();
    scansGrid.insertAdjacentElement("beforebegin", createLoadingBar("loading-bar--spaced scans-loading-bar"));
  }

  try {
    const result = await fetchScanGroups({
      page: currentPage + 1,
      pageSize: 16,
      q: searchText,
      signal: controller.signal,
    });
    if (activeController !== controller) return;
    const cards = result.items.map(renderScanGroup);

    if (resetList) {
      scansGrid.replaceChildren(...cards);
      scansGrid.removeAttribute("aria-busy");
    } else {
      scansGrid.append(...cards);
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
    if (error?.name === "AbortError" || activeController !== controller) return;
    if (resetList) {
      scansGrid.replaceChildren();
      scansGrid.removeAttribute("aria-busy");
    }
    showStatus(getFriendlyErrorMessage(error), true);
    loadMoreButton.hidden = true;
  } finally {
    if (activeController === controller) {
      document.querySelector(".scans-loading-bar")?.remove();
      activeController = null;
      loadMoreButton.disabled = false;
    }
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
