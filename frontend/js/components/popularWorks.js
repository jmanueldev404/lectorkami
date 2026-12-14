import { escapeHtml } from "../utils/dom.js";

// Displays the popular works returned by the backend.
export function renderPopularWorks(container, works) {
  if (!container) return;

  if (!works.length) {
    container.innerHTML =
      '<p class="ranking-empty-state">Sin obras populares aún.</p>';
    return;
  }

  container.innerHTML = `
    <div class="ranking-list">
      ${works
        .map((entry, index) => {
          const work = entry?.work || entry;
          const rank = entry?.rank ?? index + 1;
          return `
            <a
              href="./work.html?slug=${encodeURIComponent(work.slug)}"
              class="ranking-item"
            >
              <span class="ranking-pos">${rank}</span>
              <div class="ranking-item-content">
                <h3 class="ranking-name">${escapeHtml(work.title || "")}</h3>
                <span class="ranking-meta">
                  ${Number(work.views_count || 0).toLocaleString("es-CO")} lecturas
                </span>
              </div>
            </a>
          `;
        })
        .join("")}
    </div>
  `;
}
