import { apiRequest } from "./client.js";

// Requests the top-rated works ranked by the backend.
export function fetchTopRatedWorks({ pageSize = 5 } = {}) {
  const params = new URLSearchParams({
    metric: "rating",
    page: "1",
    page_size: String(pageSize),
  });

  return apiRequest(`/ranking/works?${params.toString()}`);
}
