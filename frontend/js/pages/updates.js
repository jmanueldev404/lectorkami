// Renderiza el historial de versiones y resalta la sección visible.

import { loadLayout } from "../layout/loader.js";
import { CURRENT_RELEASE, NEXT_RELEASE_PREVIEW, RELEASES } from "../core/releases.js";
import { cloneTemplate } from "../core/helpers.js";

loadLayout();

// Genera el ID de ancla de una versión.
function getReleaseId(release) {
  return `version-${release.version.replaceAll(".", "-")}`;
}

// Construye el índice lateral de versiones.
function renderReleaseNavigation(release) {
  const id = getReleaseId(release);
  const isCurrent = release === CURRENT_RELEASE;
  const link = cloneTemplate("templateReleaseLink");
  link.href = `#${id}`;
  link.querySelector("strong").textContent = `v${release.version}`;
  link.querySelector("small").textContent = isCurrent ? "Actual" : release.dateShort;
  link.querySelector(".changelog-nav-marker").classList.add(isCurrent ? "is-current" : "is-history");
  link.querySelector(".icon").classList.add(isCurrent ? "icon--rocket" : "icon--check");
  if (isCurrent) {
    link.classList.add("is-active");
    link.setAttribute("aria-current", "location");
  }
  return link;
}

// Agrupa y muestra los cambios de una versión.
function renderChangeGroups(groups, parent, releaseId) {
  const sections = groups.map((group, groupIndex) => {
    const section = cloneTemplate("templateReleaseGroup");
    const headingId = `${releaseId}-group-${groupIndex + 1}`;
    section.classList.add(`is-${group.kind}`);
    section.setAttribute("aria-labelledby", headingId);
    section.querySelector("h3").id = headingId;
    section.querySelector("h3").textContent = group.title;
    const list = section.querySelector("ul");
    const changes = group.changes.map(([name, description]) => {
      const change = cloneTemplate("templateReleaseChange");
      change.querySelector("[data-name]").textContent = `${name}:`;
      change.querySelector("[data-description]").textContent = ` ${description}`;
      return change;
    });
    list.replaceChildren(...changes);
    return section;
  });
  parent.replaceChildren(...sections);
}

// Rellena la sección de una versión.
function renderRelease(release) {
  const id = getReleaseId(release);
  const isCurrent = release === CURRENT_RELEASE;
  const version = cloneTemplate("templateRelease");
  version.id = id;
  version.classList.add(isCurrent ? "is-current" : "is-history");
  version.open = isCurrent;
  version.querySelector(".changelog-node-marker").classList.add(isCurrent ? "is-current" : "is-history");
  version.querySelector(".changelog-release-title").textContent = release.title;
  version.querySelector(".changelog-version-badge").textContent = `v${release.version}`;
  const pill = version.querySelector(".changelog-pill");
  pill.textContent = isCurrent ? "ACTUAL" : "HISTORIAL";
  pill.classList.add(isCurrent ? "is-current" : "is-history");
  const date = version.querySelector("time");
  date.dateTime = release.date;
  date.textContent = release.dateLabel;
  version.querySelector(".changelog-release-lead").textContent = release.summary;
  renderChangeGroups(release.groups, version.querySelector("[data-groups]"), id);
  return version;
}

const navigation = document.getElementById("changelogVersionNav");
const versionList = document.getElementById("changelogVersionList");

if (navigation && versionList) {
  const upcomingLink = navigation.querySelector('a[href="#upcoming-update"]');
  upcomingLink?.after(...RELEASES.map(renderReleaseNavigation));
  versionList.replaceChildren(...RELEASES.map(renderRelease));
}

const currentVersion = document.getElementById("currentReleaseVersion");
if (currentVersion && CURRENT_RELEASE) currentVersion.textContent = CURRENT_RELEASE.version;

const currentReleaseDate = document.getElementById("currentReleaseDate");
if (currentReleaseDate && CURRENT_RELEASE) currentReleaseDate.textContent = CURRENT_RELEASE.dateShort;

const upcomingNavVersion = document.getElementById("upcomingNavVersion");
const upcomingNavStatus = document.getElementById("upcomingNavStatus");
const upcomingReleaseLabel = document.getElementById("upcomingReleaseLabel");
const upcomingReleaseSummary = document.getElementById("upcomingReleaseSummary");
const upcomingReleaseStatus = document.getElementById("upcomingReleaseStatus");
const upcomingReleaseGroups = document.getElementById("upcomingReleaseGroups");

if (NEXT_RELEASE_PREVIEW) {
  const upcomingVersion = `v${NEXT_RELEASE_PREVIEW.version}`;
  if (upcomingNavVersion) upcomingNavVersion.textContent = upcomingVersion;
  if (upcomingNavStatus) upcomingNavStatus.textContent = NEXT_RELEASE_PREVIEW.status;
  if (upcomingReleaseLabel) upcomingReleaseLabel.textContent = `PRÓXIMA VERSIÓN · ${upcomingVersion}`;
  if (upcomingReleaseSummary) upcomingReleaseSummary.textContent = NEXT_RELEASE_PREVIEW.summary;
  if (upcomingReleaseStatus) upcomingReleaseStatus.textContent = NEXT_RELEASE_PREVIEW.status;
  if (upcomingReleaseGroups) {
    const groups = NEXT_RELEASE_PREVIEW.groups || [];
    upcomingReleaseGroups.hidden = groups.length === 0;
    renderChangeGroups(groups, upcomingReleaseGroups, "upcoming-release");
  }
}

const releaseCount = document.getElementById("releaseCount");
if (releaseCount) {
  releaseCount.textContent = `${RELEASES.length} ${RELEASES.length === 1 ? "versión" : "versiones"}`;
}

const releaseStartYear = document.getElementById("releaseStartYear");
if (releaseStartYear && RELEASES.length) {
  const firstRelease = [...RELEASES].sort((a, b) => a.date.localeCompare(b.date))[0];
  releaseStartYear.textContent = `Desde ${firstRelease.date.slice(0, 4)}`;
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
