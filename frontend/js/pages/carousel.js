// Rellena y controla el carrusel destacado declarado en index.html.

import { appUrl, safeHttpUrl, cloneTemplate } from "../core/helpers.js";
import { getWorkStatusLabel, getWorkTypeLabel } from "../core/work-labels.js";
import { bindCarouselGestures } from "./carousel-gestures.js";

const CATEGORY_BADGES = {
  new: { label: "NUEVO LANZAMIENTO", className: "hero-badge--new" },
  popular: { label: "MÁS POPULARES", className: "hero-badge--popular" },
  top_rated: { label: "MEJOR VALORADAS", className: "hero-badge--top" },
};

// Abrevia contadores grandes (ej. 1.2k).
function formatCompactCount(value) {
  const count = Number(value);
  if (!Number.isFinite(count)) return "";
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M`;
  if (count >= 1_000) return `${Math.round(count / 1_000)}K`;
  return count.toLocaleString("es-CO");
}

// Crea una etiqueta para una obra destacada.
function createBadge(label) {
  const badge = cloneTemplate("templateFeaturedTag");
  if (badge) badge.textContent = label;
  return badge;
}

// Crea un dato numérico para una diapositiva.
function createStat(value, className, showStar = false) {
  const stat = cloneTemplate("templateFeaturedStat");
  if (!stat) return null;
  stat.classList.add(className);
  stat.querySelector("[data-value]").textContent = value;
  stat.querySelector(".icon").hidden = !showStar;
  return stat;
}

// Controla el carrusel de obras destacadas.
export function createPopularWorksCarousel({ section, slide, dots }) {
  let slides = [];
  let activeSlide = 0;
  let autoplayTimer;

  if (!section || !slide || !dots) return { setLoading() {}, setWorks() {} };

  function setLoading() {
    section.hidden = false;
    const loadingDots = Array.from({ length: 5 }, () => cloneTemplate("templateLoadingDot"));
    dots.replaceChildren(...loadingDots.filter(Boolean));
    const loadingSlide = cloneTemplate("templateFeaturedLoading");
    if (loadingSlide) slide.replaceChildren(loadingSlide);
  }

  function render() {
    if (!slides.length) {
      section.hidden = true;
      slide.replaceChildren();
      dots.replaceChildren();
      return;
    }

    section.hidden = false;
    activeSlide %= slides.length;
    const work = slides[activeSlide];
    const destination = appUrl(`pages/work-detail.html?slug=${encodeURIComponent(work.slug || "")}`);
    const imageUrl = safeHttpUrl(work.banner_url) || safeHttpUrl(work.cover_url);
    const category = CATEGORY_BADGES[work.category] || CATEGORY_BADGES.top_rated;
    const slideContent = cloneTemplate("templateFeaturedSlide");
    if (!slideContent) return;

    const categoryBadge = slideContent.querySelector("[data-category]");
    categoryBadge.classList.add(category.className);
    categoryBadge.textContent = category.label;

    const typeLabel = getWorkTypeLabel(work.work_type);
    const typeBadge = slideContent.querySelector("[data-work-type]");
    typeBadge.hidden = !typeLabel;
    typeBadge.textContent = typeLabel;

    const genreContainer = slideContent.querySelector("[data-genres]");
    for (const genre of (Array.isArray(work.genres) ? work.genres : []).slice(0, 2)) {
      if (genre?.name) genreContainer.append(createBadge(genre.name));
    }

    const status = getWorkStatusLabel(work.status);
    const statusContainer = slideContent.querySelector("[data-status]");
    if (status) statusContainer.append(createBadge(status));
    else statusContainer.remove();

    slideContent.querySelector("[data-title]").textContent = work.title || "";
    const synopsis = slideContent.querySelector("[data-synopsis]");
    synopsis.hidden = !work.synopsis;
    synopsis.textContent = work.synopsis || "";

    const credits = [work.author ? `Historia: ${work.author}` : "", work.artist ? `Arte: ${work.artist}` : ""]
      .filter(Boolean)
      .join(" · ");
    const creditsElement = slideContent.querySelector("[data-credits]");
    creditsElement.hidden = !credits;
    creditsElement.textContent = credits;

    const stats = slideContent.querySelector("[data-stats]");
    const rating = Number(work.rating_avg);
    const ratingCount = Number(work.rating_count);
    if (Number.isFinite(rating) && ratingCount > 0) stats.append(createStat(rating.toFixed(1), "popular-works-stat-rating", true));
    const views = Number(work.views_count);
    if (Number.isFinite(views) && views > 0) stats.append(createStat(`${formatCompactCount(views)} lecturas`, "popular-works-stat-views"));
    const bookmarks = Number(work.bookmarks_count);
    if (Number.isFinite(bookmarks) && bookmarks > 0) stats.append(createStat(`${formatCompactCount(bookmarks)} en biblioteca`, "popular-works-stat-bookmarks"));
    stats.hidden = !stats.children.length;

    const workLink = slideContent.querySelector("[data-work-link]");
    workLink.href = destination;
    const image = slideContent.querySelector(".popular-works-image");
    const fallback = slideContent.querySelector(".popular-works-image-fallback");
    image.hidden = !imageUrl;
    fallback.hidden = Boolean(imageUrl);
    if (imageUrl) image.src = imageUrl;
    slide.replaceChildren(slideContent);

    const slideDots = slides.map((item, index) => {
      const dot = cloneTemplate("templateCarouselDot");
      if (!dot) return document.createDocumentFragment();
      dot.classList.toggle("active", index === activeSlide);
      dot.dataset.popularSlide = String(index);
      dot.setAttribute("aria-label", `Diapositiva ${index + 1}: ${item.title || "Obra destacada"}`);
      dot.setAttribute("aria-pressed", String(index === activeSlide));
      return dot;
    });
    dots.replaceChildren(...slideDots);
  }

  function showSlide(index) {
    if (!slides.length) return;
    activeSlide = (index + slides.length) % slides.length;
    render();
  }

  function startAutoplay() {
    window.clearInterval(autoplayTimer);
    if (slides.length < 2) return;
    autoplayTimer = window.setInterval(() => showSlide(activeSlide + 1), 6000);
  }

  dots.addEventListener("click", (event) => {
    const button = event.target.closest("[data-popular-slide]");
    if (!button) return;
    showSlide(Number(button.dataset.popularSlide));
    startAutoplay();
  });
  bindCarouselGestures(section, {
    ignoreSelector: ".popular-works-controls",
    onSwipe(direction, inputType) {
      showSlide(activeSlide + direction);
      if (inputType === "touch") startAutoplay();
    },
  });
  section.addEventListener("mouseenter", () => window.clearInterval(autoplayTimer));
  section.addEventListener("mouseleave", startAutoplay);
  section.addEventListener("focusin", () => window.clearInterval(autoplayTimer));
  section.addEventListener("focusout", (event) => {
    if (!section.contains(event.relatedTarget)) startAutoplay();
  });

  render();
  startAutoplay();
  return {
    setLoading,
    setWorks(works) {
      slides = Array.isArray(works) ? works : [];
      activeSlide = 0;
      render();
      startAutoplay();
    },
  };
}
