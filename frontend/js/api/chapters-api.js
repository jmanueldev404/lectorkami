// Obtiene la lista paginada de capítulos de una historia y las imágenes de un capítulo específico para el lector.

import { apiRequest } from "./http-client.js";

// Listado de capítulos por obra
export function fetchWorkChapters(workId, { page = 1, pageSize = 20, order = "desc" } = {}) {
  const params = new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
    order,
  });

  return apiRequest(`/chapters/work/${workId}?${params.toString()}`);
}

// Detalle y páginas de un capítulo
export function fetchChapter(chapterId) {
  return apiRequest(`/chapters/${encodeURIComponent(chapterId)}`);
}
