// Utilidades de seguridad: escape HTML contra XSS y validación de URLs HTTP(S).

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
