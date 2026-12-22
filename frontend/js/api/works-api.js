// Realiza las consultas al catálogo de historias: búsqueda paginada con filtros, lista de géneros y ficha individual por slug.

import { apiRequest } from "./http-client.js";

// Búsqueda y filtrado del catálogo
export function fetchWorks({
  page = 1,
  pageSize = 16,
  q = "",
  workType = "",
  status = "",
  genre = "",
  sort = "latest",
  signal,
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

  return apiRequest(`/works?${params.toString()}`, { signal });
}

// Géneros y detalle de obra
export function fetchGenres() {
  return apiRequest("/works/genres");
}

export function fetchWorkBySlug(slug) {
  return apiRequest(`/works/${encodeURIComponent(slug)}`);
}
