// Rellena las plantillas de obra que declara cada página.

import { formatChapterNumber, formatRelativeUpdate, appUrl, safeHttpUrl, cloneTemplate } from "./helpers.js";
import { getWorkTypeLabel } from "./work-labels.js";

// Asigna la portada o su fallback a una tarjeta.
function setCover(card, url, title) {
  const image = card.querySelector(".work-cover-box img, .recent-work-cover img");
  const fallback = card.querySelector(".work-cover-fallback, .recent-work-cover-fallback");
  const safeCover = safeHttpUrl(url);
  fallback.hidden = Boolean(safeCover);
  image.hidden = !safeCover;
  if (safeCover) {
    image.src = safeCover;
    image.alt = title ? `Portada de ${title}` : "";
  } else {
    image.removeAttribute("src");
    image.alt = "";
  }
}

// Rellena la tarjeta estándar de catálogo.
export function createWorkCardElement(work) {
  const card = cloneTemplate("templateWorkCard");
  if (!card) return document.createDocumentFragment();

  const title = work.title || "";
  const slug = encodeURIComponent(work.slug || "");
  card.href = appUrl(`pages/work-detail.html?slug=${slug}`);
  card.querySelector(".work-title").textContent = title;
  card.querySelector(".work-title").title = title;
  setCover(card, work.cover_url, title);

  const type = getWorkTypeLabel(work.work_type);
  const typeBadge = card.querySelector(".work-type-badge");
  typeBadge.hidden = !type;
  typeBadge.textContent = type;

  const rating = Number(work.rating_avg);
  const hasRating = Number.isFinite(rating) && Number(work.rating_count) > 0;
  const ratingBadge = card.querySelector(".work-rating-badge");
  ratingBadge.hidden = !hasRating;
  if (hasRating) ratingBadge.querySelector("[data-rating]").textContent = rating.toFixed(1);

  const chapter = work.latest_chapter_number != null ? formatChapterNumber(work.latest_chapter_number) : "";
  const latestChapter = card.querySelector(".work-latest-chapter");
  latestChapter.hidden = !chapter;
  card.querySelector("[data-chapter-number]").textContent = chapter ? `Cap. ${chapter}` : "";
  card.querySelector("[data-relative-date]").textContent = chapter
    ? formatRelativeUpdate(work.latest_chapter_at) || "Reciente"
    : "";
  card.querySelector(".work-no-chapters").hidden = Boolean(chapter);
  return card;
}

// Rellena la tarjeta de capítulos recientes.
export function createRecentWorkCardElement(work) {
  const card = cloneTemplate("templateRecentWorkCard");
  if (!card) return document.createDocumentFragment();

  const title = work.title || "";
  const slug = encodeURIComponent(work.slug || "");
  const latestChapter = work.recent_chapters?.[0];
  const chapterNumber = latestChapter
    ? formatChapterNumber(latestChapter.chapter_number)
    : work.latest_chapter_number != null
      ? formatChapterNumber(work.latest_chapter_number)
      : "";
  const chapterHref = latestChapter
    ? appUrl(`pages/reader.html?work=${slug}&chapter=${encodeURIComponent(latestChapter.id)}`)
    : appUrl(`pages/work-detail.html?slug=${slug}`);
  const detailHref = appUrl(`pages/work-detail.html?slug=${slug}`);

  setCover(card, work.cover_url, title);
  card.querySelector(".recent-work-cover").href = chapterHref;
  const titleLink = card.querySelector(".recent-work-title");
  titleLink.href = detailHref;
  titleLink.textContent = title;
  titleLink.title = title;

  const type = getWorkTypeLabel(work.work_type);
  const typeBadge = card.querySelector(".recent-work-type-badge");
  typeBadge.hidden = !type;
  typeBadge.textContent = type;

  const latestUpdate = formatRelativeUpdate(latestChapter?.published_at || work.latest_chapter_at);
  const updateLabel = card.querySelector(".recent-work-time");
  updateLabel.hidden = !latestUpdate;
  updateLabel.textContent = latestUpdate;

  const chapterCutout = card.querySelector(".recent-work-chapter-cutout");
  chapterCutout.hidden = !chapterNumber;
  chapterCutout.href = chapterHref;
  chapterCutout.querySelector("strong").textContent = chapterNumber;
  return card;
}
