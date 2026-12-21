// ============================================================================
// ARCHIVO: work-card.js
// QUÉ HACE: Genera el HTML seguro de una tarjeta de obra con su portada 3:4,
//           insignia de tipo, valoración y último capítulo con cifras tabulares.
// SECCIONES:
//   1. Formateo de fecha relativa corta
//   2. Constructor de tarjeta de obra (createWorkCardHtml)
//   3. Constructor de obra reciente horizontal con capítulos recientes
// ============================================================================

import { escapeHtml, safeHttpUrl } from "../utils/html-url-helpers.js";
import { getDemographicLabel, getWorkTypeLabel } from "../utils/work-labels.js";

// === SECCIÓN 1: FORMATO DE ACTUALIZACIÓN RECIENTE ===
function formatRelativeUpdate(isoDate) {
  if (!isoDate) return "";
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "";

  const diffMinutes = Math.max(1, Math.floor((Date.now() - date.getTime()) / 60_000));
  if (diffMinutes < 60) return `Hace ${diffMinutes}m`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `Hace ${diffHours}h`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `Hace ${diffDays}d`;

  return date.toLocaleDateString("es-CO", {
    day: "numeric",
    month: "short",
    timeZone: "America/Bogota",
  });
}

// === SECCIÓN 2: CONSTRUCTOR DE TARJETA DE OBRA ===
export function createWorkCardHtml(work) {
  const title = escapeHtml(work.title || "");
  const slug = encodeURIComponent(work.slug);
  const type = escapeHtml(getWorkTypeLabel(work.work_type));
  const chapter = work.latest_chapter_number ?? "";
  const rating = Number(work.rating_avg);
  const hasRating = Number.isFinite(rating) && Number(work.rating_count) > 0;
  const safeCover = safeHttpUrl(work.cover_url);
  const relativeDate = formatRelativeUpdate(work.latest_chapter_at);

  const coverHtml = safeCover
    ? `<img src="${escapeHtml(safeCover)}" alt="Portada de ${title}" loading="lazy" />`
    : `<span class="work-cover-fallback">Sin portada</span>`;

  return `
    <a href="./work-detail.html?slug=${slug}" class="work-card">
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
        <div class="work-chapter-pill">
          ${
            chapter !== ""
              ? `<strong class="work-latest-chapter"><span>Último capítulo</span>Cap. ${escapeHtml(chapter)}</strong><span>${escapeHtml(relativeDate || "Reciente")}</span>`
              : `<span>Sin capítulos</span><span></span>`
          }
        </div>
      </div>
    </a>
  `;
}

export function createRecentWorkCardHtml(work) {
  const title = escapeHtml(work.title || "");
  const slug = encodeURIComponent(work.slug);
  const type = escapeHtml(getWorkTypeLabel(work.work_type));
  const demographic = escapeHtml(getDemographicLabel(work.demographic));
  const genre = escapeHtml(work.genres?.[0]?.name || "");
  const safeCover = safeHttpUrl(work.cover_url);
  const coverHtml = safeCover
    ? `<img src="${escapeHtml(safeCover)}" alt="Portada de ${title}" loading="lazy" />`
    : `<span class="recent-work-cover-fallback">Sin portada</span>`;
  const chapterRows = (work.recent_chapters || []).slice(0, 3).map((chapter) => {
    const chapterTitle = chapter.title ? ` · ${escapeHtml(chapter.title)}` : "";
    const relativeDate = formatRelativeUpdate(chapter.published_at);
    return `
      <span class="recent-work-chapter-row">
        <strong>Capítulo ${escapeHtml(chapter.chapter_number)}${chapterTitle}</strong>
        <small>${escapeHtml(relativeDate)}</small>
      </span>
    `;
  });
  const chaptersHtml = chapterRows.length
    ? chapterRows.join("")
    : '<span class="recent-work-chapter-empty">Aún no hay capítulos</span>';

  return `
    <a href="./work-detail.html?slug=${slug}" class="recent-work-card">
      <span class="recent-work-cover">${coverHtml}</span>
      <span class="recent-work-content">
        <strong class="recent-work-title" title="${title}">${title}</strong>
        <span class="recent-work-meta">
          <span>${type}</span>
          ${demographic ? `<span>${demographic}</span>` : ""}
          ${genre ? `<span>${genre}</span>` : ""}
        </span>
        <span class="recent-work-chapters">${chaptersHtml}</span>
      </span>
    </a>
  `;
}
