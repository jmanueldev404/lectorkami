// Consulta el directorio público de equipos de scanlation y el detalle individual de cada equipo por su slug.

import { apiRequest } from "./client.js";

// Listado y detalle de equipos
export function fetchScanGroups({ page = 1, pageSize = 16, q = "", signal } = {}) {
  const params = new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
  });

  if (q.trim()) {
    params.set("q", q.trim());
  }

  return apiRequest(`/scans?${params.toString()}`, { signal });
}

// Obtiene el detalle de un equipo scan.
export function fetchScanGroupBySlug(slug) {
  return apiRequest(`/scans/${encodeURIComponent(slug)}`);
}
