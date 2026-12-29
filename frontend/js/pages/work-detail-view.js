// Rellena las plantillas de la ficha declaradas en work-detail.html.

import { getDemographicLabel, getWorkStatusLabel, getWorkTypeLabel } from "../core/work-labels.js";
import { formatChapterNumber, appUrl, safeHttpUrl, cloneTemplate } from "../core/helpers.js";

// Rellena la cabecera principal de la obra.
export function buildWorkHeroElement(item) {
  const hero = cloneTemplate("templateWorkHero");
  if (!hero) return { element: document.createDocumentFragment(), safeBackdrop: "" };

  const title = item.title || "";
  hero.setAttribute("aria-label", `Detalle de ${title}`);
  hero.querySelector("[data-title]").textContent = title;

  const coverUrl = safeHttpUrl(item.cover_url);
  const cover = hero.querySelector(".work-detail-cover-fallback");
  const image = hero.querySelector("img.work-detail-cover");
  cover.hidden = Boolean(coverUrl);
  image.hidden = !coverUrl;
  if (coverUrl) {
    image.src = coverUrl;
    image.alt = `Portada de ${title}`;
  }

  const type = getWorkTypeLabel(item.work_type);
  const typeBadge = hero.querySelector("[data-work-type]");
  typeBadge.hidden = !type;
  typeBadge.textContent = type;
  const status = getWorkStatusLabel(item.status);
  const statusBadge = hero.querySelector("[data-work-status]");
  statusBadge.hidden = !status;
  statusBadge.textContent = status;
  const demographic = getDemographicLabel(item.demographic);
  const demographicBadge = hero.querySelector("[data-demographic]");
  demographicBadge.hidden = !demographic;
  demographicBadge.textContent = demographic;

  const genres = hero.querySelector("[data-genres]");
  for (const genre of item.genres || []) {
    const label = genre?.name?.trim();
    if (!label) continue;
    const badge = cloneTemplate("templateWorkGenre");
    if (badge) {
      badge.textContent = label;
      genres.append(badge);
    }
  }

  const alternativeTitles = (item.alternative_titles || []).filter(Boolean);
  const alternativeTitlesElement = hero.querySelector("[data-alternative-titles]");
  alternativeTitlesElement.hidden = !alternativeTitles.length;
  alternativeTitlesElement.textContent = alternativeTitles.length
    ? `También conocida como ${alternativeTitles.join(", ")}`
    : "";

  const credits = hero.querySelector("[data-credits]");
  const creditItems = [["Autor", item.author], ["Arte", item.artist]].filter(([, value]) => value);
  credits.hidden = !creditItems.length;
  for (const [label, value] of creditItems) {
    const text = document.createElement("span");
    const strong = document.createElement("strong");
    text.append(`${label} `, strong);
    strong.textContent = value;
    credits.append(text);
  }

  const safeBackdrop = safeHttpUrl(item.banner_url) || coverUrl;
  return { element: hero, safeBackdrop };
}

// Rellena el bloque de sinopsis.
export function buildWorkSynopsisElement(item) {
  const synopsis = cloneTemplate("templateWorkSynopsis");
  synopsis.querySelector("[data-synopsis]").textContent =
    item.synopsis || "Esta historia todavía no tiene una descripción.";
  return synopsis;
}

// Rellena la ficha técnica lateral.
export function buildWorkSidebarElement(item) {
  const sidebar = cloneTemplate("templateSidebarFacts");
  const ratingCount = Number(item.rating_count || 0);
  sidebar.querySelector("[data-rating-count]").textContent = ratingCount > 0
    ? `${ratingCount.toLocaleString("es-CO")} valoraciones`
    : "Sin valoraciones";
  sidebar.querySelector("[data-rating]").append(
    ratingCount > 0 ? Number(item.rating_avg || 0).toFixed(1) : "—",
  );
  sidebar.querySelector("[data-views]").textContent = Number(item.views_count || 0).toLocaleString("es-CO");
  sidebar.querySelector("[data-bookmarks]").textContent = Number(item.bookmarks_count || 0).toLocaleString("es-CO");

  const facts = [
    ["Tipo", getWorkTypeLabel(item.work_type)],
    ["Estado", getWorkStatusLabel(item.status)],
    item.release_year ? ["Año", item.release_year] : null,
    getDemographicLabel(item.demographic) ? ["Público", getDemographicLabel(item.demographic)] : null,
    item.author ? ["Autor", item.author] : null,
    item.artist ? ["Ilustración", item.artist] : null,
  ].filter(Boolean);
  const factsList = sidebar.querySelector("[data-facts]");
  for (const [label, value] of facts) {
    const fact = cloneTemplate("templateFactItem");
    fact.querySelector("[data-label]").textContent = label;
    fact.querySelector("[data-value]").textContent = String(value);
    factsList.append(fact);
  }
  return sidebar;
}

// Rellena una fila de la lista de capítulos.
export function buildChapterRowElement(chapter, workSlug) {
  const row = cloneTemplate("templateChapterRow");
  const chapterNumber = formatChapterNumber(chapter.chapter_number);
  row.href = appUrl(`pages/reader.html?work=${encodeURIComponent(workSlug)}&chapter=${encodeURIComponent(chapter.id)}`);
  row.querySelector("[data-number]").textContent = `Cap. ${chapterNumber}`;
  row.querySelector("[data-title]").textContent = chapter.title || `Capítulo ${chapterNumber}`;
  row.querySelector("[data-pages]").textContent = `${Number(chapter.page_count || 0)} páginas`;
  row.querySelector("[data-views]").textContent = Number(chapter.views_count || 0).toLocaleString("es-CO");

  const publishedAt = chapter.published_at ? new Date(chapter.published_at) : null;
  const published = row.querySelector("[data-published]");
  if (publishedAt && !Number.isNaN(publishedAt.getTime())) {
    published.hidden = false;
    published.dateTime = chapter.published_at;
    published.textContent = new Intl.DateTimeFormat("es-CO", { day: "2-digit", month: "short" }).format(publishedAt);
  }
  return row;
}

// Rellena una tarjeta de obra relacionada.
export function buildRelatedWorkElement(item) {
  const card = cloneTemplate("templateRelatedWork");
  card.href = appUrl(`pages/work-detail.html?slug=${encodeURIComponent(item.slug || "")}`);
  card.querySelector("[data-title]").textContent = item.title || "";
  card.querySelector("[data-type]").textContent = getWorkTypeLabel(item.work_type);
  const ratingCount = Number(item.rating_count || 0);
  card.querySelector("[data-rating]").textContent = ratingCount > 0
    ? `★ ${Number(item.rating_avg || 0).toFixed(1)}`
    : "Sin valoraciones";

  const coverUrl = safeHttpUrl(item.cover_url);
  const image = card.querySelector(".related-work-cover img");
  image.hidden = !coverUrl;
  card.querySelector(".related-work-fallback").hidden = Boolean(coverUrl);
  if (coverUrl) image.src = coverUrl;
  return card;
}
