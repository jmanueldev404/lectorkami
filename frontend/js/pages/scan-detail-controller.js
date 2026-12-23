// Carga la ficha pública de un equipo scanlation (scan.html).

import { fetchScanGroupBySlug } from "../api/scans-api.js";
import { initPageShell } from "../components/app-shell.js";
import { createLoadingBar } from "../components/loading-indicator.js";
import { createLinesSkeletonHtml, escapeHtml, safeHttpUrl } from "../utils/html-url-helpers.js";
import { getFriendlyErrorMessage } from "../utils/error-messages.js";

// Inicialización y enlaces seguros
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

// Renderizado y consulta por slug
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
            .map((member) => {
              const username = member.user?.username || "Integrante";
              const role = member.scan_role?.display_name || "";
              const inner = `
                <span class="scan-member-name">${escapeHtml(username)}</span>
                <span class="scan-member-role">${escapeHtml(role)}</span>
              `;
              return member.user?.username
                ? `<li><a class="scan-member-link" href="./profile.html?username=${encodeURIComponent(member.user.username)}">${inner}</a></li>`
                : `<li><div class="scan-member-link">${inner}</div></li>`;
            })
            .join("")}
        </ul>
      `
    : '<p class="page-status">Este equipo aún no ha presentado a sus integrantes.</p>';

  const linksHtml = [
    externalLink(group.website_url, "Visitar sitio"),
    externalLink(group.discord_url, "Comunidad"),
    externalLink(group.donation_url, "Apoyar al equipo"),
  ]
    .filter(Boolean)
    .join("");

  container.innerHTML = `
    <article class="scan-group-detail">
      ${banner}
      <div class="scan-group-detail-heading">
        ${logo || '<span class="scan-group-logo scan-group-placeholder icon icon--scanlations" aria-hidden="true"></span>'}
        <div class="scan-group-detail-title">
          <h1 class="page-title">${escapeHtml(group.name)}</h1>
          ${verified}
        </div>
      </div>
      <p class="scan-group-detail-description">${escapeHtml(group.description || "Este equipo aún no agregó una descripción.")}</p>
      ${linksHtml ? `<div class="scan-group-links">${linksHtml}</div>` : ""}
      <section class="scan-members-section">
        <h2 class="scan-members-title">Integrantes</h2>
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
