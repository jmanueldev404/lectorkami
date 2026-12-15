// ============================================================================
// ARCHIVO: tarjeta-de-obra.js
// QUÉ HACE: Genera el HTML seguro de una tarjeta de obra con su portada 3:4,
//           insignia de tipo, valoración y último capítulo con cifras tabulares.
// SECCIONES:
//   1. Formateo de fecha relativa corta
//   2. Constructor de tarjeta de obra (createWorkCardHtml)
// ============================================================================

import { escapeHtml, safeHttpUrl } from "../utilidades/ayuda-html-y-urls.js";
import { getWorkTypeLabel } from "../utilidades/etiquetas-de-obras.js";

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
        <div class="work-chapter-pill">
          ${
            chapter !== ""
              ? `<strong>Cap. ${escapeHtml(chapter)}</strong><span>${escapeHtml(relativeDate || "Reciente")}</span>`
              : `<span>Sin capítulos</span><span></span>`
          }
        </div>
      </div>
    </a>
  `;
}
