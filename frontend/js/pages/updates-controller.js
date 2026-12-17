// ============================================================================
// ARCHIVO: updates-controller.js
// QUÉ HACE: Renderiza el historial de versiones y resalta la sección visible.
// ============================================================================

import { initPageShell } from "../components/app-shell.js";
import { CURRENT_RELEASE, NEXT_RELEASE_PREVIEW, RELEASES } from "../data/releases.js";

initPageShell();

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function getReleaseId(release) {
  return `version-${release.version.replaceAll(".", "-")}`;
}

function renderReleaseNavigation(release) {
  const id = getReleaseId(release);
  const isCurrent = release === CURRENT_RELEASE;
  const currentClass = isCurrent ? ' class="is-active" aria-current="location"' : "";
  const icon = isCurrent ? "icon--rocket" : "icon--check";
  const status = isCurrent ? "Actual" : escapeHtml(release.dateShort);

  return `
    <a href="#${id}"${currentClass}>
      <span class="changelog-nav-marker" aria-hidden="true">
        <span class="icon ${icon}" aria-hidden="true"></span>
      </span>
      <span><strong>v${escapeHtml(release.version)}</strong><small>${status}</small></span>
    </a>
  `;
}

function renderRelease(release) {
  const id = getReleaseId(release);
  const isCurrent = release === CURRENT_RELEASE;
  const groups = release.groups
    .map((group, groupIndex) => {
      const headingId = `${id}-group-${groupIndex + 1}`;
      const changes = group.changes
        .map(([name, description]) => `<li><strong>${escapeHtml(name)}:</strong> ${escapeHtml(description)}</li>`)
        .join("");

      return `
        <section class="changelog-change-group is-${escapeHtml(group.kind)}" aria-labelledby="${headingId}">
          <h3 id="${headingId}">${escapeHtml(group.title)}</h3>
          <ul class="changelog-feature-list">${changes}</ul>
        </section>
      `;
    })
    .join("");

  return `
    <details id="${id}" class="changelog-version${isCurrent ? " is-current" : ""}"${isCurrent ? " open" : ""}>
      <summary>
        <span class="changelog-node-marker" aria-hidden="true">
          <span class="icon icon--rocket node-current-icon" aria-hidden="true"></span>
          <span class="icon icon--check node-history-icon" aria-hidden="true"></span>
        </span>
        <span class="changelog-release-title">${escapeHtml(release.title)}</span>
        <span class="changelog-release-meta">
          <span class="changelog-version-badge">v${escapeHtml(release.version)}</span>
          <small class="changelog-pill${isCurrent ? " is-current" : ""}">${isCurrent ? "ACTUAL" : "HISTORIAL"}</small>
          <time datetime="${escapeHtml(release.date)}">${escapeHtml(release.dateLabel)}</time>
        </span>
        <span class="changelog-release-lead">${escapeHtml(release.summary)}</span>
        <span class="changelog-toggle-label">
          <span class="when-closed">Ver cambios</span>
          <span class="when-open">Ocultar</span>
        </span>
      </summary>
      <div class="changelog-version-content">${groups}</div>
    </details>
  `;
}

const navigation = document.getElementById("changelogVersionNav");
const versionList = document.getElementById("changelogVersionList");

if (navigation && versionList) {
  const upcomingLink = navigation.querySelector('a[href="#upcoming-update"]');
  upcomingLink?.insertAdjacentHTML("afterend", RELEASES.map(renderReleaseNavigation).join(""));
  versionList.innerHTML = RELEASES.map(renderRelease).join("");
}

const currentVersion = document.getElementById("currentReleaseVersion");
if (currentVersion && CURRENT_RELEASE) currentVersion.textContent = CURRENT_RELEASE.version;

const releaseCount = document.getElementById("releaseCount");
if (releaseCount) {
  releaseCount.textContent = `${RELEASES.length} ${RELEASES.length === 1 ? "versión" : "versiones"}`;
}

const releaseStartYear = document.getElementById("releaseStartYear");
if (releaseStartYear && RELEASES.length) {
  const firstRelease = [...RELEASES].sort((a, b) => a.date.localeCompare(b.date))[0];
  releaseStartYear.textContent = `Desde ${firstRelease.date.slice(0, 4)}`;
}

const nextReleaseVersion = document.getElementById("nextReleaseVersion");
const nextReleaseStatus = document.getElementById("nextReleaseStatus");
const upcomingNavVersion = document.getElementById("upcomingNavVersion");
const upcomingNavStatus = document.getElementById("upcomingNavStatus");
const upcomingReleaseLabel = document.getElementById("upcomingReleaseLabel");
const upcomingReleaseSummary = document.getElementById("upcomingReleaseSummary");
const upcomingReleaseStatus = document.getElementById("upcomingReleaseStatus");
const upcomingReleaseChanges = document.getElementById("upcomingReleaseChanges");
const upcomingReleaseNote = document.getElementById("upcomingReleaseNote");

if (NEXT_RELEASE_PREVIEW) {
  const versionLabel = `v${escapeHtml(NEXT_RELEASE_PREVIEW.version)}`;
  if (nextReleaseVersion) nextReleaseVersion.textContent = versionLabel;
  if (nextReleaseStatus) nextReleaseStatus.textContent = NEXT_RELEASE_PREVIEW.status;
  if (upcomingNavVersion) upcomingNavVersion.textContent = versionLabel;
  if (upcomingNavStatus) upcomingNavStatus.textContent = NEXT_RELEASE_PREVIEW.status;
  if (upcomingReleaseLabel) upcomingReleaseLabel.textContent = `VISTA PREVIA · ${versionLabel}`;
  if (upcomingReleaseSummary) upcomingReleaseSummary.textContent = NEXT_RELEASE_PREVIEW.summary;
  if (upcomingReleaseStatus) upcomingReleaseStatus.textContent = NEXT_RELEASE_PREVIEW.status;
  if (upcomingReleaseNote) upcomingReleaseNote.textContent = NEXT_RELEASE_PREVIEW.note;
  if (upcomingReleaseChanges) {
    upcomingReleaseChanges.innerHTML = NEXT_RELEASE_PREVIEW.changes
      .map(([title, description]) => `<li><strong>${escapeHtml(title)}:</strong> ${escapeHtml(description)}</li>`)
      .join("");
  }
}

// Seguimiento de la sección visible para mantener activo el índice lateral.
if (navigation) {
  const links = [...navigation.querySelectorAll('a[href^="#"]')];
  const sections = links
    .map((link) => document.querySelector(link.getAttribute("href")))
    .filter(Boolean);

  function setActiveSection(sectionId) {
    for (const link of links) {
      const isActive = link.hash === `#${sectionId}`;
      link.classList.toggle("is-active", isActive);
      if (isActive) {
        link.setAttribute("aria-current", "location");
      } else {
        link.removeAttribute("aria-current");
      }
    }
  }

  if ("IntersectionObserver" in window && sections.length > 1) {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActiveSection(visible[0].target.id);
      },
      { rootMargin: "-18% 0px -68% 0px", threshold: 0 },
    );

    sections.forEach((section) => observer.observe(section));
  }

  navigation.addEventListener("click", (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (!link) return;
    const target = document.querySelector(link.getAttribute("href"));
    if (target) setActiveSection(target.id);
  });
}
