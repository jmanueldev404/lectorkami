// ============================================================================
// ARCHIVO: scan-detail-controller.js
// QUÉ HACE: Carga y muestra la ficha pública de un equipo scanlation
//           (scan.html): portada, descripción, enlaces externos e integrantes.
// SECCIONES:
//   1. Inicialización y constructor de enlaces externos
//   2. Renderizado y carga del equipo por slug
// ============================================================================

import { fetchScanGroupBySlug } from "../api/scans-api.js";
import { initPageShell } from "../components/app-shell.js";
import { createLoadingBar } from "../components/loading-indicator.js";
import { createLinesSkeletonHtml, escapeHtml, safeHttpUrl } from "../utils/html-url-helpers.js";
import { getFriendlyErrorMessage } from "../utils/error-messages.js";

// === SECCIÓN 1: INICIALIZACIÓN Y ENLACES SEGUROS ===
initPageShell();

const container = document.getElementById("scanGroupContent");
const slug = new URLSearchParams(window.location.search).get("slug");

container.setAttribute("aria-busy", "true");
container.innerHTML = `<div class="scan-detail-skeleton" aria-hidden="true"><span class="skeleton-heading-line"></span>${createLinesSkeletonHtml(5)}</div>`;
container.prepend(createLoadingBar("loading-bar--spaced"));

function externalLink(url, label) {
  const safeUrl = safeHttpUrl(url);
  if (!safeUrl) return "";

  return `
    <a class="btn-outline-accent" href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer">
      ${label}
    </a>
  `;
}

// === SECCIÓN 2: RENDERIZADO Y CONSULTA POR SLUG ===
function renderScanGroup(group) {
  const safeBanner = safeHttpUrl(group.banner_url);
  const safeLogo = safeHttpUrl(group.logo_url);
  const banner = safeBanner
    ? `<img class="scan-group-banner" src="${escapeHtml(safeBanner)}" alt="" />`
    : "";
  const logo = safeLogo
    ? `<img class="scan-group-logo" src="${escapeHtml(safeLogo)}" alt="" />`
    : "";
  const verified = group.is_verified
    ? '<p class="verified-label">Equipo verificado</p>'
    : "";

  const memberList = group.members?.length
    ? `
        <ul class="scan-member-list">
          ${group.members
            .map(
              (member) => `
                <li>
                  <span>${escapeHtml(member.user?.username || "Integrante")}</span>
                  <span>${escapeHtml(member.scan_role?.display_name || "")}</span>
                </li>
              `,
            )
            .join("")}
        </ul>
      `
    : '<p class="page-status">Este equipo aún no ha presentado a sus integrantes.</p>';

  container.innerHTML = `
    <article class="scan-group-detail">
      ${banner}
      <div class="scan-group-detail-heading">
        ${logo}
        <div>
          <h1 class="page-title">${escapeHtml(group.name)}</h1>
          ${verified}
        </div>
      </div>
      <p class="page-intro">${escapeHtml(group.description || "Este equipo aún no agregó una descripción.")}</p>
      <div class="scan-group-links">
        ${externalLink(group.website_url, "Visitar sitio")}
        ${externalLink(group.discord_url, "Comunidad")}
        ${externalLink(group.donation_url, "Apoyar al equipo")}
      </div>
      <section class="page-section">
        <h2 class="section-title">Integrantes</h2>
        ${memberList}
      </section>
    </article>
  `;
}

async function loadScanGroup() {
  if (!slug) {
    container.innerHTML =
      '<p class="page-status is-error">No encontramos el equipo solicitado.</p>';
    container.removeAttribute("aria-busy");
    return;
  }

  try {
    const group = await fetchScanGroupBySlug(slug);
    document.title = `${group.name} — LectorKami`;
    renderScanGroup(group);
    container.removeAttribute("aria-busy");
  } catch (error) {
    container.innerHTML =
      `<p class="page-status is-error">${escapeHtml(getFriendlyErrorMessage(error))}</p>`;
    container.removeAttribute("aria-busy");
  }
}

loadScanGroup();
