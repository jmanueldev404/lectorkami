import { fetchHomeFeed } from "../api/home.api.js";
import { initPageShell } from "../components/pageShell.js";
import { createPopularWorksCarousel } from "../components/popularWorksCarousel.js";
import { renderPopularWorks } from "../components/popularWorks.js";
import { createRecentUpdatesCarousel } from "../components/recentUpdatesCarousel.js";
import { getFriendlyErrorMessage } from "../utils/errors.js";

// The page controller fetches backend data and fills homepage sections.
initPageShell();

const popularWorksCarousel = createPopularWorksCarousel({
  section: document.getElementById("popularWorksCarousel"),
  slide: document.getElementById("popularWorksSlide"),
  dots: document.getElementById("popularWorksDots"),
});
const recentUpdatesCarousel = createRecentUpdatesCarousel({
  track: document.getElementById("worksContainer"),
});
const rankingContainer = document.getElementById("rankingContainer");

// Loads every homepage section from the single home feed response.
async function loadHomeFeed() {
  recentUpdatesCarousel.setLoading();

  try {
    const feed = await fetchHomeFeed();
    popularWorksCarousel.setWorks(feed.featured_works);
    recentUpdatesCarousel.setWorks(feed.latest_works);
    renderPopularWorks(rankingContainer, feed.popular_works);
  } catch (error) {
    const message = getFriendlyErrorMessage(error);
    recentUpdatesCarousel.setMessage(message);
    if (rankingContainer) {
      const empty = document.createElement("p");
      empty.className = "ranking-empty-state";
      empty.textContent = message;
      rankingContainer.replaceChildren(empty);
    }
  }
}

loadHomeFeed();
