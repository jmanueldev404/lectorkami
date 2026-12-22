// Consulta al backend listas de hasta 30 obras por criterio y periodo.

import { apiRequest } from "./http-client.js";

// Consulta al ranking de obras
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
