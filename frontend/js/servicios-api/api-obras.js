// ============================================================================
// ARCHIVO: api-obras.js
// QUÉ HACE: Realiza las consultas al catálogo de historias: búsqueda paginada
//           con filtros, lista de géneros y ficha individual por slug.
// SECCIONES:
//   1. Búsqueda y filtrado del catálogo
//   2. Géneros y detalle de una obra
// ============================================================================

import { apiRequest } from "./cliente-http.js";

// === SECCIÓN 1: BÚSQUEDA Y FILTRADO DEL CATÁLOGO ===
export function fetchWorks({
  page = 1,
  pageSize = 16,
  q = "",
  workType = "",
  status = "",
  genre = "",
  sort = "latest",
} = {}) {
  const params = new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
    sort,
  });

  if (q.trim()) params.set("q", q.trim());
  if (workType) params.set("work_type", workType);
  if (status) params.set("status", status);
  if (genre) params.set("genre", genre);

  return apiRequest(`/works?${params.toString()}`);
}

// === SECCIÓN 2: GÉNEROS Y DETALLE DE OBRA ===
export function fetchGenres() {
  return apiRequest("/works/genres");
}

export function fetchWorkBySlug(slug) {
  return apiRequest(`/works/${encodeURIComponent(slug)}`);
}
