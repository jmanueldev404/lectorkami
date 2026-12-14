import { fetchScanGroupBySlug } from "../api/scans.api.js";
import { initPageShell } from "../components/pageShell.js";
import { escapeHtml, safeHttpUrl } from "../utils/dom.js";
import { getFriendlyErrorMessage } from "../utils/errors.js";

initPageShell();

const container = document.getElementById("scanGroupContent");
const slug = new URLSearchParams(window.location.search).get("slug");

function externalLink(url, label) {
  if (!url || !/^https?:\/\//i.test(url)) return "";

  return `
    <a class="btn-outline-accent" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">
      ${label}
    </a>
  `;
}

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
  const memberList = group.members.length
    ? `
        <ul class="scan-member-list">
          ${group.members
            .map((member) => `
              <li>
                <span>${escapeHtml(member.user?.username || "Integrante")}</span>
                <span>${escapeHtml(member.scan_role?.display_name || "")}</span>
              </li>
            `)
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
    return;
  }

  try {
    const group = await fetchScanGroupBySlug(slug);
    document.title = `${group.name} — LectorKami`;
    renderScanGroup(group);
  } catch (error) {
    container.innerHTML =
      `<p class="page-status is-error">${escapeHtml(getFriendlyErrorMessage(error))}</p>`;
  }
}

loadScanGroup();
