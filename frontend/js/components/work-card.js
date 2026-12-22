// Genera el HTML seguro de una tarjeta de obra con su portada 3:4, insignia de tipo, valoración y último capítulo con cifras tabulares.

import { escapeHtml, safeHttpUrl } from "../utils/html-url-helpers.js";
import { getWorkTypeLabel } from "../utils/work-labels.js";

// Formato de actualización reciente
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

// Constructor de tarjeta de obra
export function createWorkCardHtml(work) {
  const title = escapeHtml(work.title || "");
  const slug = encodeURIComponent(work.slug);
  const type = escapeHtml(getWorkTypeLabel(work.work_type));
  const chapter = work.latest_chapter_number != null ? formatChapterNumber(work.latest_chapter_number) : "";
  const rating = Number(work.rating_avg);
  const hasRating = Number.isFinite(rating) && Number(work.rating_count) > 0;
  const safeCover = safeHttpUrl(work.cover_url);
  const relativeDate = formatRelativeUpdate(work.latest_chapter_at);

  const coverHtml = safeCover
    ? `<img src="${escapeHtml(safeCover)}" alt="Portada de ${title}" loading="lazy" decoding="async" />`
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

function formatChapterNumber(value) {
  return String(value ?? "").replace(/(\.\d*?[1-9])0+$/, "$1").replace(/\.0+$/, "");
}

export function createRecentWorkCardHtml(work) {
  const title = escapeHtml(work.title || "");
  const slug = encodeURIComponent(work.slug);
  const type = escapeHtml(getWorkTypeLabel(work.work_type));
  const safeCover = safeHttpUrl(work.cover_url);
  const coverHtml = safeCover
    ? `<img src="${escapeHtml(safeCover)}" alt="Portada de ${title}" loading="lazy" decoding="async" />`
    : `<span class="recent-work-cover-fallback">Sin portada</span>`;
  const latestChapter = work.recent_chapters?.[0];
  const chapterNum = latestChapter
    ? escapeHtml(formatChapterNumber(latestChapter.chapter_number))
    : work.latest_chapter_number != null
      ? escapeHtml(formatChapterNumber(work.latest_chapter_number))
      : "";
  const chapterHref = latestChapter
    ? `./reader.html?work=${slug}&chapter=${encodeURIComponent(latestChapter.id)}`
    : `./work-detail.html?slug=${slug}`;
  const latestUpdate = formatRelativeUpdate(
    latestChapter?.published_at || work.latest_chapter_at
  );

  return `
    <article class="recent-work-card">
      <div class="recent-work-media">
        <a class="recent-work-cover" href="${chapterHref}">
          ${coverHtml}
          ${type ? `<span class="recent-work-type-badge">${type}</span>` : ""}
          ${latestUpdate ? `<span class="recent-work-time">${escapeHtml(latestUpdate)}</span>` : ""}
        </a>
        ${
          chapterNum
            ? `<a class="recent-work-chapter-cutout" href="${chapterHref}">
                <span class="recent-work-chapter-pill">Capítulo <strong>${chapterNum}</strong></span>
              </a>`
            : ""
        }
      </div>
      <a class="recent-work-title" href="./work-detail.html?slug=${slug}" title="${title}">${title}</a>
    </article>
  `;
}
