// ============================================================================
// ARCHIVO: api-scans.js
// QUÉ HACE: Consulta el directorio público de equipos de scanlation y el
//           detalle individual de cada equipo por su slug.
// SECCIONES:
//   1. Listado y detalle de equipos scanlation
// ============================================================================

import { apiRequest } from "./cliente-http.js";

// === SECCIÓN 1: LISTADO Y DETALLE DE EQUIPOS ===
export function fetchScanGroups({ page = 1, pageSize = 16, q = "" } = {}) {
  const params = new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
  });

  if (q.trim()) {
    params.set("q", q.trim());
  }

  return apiRequest(`/scans?${params.toString()}`);
}

export function fetchScanGroupBySlug(slug) {
  return apiRequest(`/scans/${encodeURIComponent(slug)}`);
}
