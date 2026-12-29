// Coordina la portada (index.html): carrusel, populares y recientes.

import { fetchHomeFeed } from "../api/works.js";
import { loadLayout } from "../layout/loader.js";
import { createPopularWorksCarousel } from "./carousel.js";
import { createRecentWorkCardElement } from "../core/work-card.js";
import { bindCarouselGestures } from "./carousel-gestures.js";
import { appUrl, safeHttpUrl, cloneTemplate, cloneTemplates, getFriendlyErrorMessage } from "../core/helpers.js";
import { getWorkTypeLabel } from "../core/work-labels.js";

// Inicialización del marco
loadLayout();

const featuredCarousel = createPopularWorksCarousel({
  section: document.getElementById("featuredCarousel"),
  slide: document.getElementById("featuredSlide"),
  dots: document.getElementById("featuredDots"),
});

const recentGrid = document.getElementById("recentWorksGrid");
const popularTrack = document.getElementById("popularWorksTrack");
const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
let popularAutoplayTimer = 0;
let popularScrollEndTimer = 0;

// Detiene el avance automático del carrusel popular.
function stopPopularAutoplay() {
  window.clearTimeout(popularAutoplayTimer);
  popularAutoplayTimer = 0;
}

// Pausa temporalmente el avance automático.
function pausePopularAutoplay() {
  stopPopularAutoplay();
  if (popularScrollEndTimer) {
    window.clearTimeout(popularScrollEndTimer);
    popularScrollEndTimer = 0;
  }
  if (popularTrack?.classList.contains("is-autoplaying")) {
    popularTrack.scrollTo({ left: popularTrack.scrollLeft, behavior: "instant" });
  }
  popularTrack?.classList.remove("is-autoplaying");
}

// Desplaza suavemente la pista de populares.
function animatePopularScroll(targetLeft) {
  if (!popularTrack) return;
  if (popularScrollEndTimer) window.clearTimeout(popularScrollEndTimer);
  popularTrack.classList.add("is-autoplaying");
  popularTrack.scrollTo({ left: targetLeft, behavior: "auto" });
  popularScrollEndTimer = window.setTimeout(() => {
    popularTrack.classList.remove("is-autoplaying");
    popularScrollEndTimer = 0;
  }, 1400);
}

// Programa el siguiente avance de populares.
function schedulePopularAutoplay() {
  stopPopularAutoplay();
  if (!popularTrack || reduceMotion || document.hidden || popularTrack.matches(":hover") || popularTrack.contains(document.activeElement) || popularTrack.classList.contains("is-dragging")) return;

  popularAutoplayTimer = window.setTimeout(() => {
    const cards = [...popularTrack.querySelectorAll(".home-popular-card")];
    if (cards.length < 2) return;

    const maxScroll = popularTrack.scrollWidth - popularTrack.clientWidth;
    const currentScroll = popularTrack.scrollLeft;
    const isAtEnd = currentScroll + popularTrack.clientWidth >= popularTrack.scrollWidth - 12;
    const trackLeft = popularTrack.getBoundingClientRect().left;
    const nextCard = cards.find((card) => card.getBoundingClientRect().left - trackLeft > 8);

    if (maxScroll <= 0 || isAtEnd || !nextCard) {
      animatePopularScroll(0);
    } else {
      const nextLeft = currentScroll + nextCard.getBoundingClientRect().left - trackLeft;
      animatePopularScroll(nextLeft);
    }
    schedulePopularAutoplay();
  }, 2500);
}

// Rellena el carrusel de obras populares.
function renderPopularWorks(entries) {
  if (!popularTrack) return;

  const popular = Array.isArray(entries) ? entries.slice(0, 12) : [];
  if (!popular.length) {
    const emptyMessage = document.createElement("p");
    emptyMessage.className = "home-empty-state";
    emptyMessage.textContent = "Aún no hay obras populares hoy.";
    popularTrack.replaceChildren(emptyMessage);
    return;
  }

  const cards = popular.map((entry, index) => {
    const work = entry.work || {};
    const title = work.title || "Obra sin título";
    const slug = encodeURIComponent(work.slug || "");
    const coverUrl = safeHttpUrl(work.cover_url);
    const card = cloneTemplate("templatePopularWork");
    if (!card) return document.createDocumentFragment();

    const rank = entry.rank ?? index + 1;
    card.setAttribute("aria-label", `Puesto ${rank}: ${title}`);
    card.querySelector(".home-popular-rank").textContent = `#${String(rank).padStart(2, "0")}`;
    const link = card.querySelector(".home-popular-title-link");
    link.href = appUrl(`pages/work-detail.html?slug=${slug}`);
    const titleElement = card.querySelector(".home-popular-title");
    titleElement.textContent = title;
    titleElement.title = title;
    card.querySelector("[data-work-type]").textContent = getWorkTypeLabel(work.work_type) || "Obra";

    const genre = card.querySelector("[data-genre]");
    genre.textContent = work.genres?.[0]?.name || "";
    genre.hidden = !genre.textContent;

    const image = card.querySelector("img.home-popular-cover");
    const fallback = card.querySelector(".home-popular-cover-fallback");
    image.hidden = !coverUrl;
    fallback.hidden = Boolean(coverUrl);
    if (coverUrl) {
      image.src = coverUrl;
      image.alt = `Portada de ${title}`;
    }
    return card;
  });
  popularTrack.replaceChildren(...cards);
  schedulePopularAutoplay();
}

if (popularTrack) {
  let dragStartScroll = 0;
  bindCarouselGestures(popularTrack, {
    ignoreSelector: ".home-popular-title-link",
    onDragStart() {
      pausePopularAutoplay();
      dragStartScroll = popularTrack.scrollLeft;
    },
    onDrag(distance) {
      popularTrack.scrollLeft = dragStartScroll - distance;
    },
    onDragEnd() {
      const isAtEnd = popularTrack.scrollLeft + popularTrack.clientWidth >= popularTrack.scrollWidth - 12;
      if (isAtEnd) {
        animatePopularScroll(0);
      } else {
        schedulePopularAutoplay();
      }
    },
  });
  popularTrack.addEventListener("mouseenter", pausePopularAutoplay);
  popularTrack.addEventListener("mouseleave", schedulePopularAutoplay);
  popularTrack.addEventListener("focusin", pausePopularAutoplay);
  popularTrack.addEventListener("focusout", () => window.setTimeout(schedulePopularAutoplay, 0));
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) pausePopularAutoplay();
    else schedulePopularAutoplay();
  });
}

// Carga del feed principal
async function loadHomeFeed() {
  featuredCarousel.setLoading();
  if (popularTrack) {
    popularTrack.replaceChildren(...cloneTemplates("templatePopularWorkSkeleton", 12));
  }
  if (recentGrid) {
    recentGrid.replaceChildren(...cloneTemplates("templateRecentWorkSkeleton", 16));
  }

  try {
    const feed = await fetchHomeFeed();
    featuredCarousel.setWorks(feed.featured_works);
    renderPopularWorks(feed.popular_works);

    if (recentGrid) {
      const latest = Array.isArray(feed.latest_works) ? feed.latest_works.slice(0, 16) : [];
      if (latest.length) {
        recentGrid.replaceChildren(...latest.map(createRecentWorkCardElement));
      } else {
        const empty = document.createElement("p");
        empty.className = "home-empty-state";
        empty.textContent = "Aún no hay actualizaciones recientes.";
        recentGrid.replaceChildren(empty);
      }
    }
  } catch (error) {
    const message = getFriendlyErrorMessage(error);
    if (popularTrack) {
      const empty = document.createElement("p");
      empty.className = "home-empty-state";
      empty.textContent = message;
      popularTrack.replaceChildren(empty);
    }
    if (recentGrid) {
      const empty = document.createElement("p");
      empty.className = "home-empty-state";
      empty.textContent = message;
      recentGrid.replaceChildren(empty);
    }
  }
}

loadHomeFeed();
