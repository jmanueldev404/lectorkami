// Gives people a simple message when a page cannot complete their request.
export function getFriendlyErrorMessage(error) {
  if (error?.name === "AbortError") {
    return "La solicitud tardó demasiado. Inténtalo de nuevo.";
  }

  if (error instanceof TypeError) {
    return "No pudimos conectar con el sitio. Inténtalo de nuevo.";
  }

  return error?.message || "Algo salió mal. Inténtalo de nuevo.";
}
