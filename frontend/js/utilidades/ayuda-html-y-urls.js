// ============================================================================
// ARCHIVO: ayuda-html-y-urls.js
// QUÉ HACE: Provee utilidades seguras para escapar texto antes de insertarlo en
//           HTML, validar enlaces HTTP(S) y generar esqueletos de carga.
// SECCIONES:
//   1. Saneamiento de texto y validación de URLs
//   2. Generadores de esqueletos de carga (tarjetas y ranking)
// ============================================================================

// === SECCIÓN 1: SANEAMIENTO DE TEXTO Y VALIDACIÓN DE URLS ===
export function escapeHtml(value = "") {
  return String(value).replaceAll(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[char]);
}

export function safeHttpUrl(value) {
  if (!value || typeof value !== "string") return "";

  const trimmed = value.trim();
  try {
    const parsed = new URL(trimmed, window.location.origin);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.href;
    }
  } catch {
    return "";
  }

  return "";
}

// === SECCIÓN 2: GENERADORES DE ESQUELETOS DE CARGA ===
export function createSkeletonCardsHtml(count = 8) {
  return Array.from({ length: count }, () => `
    <div class="skeleton-card" aria-hidden="true">
      <div class="skeleton-cover">
        <span class="skeleton-cover-badge skeleton-cover-badge-type"></span>
        <span class="skeleton-cover-badge skeleton-cover-badge-rating"></span>
      </div>
      <div class="skeleton-info">
        <span class="skeleton-line"></span>
        <span class="skeleton-chapter">
          <span></span>
          <span></span>
        </span>
      </div>
    </div>
  `).join("");
}

export function createRankingSkeletonHtml(count = 5) {
  return `
    <div class="skeleton-ranking-list" aria-hidden="true">
      ${Array.from({ length: count }, () => `
        <div class="skeleton-ranking-row">
          <div class="skeleton-ranking-thumb"></div>
          <div class="skeleton-ranking-lines">
            <span></span>
            <span></span>
          </div>
        </div>
      `).join("")}
    </div>
  `;
}
