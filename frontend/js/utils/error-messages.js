// Traduce errores de red, tiempos de espera y fallos de la API a mensajes claros y amigables para la persona lectora.

// Formato amigable de errores
export function getFriendlyErrorMessage(error) {
  if (error?.name === "AbortError") {
    return "La solicitud tardó demasiado. Inténtalo de nuevo.";
  }

  if (error instanceof TypeError) {
    return "No pudimos conectar con el servidor. Verifica tu conexión e inténtalo de nuevo.";
  }

  return error?.message || "Algo salió mal. Inténtalo de nuevo.";
}
