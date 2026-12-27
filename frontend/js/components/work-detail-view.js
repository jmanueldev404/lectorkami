// Plantillas HTML puras para la ficha de obra (work-detail.html).

import {
  getDemographicLabel,
  getWorkStatusLabel,
  getWorkTypeLabel,
} from "../utils/work-labels.js";
import { formatChapterNumber } from "../utils/formatters.js";
import { escapeHtml, safeHttpUrl } from "../utils/html-url-helpers.js";

export function buildWorkHeroHtml(item) {
  const title = escapeHtml(item.title);
  const safeCover = safeHttpUrl(item.cover_url);
  const safeBackdrop = safeHttpUrl(item.banner_url) || safeCover;

  const backdropHtml = safeBackdrop
    ? '<div class="work-detail-backdrop" aria-hidden="true"></div>'
    : "";

  const coverHtml = safeCover
    ? `<img class="work-detail-cover" src="${escapeHtml(safeCover)}" alt="Portada de ${title}" fetchpriority="high" />`
    : '<div class="work-detail-cover work-detail-cover-fallback" aria-hidden="true">Sin portada</div>';

  const alternativeTitles = item.alternative_titles?.length
    ? `<p class="work-alternative-title">También conocida como ${item.alternative_titles.map(escapeHtml).join(", ")}</p>`
    : "";

  const type = getWorkTypeLabel(item.work_type);
  const status = getWorkStatusLabel(item.status);
  const demographic = getDemographicLabel(item.demographic);
  const genreTags = item.genres?.length
    ? item.genres.map((genre) => `<span class="work-hero-genre">${escapeHtml(genre.name)}</span>`).join("")
    : "";
  const credits = [
    item.author ? `<span>Autor <strong>${escapeHtml(item.author)}</strong></span>` : "",
    item.artist ? `<span>Arte <strong>${escapeHtml(item.artist)}</strong></span>` : "",
  ]
    .filter(Boolean)
    .join("");

  const html = `
    <section class="work-hero" aria-label="Detalle de ${title}">
      ${backdropHtml}
      <div class="work-hero-overlay" aria-hidden="true"></div>
      <div class="work-hero-inner">
        <div class="work-hero-main">
          <div class="work-detail-art">${coverHtml}</div>
          <div class="work-hero-copy">
            <a class="work-detail-back-link" href="./works.html">
              <span aria-hidden="true">←</span>
              <span>Volver al catálogo</span>
            </a>
            <div class="work-detail-tags">
              <span class="work-type-badge">${escapeHtml(type)}</span>
              ${status ? `<span class="work-status-badge">${escapeHtml(status)}</span>` : ""}
              ${demographic ? `<span class="work-demographic-badge">${escapeHtml(demographic)}</span>` : ""}
              ${genreTags}
            </div>
            <h1 class="work-detail-title">${title}</h1>
            ${alternativeTitles}
            ${credits ? `<div class="work-credits">${credits}</div>` : ""}
            <div id="workQuickActions" class="work-detail-actions"></div>
          </div>
        </div>
      </div>
    </section>
  `;

  return { html, safeBackdrop };
}

export function buildWorkSynopsisHtml(item) {
  return `
    <div class="work-panel-heading">
      <div class="work-panel-title-group">
        <span class="icon icon--updates" aria-hidden="true"></span>
        <h2 id="workSynopsisTitle">Sinopsis</h2>
      </div>
    </div>
    <p class="work-synopsis">${escapeHtml(item.synopsis || "Esta historia todavía no tiene una descripción.")}</p>
  `;
}

export function buildWorkSidebarHtml(item) {
  const type = getWorkTypeLabel(item.work_type);
  const status = getWorkStatusLabel(item.status);
  const demographic = getDemographicLabel(item.demographic);

  const facts = [
    ["Tipo", type],
    ["Estado", status],
    item.release_year ? ["Año", item.release_year] : null,
    demographic ? ["Público", demographic] : null,
    item.author ? ["Autor", item.author] : null,
    item.artist ? ["Ilustración", item.artist] : null,
  ].filter(Boolean);

  const factsHtml = facts
    .map(
      ([label, value]) => `
        <div class="work-fact">
          <dt>${escapeHtml(label)}</dt>
          <dd>${escapeHtml(value)}</dd>
        </div>
      `,
    )
    .join("");

  const ratingCount = Number(item.rating_count || 0);
  const ratingValue = ratingCount > 0 ? Number(item.rating_avg || 0).toFixed(1) : "—";
  const ratingDetail = ratingCount > 0
    ? `${ratingCount.toLocaleString("es-CO")} valoraciones`
    : "Sin valoraciones";

  return `
    <section class="work-panel work-stats-panel" aria-labelledby="workStatsTitle">
      <div class="work-panel-heading">
        <div class="work-panel-title-group">
          <span class="icon icon--trophy" aria-hidden="true"></span>
          <h2 id="workStatsTitle">Estadísticas</h2>
        </div>
        <span class="work-rating-count">${escapeHtml(ratingDetail)}</span>
      </div>
      <div class="work-stats-grid">
        <div class="work-stat-card is-rating">
          <span>Valoración</span>
          <strong><span class="icon icon--star" aria-hidden="true"></span>${ratingValue}</strong>
        </div>
        <div class="work-stat-card">
          <span>Lecturas</span>
          <strong>${Number(item.views_count || 0).toLocaleString("es-CO")}</strong>
        </div>
        <div class="work-stat-card is-library">
          <span>En biblioteca</span>
          <strong>${Number(item.bookmarks_count || 0).toLocaleString("es-CO")}</strong>
        </div>
        <div class="work-stat-card">
          <span>Capítulos</span>
          <strong id="workChapterStat">—</strong>
        </div>
      </div>
    </section>
    <section class="work-panel work-facts-panel" aria-labelledby="workFactsTitle">
      <div class="work-panel-heading">
        <h2 id="workFactsTitle">Ficha de la obra</h2>
      </div>
      <dl class="work-facts">${factsHtml}</dl>
    </section>
    <section id="relatedWorksPanel" class="work-panel work-related-panel" aria-labelledby="relatedWorksTitle" hidden>
      <div class="work-panel-heading">
        <h2 id="relatedWorksTitle">También te puede gustar</h2>
      </div>
      <div id="relatedWorksList" class="related-works-list"></div>
    </section>
  `;
}

export function buildChapterRowHtml(chapter, workSlug) {
  const chapterNumber = formatChapterNumber(chapter.chapter_number);
  const title = escapeHtml(chapter.title || `Capítulo ${chapterNumber}`);
  const publishedAt = chapter.published_at ? new Date(chapter.published_at) : null;
  const publishedLabel =
    publishedAt && !Number.isNaN(publishedAt.getTime())
      ? new Intl.DateTimeFormat("es-CO", { day: "2-digit", month: "short" }).format(publishedAt)
      : "";

  return `
    <a class="chapter-row" href="./reader.html?work=${encodeURIComponent(workSlug)}&chapter=${encodeURIComponent(chapter.id)}">
      <div class="chapter-row-main">
        <span class="chapter-number">Cap. ${escapeHtml(chapterNumber)}</span>
        <div class="chapter-row-copy">
          <h3 class="chapter-name">${title}</h3>
          <p class="chapter-meta">${Number(chapter.page_count || 0)} páginas</p>
        </div>
      </div>
      <div class="chapter-row-details">
        <span class="chapter-views-pill"><span class="icon icon--eye" aria-hidden="true"></span>${Number(chapter.views_count || 0).toLocaleString("es-CO")}</span>
        ${publishedLabel ? `<time datetime="${escapeHtml(chapter.published_at)}">${escapeHtml(publishedLabel)}</time>` : ""}
      </div>
    </a>
  `;
}

export function buildRelatedWorkHtml(item) {
  const cover = safeHttpUrl(item.cover_url);
  const ratingCount = Number(item.rating_count || 0);
  const coverHtml = cover
    ? `<img src="${escapeHtml(cover)}" alt="" loading="lazy" decoding="async" />`
    : '<span class="related-work-fallback">Sin portada</span>';
  const rating = ratingCount > 0 ? `★ ${Number(item.rating_avg || 0).toFixed(1)}` : "Sin valoraciones";

  return `
    <a class="related-work-card" href="./work-detail.html?slug=${encodeURIComponent(item.slug)}">
      <span class="related-work-cover">${coverHtml}</span>
      <span class="related-work-copy">
        <strong>${escapeHtml(item.title || "")}</strong>
        <span>${escapeHtml(getWorkTypeLabel(item.work_type))}</span>
        <small>${escapeHtml(rating)}</small>
      </span>
    </a>
  `;
}
