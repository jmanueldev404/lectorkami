// Coordina la portada (index.html): carrusel, populares y recientes.

import { fetchHomeFeed } from "../api/home-api.js";
import { initPageShell } from "../components/app-shell.js";
import { createPopularWorksCarousel } from "../components/featured-carousel.js";
import { createRecentWorkCardHtml } from "../components/work-card.js";
import { bindCarouselGestures } from "../utils/carousel-gestures.js";
import { escapeHtml, safeHttpUrl } from "../utils/html-url-helpers.js";
import { getFriendlyErrorMessage } from "../utils/error-messages.js";
import { getWorkTypeLabel } from "../utils/work-labels.js";

// Inicialización del marco
initPageShell();

const popularWorksCarousel = createPopularWorksCarousel({
  section: document.getElementById("popularWorksCarousel"),
  slide: document.getElementById("popularWorksSlide"),
  dots: document.getElementById("popularWorksDots"),
});

const recentGrid = document.getElementById("worksContainer");
const popularTrack = document.getElementById("popularWorksTrack");
const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
let popularAutoplayTimer = 0;
let popularScrollFrame = 0;

function stopPopularAutoplay() {
  window.clearTimeout(popularAutoplayTimer);
  popularAutoplayTimer = 0;
}

function pausePopularAutoplay() {
  stopPopularAutoplay();
  if (popularScrollFrame) {
    window.cancelAnimationFrame(popularScrollFrame);
    popularScrollFrame = 0;
  }
  popularTrack?.classList.remove("is-autoplaying");
}

function animatePopularScroll(targetLeft) {
  if (!popularTrack) return;
  if (popularScrollFrame) window.cancelAnimationFrame(popularScrollFrame);

  const startLeft = popularTrack.scrollLeft;
  const distance = targetLeft - startLeft;
  const duration = Math.min(1300, Math.max(750, Math.abs(distance) * 0.85));
  let startTime = 0;
  popularTrack.classList.add("is-autoplaying");

  function frame(now) {
    if (!startTime) startTime = now;
    const progress = Math.min((now - startTime) / duration, 1);
    const eased = -(Math.cos(Math.PI * progress) - 1) / 2;
    popularTrack.scrollLeft = startLeft + distance * eased;

    if (progress < 1) {
      popularScrollFrame = window.requestAnimationFrame(frame);
    } else {
      popularTrack.scrollLeft = targetLeft;
      popularTrack.classList.remove("is-autoplaying");
      popularScrollFrame = 0;
    }
  }

  popularScrollFrame = window.requestAnimationFrame(frame);
}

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

function renderPopularWorks(entries) {
  if (!popularTrack) return;

  const popular = Array.isArray(entries) ? entries.slice(0, 12) : [];
  if (!popular.length) {
    popularTrack.innerHTML = '<p class="home-empty-state">Aún no hay obras populares hoy.</p>';
    return;
  }

  popularTrack.innerHTML = popular.map((entry, index) => {
    const work = entry.work || {};
    const title = escapeHtml(work.title || "Obra sin título");
    const slug = encodeURIComponent(work.slug || "");
    const coverUrl = safeHttpUrl(work.cover_url);
    const workType = escapeHtml(getWorkTypeLabel(work.work_type) || "Obra");
    const genre = escapeHtml(work.genres?.[0]?.name || "");
    const cover = coverUrl
      ? `<img class="home-popular-cover" src="${escapeHtml(coverUrl)}" alt="Portada de ${title}" loading="lazy" decoding="async" />`
      : '<span class="home-popular-cover-fallback" aria-hidden="true"><span class="icon icon--catalog"></span></span>';

    return `
      <article class="home-popular-card" role="listitem" aria-label="Puesto ${entry.rank ?? index + 1}: ${title}">
        ${cover}
        <span class="home-popular-rank">#${String(entry.rank ?? index + 1).padStart(2, "0")}</span>
        <span class="home-popular-copy">
          <a href="./work-detail.html?slug=${slug}" class="home-popular-title-link">
            <strong class="home-popular-title" title="${title}">${title}</strong>
          </a>
          <span class="home-popular-meta"><span>${workType}</span>${genre ? `<span>${genre}</span>` : ""}</span>
        </span>
      </article>
    `;
  }).join("");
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

function createRecentSkeletons(count) {
  return Array.from({ length: count }, () => `
    <div class="recent-work-skeleton" aria-hidden="true">
      <div class="recent-skeleton-media">
        <span class="recent-skeleton-cover"></span>
        <span class="recent-skeleton-cutout"><span class="recent-skeleton-pill"></span></span>
      </div>
      <span class="recent-skeleton-line"></span>
    </div>
  `).join("");
}

// Carga del feed principal
async function loadHomeFeed() {
  popularWorksCarousel.setLoading();
  if (popularTrack) {
    popularTrack.innerHTML = Array.from({ length: 12 }, () => '<span class="home-popular-card-skeleton" aria-hidden="true"></span>').join("");
  }
  if (recentGrid) {
    recentGrid.innerHTML = createRecentSkeletons(16);
  }

  try {
    const feed = await fetchHomeFeed();
    popularWorksCarousel.setWorks(feed.featured_works);
    renderPopularWorks(feed.popular_works);

    if (recentGrid) {
      const latest = Array.isArray(feed.latest_works) ? feed.latest_works.slice(0, 16) : [];
      recentGrid.innerHTML = latest.length
        ? latest.map(createRecentWorkCardHtml).join("")
        : '<p class="home-empty-state">Aún no hay actualizaciones recientes.</p>';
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
