// ============================================================================
// ARCHIVO: api-capitulos.js
// QUÉ HACE: Obtiene la lista paginada de capítulos de una historia y las
//           imágenes de un capítulo específico para el lector.
// SECCIONES:
//   1. Listado de capítulos por obra
//   2. Detalle y páginas de un capítulo
// ============================================================================

import { apiRequest } from "./cliente-http.js";

// === SECCIÓN 1: LISTADO DE CAPÍTULOS POR OBRA ===
export function fetchWorkChapters(workId, { page = 1, pageSize = 20, order = "desc" } = {}) {
  const params = new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
    order,
  });

  return apiRequest(`/chapters/work/${workId}?${params.toString()}`);
}

// === SECCIÓN 2: DETALLE Y PÁGINAS DE UN CAPÍTULO ===
export function fetchChapter(chapterId) {
  return apiRequest(`/chapters/${encodeURIComponent(chapterId)}`);
}
