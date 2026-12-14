import { apiRequest } from "./client.js";

// Requests a page of scanlation groups from the backend.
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

// Requests one scanlation group by its public address.
export function fetchScanGroupBySlug(slug) {
  return apiRequest(`/scans/${encodeURIComponent(slug)}`);
}
