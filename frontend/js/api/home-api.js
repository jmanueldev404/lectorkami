// ============================================================================
// ARCHIVO: home-api.js
// QUÉ HACE: Solicita al backend en una sola respuesta el contenido completo de
//           la portada (destacadas, últimas actualizaciones y más populares).
// SECCIONES:
//   1. Consulta del feed principal
// ============================================================================

import { apiRequest } from "./http-client.js";

// === SECCIÓN 1: CONSULTA DEL FEED PRINCIPAL ===
export function fetchHomeFeed() {
  return apiRequest("/home/feed?limit=16");
}
