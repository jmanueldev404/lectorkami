// Generadores de esqueletos de carga para tarjetas, ranking, equipos y capítulos.

import { escapeHtml } from "../utils/html-url-helpers.js";

export function createSkeletonCardsHtml(count = 8) {
  return Array.from({ length: count }, () => `
    <div class="skeleton-card" aria-hidden="true">
      <div class="skeleton-cover">
        <span class="skeleton-cover-badge skeleton-cover-badge-type"></span>
        <span class="skeleton-cover-badge skeleton-cover-badge-rating"></span>
      </div>
      <div class="skeleton-info">
        <span class="skeleton-line"></span>
        <span class="skeleton-chapter">
          <span></span>
          <span></span>
        </span>
      </div>
    </div>
  `).join("");
}

export function createRankingSkeletonHtml(count = 5) {
  return `
    <div class="skeleton-ranking-list" aria-hidden="true">
      ${Array.from({ length: count }, () => `
        <div class="skeleton-ranking-row">
          <div class="skeleton-ranking-pos"></div>
          <div class="skeleton-ranking-thumb"></div>
          <div class="skeleton-ranking-lines">
            <span></span>
            <span></span>
          </div>
        </div>
      `).join("")}
    </div>
  `;
}

export function createLinesSkeletonHtml(count = 3, className = "") {
  return `<span class="skeleton-lines ${escapeHtml(className)}" aria-hidden="true">${Array.from(
    { length: count },
    (_, index) => `<span class="skeleton-text-line${index === count - 1 ? " is-short" : ""}"></span>`,
  ).join("")}</span>`;
}

export function createScanSkeletonCardsHtml(count = 8) {
  return Array.from({ length: count }, () => `
    <div class="scan-skeleton-card" aria-hidden="true">
      <span class="scan-skeleton-logo"></span>
      <span class="scan-skeleton-copy">
        <span class="skeleton-text-line"></span>
        <span class="skeleton-text-line is-short"></span>
      </span>
    </div>
  `).join("");
}

export function createChapterSkeletonHtml(count = 6) {
  return Array.from({ length: count }, () => `
    <div class="skeleton-chapter-row" aria-hidden="true">
      <span class="skeleton-text-line"></span>
      <span class="skeleton-text-line is-short"></span>
    </div>
  `).join("");
}
