import { escapeHtml, safeHttpUrl } from "../utils/dom.js";
import { getWorkTypeLabel } from "../utils/workTypes.js";
import { bindCarouselGestures } from "../utils/carouselGestures.js";

const categoryLabels = {
  new: "NUEVOS LANZAMIENTOS",
  popular: "MÁS POPULARES",
  top_rated: "MEJOR VALORADAS EN KAMI",
};

const statusLabels = {
  ongoing: "En publicación",
  completed: "Finalizada",
  hiatus: "En pausa",
  cancelled: "Cancelada",
};

const demographicLabels = {
  shonen: "Shōnen",
  shojo: "Shōjo",
  seinen: "Seinen",
  josei: "Josei",
  kodomo: "Kodomo",
};

function formatCount(value) {
  const count = Number(value);
  return Number.isFinite(count) ? count.toLocaleString("es-CO") : "";
}

function formatUpdatedDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return `Actualizada ${date.toLocaleDateString("es-CO", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "America/Bogota",
  })}`;
}

// Draws ranked works and handles dots, swipes, and autoplay.
export function createPopularWorksCarousel({ section, slide, dots }) {
  let slides = [];
  let activeSlide = 0;
  let autoplayTimer;

  if (!section || !slide || !dots) {
    return { setWorks() {} };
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
    const destination = `./work.html?slug=${encodeURIComponent(work.slug)}`;
    const imageUrl = safeHttpUrl(work.banner_url) || safeHttpUrl(work.cover_url);
    const categoryLabel = categoryLabels[work.category] || "OBRA DESTACADA";
    const backdrop = imageUrl
      ? `<img class="popular-works-image" src="${escapeHtml(imageUrl)}" alt="" fetchpriority="high" />`
      : `<div class="popular-works-image-fallback variation-${activeSlide % 3}" aria-hidden="true"></div>`;
    const subtitle = work.synopsis
      ? `<p class="popular-works-synopsis">${escapeHtml(work.synopsis)}</p>`
      : "";
    const facts = [
      work.work_type ? getWorkTypeLabel(work.work_type) : "",
      work.release_year ? String(work.release_year) : "",
      statusLabels[work.status] || "",
      demographicLabels[work.demographic] || "",
      work.is_nsfw ? "18+" : "",
      formatUpdatedDate(work.latest_chapter_at),
    ].filter(Boolean);
    const genres = Array.isArray(work.genres)
      ? work.genres
          .map((genre) => genre?.name)
          .filter(Boolean)
          .map((name) => `<span class="popular-works-fact">${escapeHtml(name)}</span>`)
          .join("")
      : "";
    const factsHtml = [...facts.map((fact) => `<span class="popular-works-fact">${escapeHtml(fact)}</span>`), genres].filter(Boolean).join("");
    const factsSection = factsHtml
      ? `<div class="popular-works-facts" aria-label="Información de la obra">${factsHtml}</div>`
      : "";
    const credits = [
      work.author ? `Historia: ${escapeHtml(work.author)}` : "",
      work.artist ? `Arte: ${escapeHtml(work.artist)}` : "",
    ].filter(Boolean);
    const creditsHtml = credits.length
      ? `<p class="popular-works-credits">${credits.join("<span aria-hidden=\"true\"> · </span>")}</p>`
      : "";
    const rating = Number(work.rating_avg);
    const ratingCount = Number(work.rating_count);
    const stats = [];
    if (Number.isFinite(rating) && ratingCount > 0) {
      stats.push(`<span class="popular-works-stat popular-works-stat-rating"><span class="icon icon--star" aria-hidden="true"></span><strong>${rating.toFixed(1)}</strong><span>${formatCount(ratingCount)} valoraciones</span></span>`);
    }
    const views = Number(work.views_count);
    if (Number.isFinite(views) && views > 0) {
      stats.push(`<span class="popular-works-stat">${formatCount(views)} lecturas</span>`);
    }
    const bookmarks = Number(work.bookmarks_count);
    if (Number.isFinite(bookmarks) && bookmarks > 0) {
      stats.push(`<span class="popular-works-stat">${formatCount(bookmarks)} en biblioteca</span>`);
    }
    const statsHtml = stats.length
      ? `<div class="popular-works-stats" aria-label="Estadísticas de la obra">${stats.join("")}</div>`
      : "";

    slide.innerHTML = `
      ${backdrop}
      <div class="popular-works-copy">
        <div class="popular-works-meta">
          <span class="popular-works-label">${categoryLabel}</span>
        </div>
        <h2 class="popular-works-title">${escapeHtml(work.title)}</h2>
        ${factsSection}
        ${subtitle}
        ${creditsHtml}
        ${statsHtml}
        <div class="popular-works-actions">
          <a href="${escapeHtml(destination)}" class="btn-solid-accent">
            Ver obra
            <span class="ui-icon popular-works-action-icon icon icon--arrow-right" aria-hidden="true"></span>
          </a>
          <a href="./works.html" class="btn-outline-accent">Explorar catálogo</a>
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
            aria-label="Mostrar ${escapeHtml(categoryLabels[item.category] || "obra destacada")}: ${escapeHtml(item.title)}"
            aria-pressed="${index === activeSlide}"
          ></button>
        `,
      )
      .join("");
  }

  function showSlide(index) {
    activeSlide = (index + slides.length) % slides.length;
    render();
  }

  function startAutoplay() {
    window.clearInterval(autoplayTimer);
    if (slides.length < 2) return;

    autoplayTimer = window.setInterval(
      () => showSlide(activeSlide + 1),
      5500,
    );
  }

  // The dots are rebuilt on each render, so handle their clicks on the stable parent.
  dots.addEventListener("click", (event) => {
    const button = event.target.closest("[data-popular-slide]");
    if (!button) return;

    showSlide(Number(button.dataset.popularSlide));
    startAutoplay();
  });

  bindCarouselGestures(section, {
    ignoreSelector: ".popular-works-dots",
    onSwipe(direction, inputType) {
      showSlide(activeSlide + direction);
      if (inputType === "touch") startAutoplay();
    },
  });

  section.addEventListener("mouseenter", () => window.clearInterval(autoplayTimer));
  section.addEventListener("mouseleave", startAutoplay);
  section.addEventListener("focusin", () => window.clearInterval(autoplayTimer));
  section.addEventListener("focusout", (event) => {
    if (!section.contains(event.relatedTarget)) {
      startAutoplay();
    }
  });

  render();
  startAutoplay();

  return {
    setWorks(works) {
      slides = works;
      activeSlide = 0;
      render();
      startAutoplay();
    },
  };
}
