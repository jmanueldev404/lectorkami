// Consultas de catálogo, portada, ranking, capítulos y progreso de lectura.

import { apiRequest } from "./client.js";

// Portada y ranking
export function fetchHomeFeed() {
  return apiRequest("/home/feed?limit=16");
}

// Consulta el ranking por periodo.
export function fetchRankingWorks({
  metric = "views",
  period = "all",
  page = 1,
  pageSize = 30,
} = {}) {
  const params = new URLSearchParams({
    metric,
    period,
    page: String(page),
    page_size: String(pageSize),
  });

  return apiRequest(`/ranking/works?${params.toString()}`);
}

// Catálogo, géneros y detalle de obra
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

// Obtiene la lista de géneros disponibles.
export function fetchGenres() {
  return apiRequest("/works/genres");
}

// Carga la ficha de una obra por slug.
export function fetchWorkBySlug(slug) {
  return apiRequest(`/works/${encodeURIComponent(slug)}`);
}

// Capítulos y páginas
export function fetchWorkChapters(workId, { page = 1, pageSize = 20, order = "desc" } = {}) {
  const params = new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
    order,
  });

  return apiRequest(`/chapters/work/${workId}?${params.toString()}`);
}

// Carga un capítulo y sus páginas.
export function fetchChapter(chapterId) {
  return apiRequest(`/chapters/${encodeURIComponent(chapterId)}`);
}

// Progreso de lectura
export function saveReadProgress({ chapterId, lastPageRead = 1, isCompleted = false }) {
  return apiRequest("/reading/progress", {
    method: "PUT",
    body: JSON.stringify({
      chapter_id: Number(chapterId),
      last_page_read: lastPageRead,
      is_completed: isCompleted,
    }),
  });
}

// Consulta el progreso de lectura de una obra.
export function fetchWorkReadProgress(workId) {
  return apiRequest(`/reading/progress/work/${encodeURIComponent(workId)}`);
}
