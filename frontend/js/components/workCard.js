import { escapeHtml, safeHttpUrl } from "../utils/dom.js";
import { getWorkTypeLabel } from "../utils/workTypes.js";

// Builds one catalog card from a work returned by the API.
export function createWorkCardHtml(work) {
  const title = escapeHtml(work.title || "");
  const slug = encodeURIComponent(work.slug);
  const type = escapeHtml(getWorkTypeLabel(work.work_type));
  const chapter = work.latest_chapter_number ?? "";
  const rating = Number(work.rating_avg);
  const hasRating = Number.isFinite(rating) && Number(work.rating_count) > 0;
  const safeCover = safeHttpUrl(work.cover_url);
  const coverHtml = safeCover
    ? `<img src="${escapeHtml(safeCover)}" alt="${title}" loading="lazy" />`
    : "";

  return `
    <a href="./work.html?slug=${slug}" class="work-card">
      <div class="work-cover-box">
        ${coverHtml}
        ${type ? `<span class="work-type-badge">${type}</span>` : ""}
        ${
          hasRating
            ? `<span class="work-rating-badge">
                <span class="work-rating-icon icon icon--star" aria-hidden="true"></span>
                ${rating.toFixed(1)}
              </span>`
            : ""
        }
      </div>
      <div class="work-info">
        <h3 class="work-title" title="${title}">${title}</h3>
        ${
          chapter !== ""
            ? `<div class="work-chapter-pill"><span>Último</span><strong>Cap. ${escapeHtml(chapter)}</strong></div>`
            : ""
        }
      </div>
    </a>
  `;
}
