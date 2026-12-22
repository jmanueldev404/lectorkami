// Dibuja el carrusel hero de obras destacadas en la portada con la estética Obsidiana, insignias por categoría, puntos y flechas.

import { escapeHtml, safeHttpUrl } from "../utils/html-url-helpers.js";
import {
  getWorkStatusLabel,
  getWorkTypeLabel,
} from "../utils/work-labels.js";
import { bindCarouselGestures } from "../utils/carousel-gestures.js";

// Categorías y formateadores
const CATEGORY_BADGES = {
  new: { label: "NUEVO LANZAMIENTO", className: "hero-badge--new" },
  popular: { label: "MÁS POPULARES", className: "hero-badge--popular" },
  top_rated: { label: "MEJOR VALORADAS", className: "hero-badge--top" },
};

function formatCompactCount(value) {
  const count = Number(value);
  if (!Number.isFinite(count)) return "";
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M`;
  if (count >= 1_000) return `${Math.round(count / 1_000)}K`;
  return count.toLocaleString("es-CO");
}

// Carrusel principal
export function createPopularWorksCarousel({ section, slide, dots }) {
  let slides = [];
  let activeSlide = 0;
  let autoplayTimer;

  if (!section || !slide || !dots) {
    return { setLoading() {}, setWorks() {} };
  }

  function setLoading() {
    section.hidden = false;
    dots.innerHTML = Array.from(
      { length: 5 },
      (_, index) =>
        `<span class="hero-skeleton-dot${index === 0 ? " is-active" : ""}" aria-hidden="true"></span>`,
    ).join("");
    slide.innerHTML = `
      <div class="popular-works-slide-wrap" aria-hidden="true">
        <div class="popular-works-image-fallback"></div>
        <div class="popular-works-scrim"></div>
        <div class="popular-works-copy-container">
          <div class="popular-works-copy is-loading">
            <div class="popular-works-badges">
              <div class="hero-skeleton-pill"></div>
              <div class="hero-skeleton-pill is-narrow"></div>
              <div class="hero-skeleton-pill is-narrow"></div>
              <div class="hero-skeleton-pill is-medium"></div>
            </div>
            <div class="hero-skeleton-title"></div>
            <div class="hero-skeleton-synopsis">
              <div class="hero-skeleton-text"></div>
              <div class="hero-skeleton-text"></div>
              <div class="hero-skeleton-text is-short"></div>
            </div>
            <div class="hero-skeleton-credits"></div>
            <div class="popular-works-stats">
              <div class="hero-skeleton-stat"></div>
              <div class="hero-skeleton-stat is-wide"></div>
              <div class="hero-skeleton-stat is-wide"></div>
            </div>
            <div class="popular-works-actions">
              <div class="hero-skeleton-btn"></div>
              <div class="hero-skeleton-btn is-secondary"></div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function render() {
    if (!slides.length) {
      section.hidden = true;
      slide.innerHTML = "";
      dots.innerHTML = "";
      return;
    }

    section.hidden = false;
    activeSlide %= slides.length;

    const work = slides[activeSlide];
    const destination = `./work-detail.html?slug=${encodeURIComponent(work.slug)}`;
    const imageUrl = safeHttpUrl(work.banner_url) || safeHttpUrl(work.cover_url);
    const categoryMeta = CATEGORY_BADGES[work.category] || {
      label: "DESTACADA",
      className: "hero-badge--top",
    };

    const backdrop = imageUrl
      ? `<img class="popular-works-image" src="${escapeHtml(imageUrl)}" alt="" fetchpriority="high" />`
      : `<div class="popular-works-image-fallback" aria-hidden="true"></div>`;

    const typeBadge = work.work_type
      ? `<span class="hero-badge hero-badge--type">${escapeHtml(getWorkTypeLabel(work.work_type))}</span>`
      : "";

    const genreBadges = Array.isArray(work.genres)
      ? work.genres
          .map((genre) => genre?.name)
          .filter(Boolean)
          .slice(0, 2)
          .map((name) => `<span class="hero-badge hero-badge--neutral">${escapeHtml(name)}</span>`)
          .join("")
      : "";

    const statusBadge = work.status
      ? `<span class="hero-badge hero-badge--neutral">${escapeHtml(getWorkStatusLabel(work.status))}</span>`
      : "";

    const subtitle = work.synopsis
      ? `<p class="popular-works-synopsis">${escapeHtml(work.synopsis)}</p>`
      : "";

    const credits = [
      work.author ? `Historia: ${escapeHtml(work.author)}` : "",
      work.artist ? `Arte: ${escapeHtml(work.artist)}` : "",
    ].filter(Boolean);

    const creditsHtml = credits.length
      ? `<p class="popular-works-credits">${credits.join(" · ")}</p>`
      : "";

    const rating = Number(work.rating_avg);
    const ratingCount = Number(work.rating_count);
    const stats = [];

    if (Number.isFinite(rating) && ratingCount > 0) {
      stats.push(
        `<span class="popular-works-stat-rating"><span class="icon icon--star" aria-hidden="true"></span>${rating.toFixed(1)}</span>`,
      );
    }

    const views = Number(work.views_count);
    if (Number.isFinite(views) && views > 0) {
      stats.push(`<span class="popular-works-stat-views">${formatCompactCount(views)} lecturas</span>`);
    }

    const bookmarks = Number(work.bookmarks_count);
    if (Number.isFinite(bookmarks) && bookmarks > 0) {
      stats.push(`<span class="popular-works-stat-bookmarks">${formatCompactCount(bookmarks)} en biblioteca</span>`);
    }

    const statsHtml = stats.length
      ? `<div class="popular-works-stats" aria-label="Estadísticas de la obra">${stats.join("")}</div>`
      : "";

    slide.innerHTML = `
      <div class="popular-works-slide-wrap">
        ${backdrop}
        <div class="popular-works-scrim" aria-hidden="true"></div>
        <div class="popular-works-copy-container">
          <div class="popular-works-copy">
            <div class="popular-works-badges">
              <span class="hero-badge ${categoryMeta.className}">${categoryMeta.label}</span>
              ${typeBadge}
              ${genreBadges}
              ${statusBadge}
            </div>
            <h1 class="popular-works-title">${escapeHtml(work.title)}</h1>
            ${subtitle}
            ${creditsHtml}
            ${statsHtml}
            <div class="popular-works-actions">
              <a href="${escapeHtml(destination)}" class="btn-solid-accent">
                <span class="icon icon--catalog icon--17" aria-hidden="true"></span>
                <span>Ver obra</span>
              </a>
              <a href="./works.html" class="btn-outline-accent">Explorar catálogo</a>
            </div>
          </div>
        </div>
      </div>
    `;

    dots.innerHTML = slides
      .map(
        (item, index) => `
          <button
            type="button"
            class="popular-works-dot ${index === activeSlide ? "active" : ""}"
            data-popular-slide="${index}"
            aria-label="Diapositiva ${index + 1}: ${escapeHtml(item.title)}"
            aria-pressed="${index === activeSlide}"
          ></button>
        `,
      )
      .join("");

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
