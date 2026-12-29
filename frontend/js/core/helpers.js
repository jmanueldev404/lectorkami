// Utilidades compartidas: rutas, URLs seguras, plantillas DOM, formatos y errores.

const FRONTEND_ROOT_URL = new URL("../../", import.meta.url);

// Rutas y validación de URLs
export function appUrl(relativePath = "") {
  return new URL(relativePath.replace(/^\.\//, ""), FRONTEND_ROOT_URL).href;
}

// Valida y devuelve una URL HTTP(S) segura.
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

// Clonado de <template> declarados en HTML
export function cloneTemplate(templateId) {
  const template = document.getElementById(templateId);
  if (!template) return null;
  if (template.content.childElementCount > 1) {
    return template.content.cloneNode(true);
  }
  const content = template.content.firstElementChild;
  return content ? content.cloneNode(true) : null;
}

// Clona una plantilla HTML varias veces.
export function cloneTemplates(templateId, count) {
  return Array.from({ length: Math.max(0, count) }, () => cloneTemplate(templateId)).filter(Boolean);
}

// Formato de capítulos y fechas relativas
export function formatChapterNumber(value) {
  return String(value ?? "").replace(/(\.\d*?[1-9])0+$/, "$1").replace(/\.0+$/, "");
}

// Formatea una fecha como tiempo relativo.
export function formatRelativeUpdate(isoDate) {
  if (!isoDate) return "";
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "";

  const diffMinutes = Math.max(1, Math.floor((Date.now() - date.getTime()) / 60_000));
  if (diffMinutes < 60) return `Hace ${diffMinutes}m`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `Hace ${diffHours}h`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `Hace ${diffDays}d`;

  return date.toLocaleDateString("es-CO", {
    day: "numeric",
    month: "short",
    timeZone: "America/Bogota",
  });
}

// Mensajes amigables de error
export function getFriendlyErrorMessage(error) {
  if (error?.name === "AbortError") {
    return "La solicitud tardó demasiado. Inténtalo de nuevo.";
  }

  if (error instanceof TypeError && /fetch|network|failed to load/i.test(error.message)) {
    return "No pudimos conectar con el servidor. Verifica tu conexión e inténtalo de nuevo.";
  }

  return error?.message || "Algo salió mal. Inténtalo de nuevo.";
}
