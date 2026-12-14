// Escapes API text before it is inserted into HTML.
export function escapeHtml(value = "") {
  return String(value).replaceAll(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[char]);
}

// Validates that an external or presigned URL uses an explicit HTTP(S) protocol.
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

// Shows placeholder cards while the page waits for API data.
export function createSkeletonCardsHtml(count = 8) {
  return Array.from({ length: count }, () => `
    <div class="skeleton-card" aria-hidden="true">
      <div class="skeleton-cover">
        <span class="skeleton-cover-badge skeleton-cover-badge-type"></span>
        <span class="skeleton-cover-badge skeleton-cover-badge-rating"></span>
      </div>
      <div class="skeleton-info">
        <span class="skeleton-line skeleton-title"></span>
        <span class="skeleton-chapter">
          <span></span>
          <span></span>
        </span>
      </div>
    </div>
  `).join("");
}
