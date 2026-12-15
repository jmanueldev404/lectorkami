// ============================================================================
// ARCHIVO: api-ranking.js
// QUÉ HACE: Consulta al backend las listas de clasificación de obras (Top 100)
//           por vistas, valoración, favoritos o tendencia.
// SECCIONES:
//   1. Consulta paginada al ranking de obras
// ============================================================================

import { apiRequest } from "./cliente-http.js";

// === SECCIÓN 1: CONSULTA AL RANKING DE OBRAS ===
export function fetchRankingWorks({
  metric = "views",
  period = "all",
  page = 1,
  pageSize = 100,
} = {}) {
  const params = new URLSearchParams({
    metric,
    period,
    page: String(page),
    page_size: String(pageSize),
  });

  return apiRequest(`/ranking/works?${params.toString()}`);
}
