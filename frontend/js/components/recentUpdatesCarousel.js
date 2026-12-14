import { createWorkCardHtml } from "./workCard.js";
import { createSkeletonCardsHtml } from "../utils/dom.js";
import { bindCarouselGestures } from "../utils/carouselGestures.js";

const MAX_RECENT_UPDATES = 12;

export function createRecentUpdatesCarousel({ track }) {
  if (!track) {
    return {
      setLoading() {},
      setMessage() {},
      setWorks() {},
    };
  }

  let initialScrollLeft = 0;

  function getPageStep() {
    const firstCard = track.firstElementChild;
    if (!firstCard) return 0;

    const nextCard = firstCard.nextElementSibling;
    const cardStep = nextCard
      ? nextCard.getBoundingClientRect().left -
        firstCard.getBoundingClientRect().left
      : firstCard.getBoundingClientRect().width;

    if (!cardStep) return 0;

    const visibleCards = Math.max(
      1,
      Math.min(
        track.children.length,
        Math.round(track.clientWidth / cardStep),
      ),
    );
    return visibleCards * cardStep;
  }

  function moveByVisiblePage(direction) {
    const maxScrollLeft = Math.max(0, track.scrollWidth - track.clientWidth);
    if (!maxScrollLeft) return;

    const pageStep = getPageStep();
    if (!pageStep) return;

    let target = initialScrollLeft;
    if (direction > 0) {
      target =
        initialScrollLeft >= maxScrollLeft - 1
          ? 0
          : Math.min(maxScrollLeft, initialScrollLeft + pageStep);
    } else if (direction < 0) {
      target = Math.max(0, initialScrollLeft - pageStep);
    }

    track.scrollTo({ left: target, behavior: "smooth" });
  }

  function render(content) {
    track.innerHTML = content;
    track.scrollLeft = 0;
  }

  bindCarouselGestures(track, {
    onDragStart() {
      initialScrollLeft = track.scrollLeft;
    },
    onDrag(distance) {
      track.scrollLeft = initialScrollLeft - distance;
    },
    onDragEnd: moveByVisiblePage,
  });

  track.addEventListener("keydown", (event) => {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      initialScrollLeft = track.scrollLeft;
      moveByVisiblePage(1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      initialScrollLeft = track.scrollLeft;
      moveByVisiblePage(-1);
    }
  });

  return {
    setLoading() {
      render(createSkeletonCardsHtml(MAX_RECENT_UPDATES));
    },
    setMessage(message) {
      const paragraph = document.createElement("p");
      paragraph.className = "home-empty-state";
      paragraph.textContent = message;
      track.replaceChildren(paragraph);
      track.scrollLeft = 0;
    },
    setWorks(works) {
      if (!works.length) {
        render('<p class="home-empty-state">Sin actualizaciones recientes.</p>');
        return;
      }

      render(works.slice(0, MAX_RECENT_UPDATES).map(createWorkCardHtml).join(""));
    },
  };
}
