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
  try {
    const url = new URL(value.trim(), window.location.origin);
    return ["http:", "https:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}

export function getFriendlyErrorMessage(error) {
  if (error?.name === "AbortError") {
    return "La solicitud tardó demasiado. Inténtalo de nuevo.";
  }
  if (error instanceof TypeError) {
    return "No pudimos conectar con el servidor. Verifica tu conexión e inténtalo de nuevo.";
  }
  if (Array.isArray(error?.detail)) {
    const messages = error.detail
      .map((item) => item?.msg)
      .filter((message) => typeof message === "string" && message.trim());
    if (messages.length) return messages.join(" ");
  }
  return error?.message || "Algo salió mal. Inténtalo de nuevo.";
}
