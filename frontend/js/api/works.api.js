import { apiRequest } from "./client.js";

// Builds the catalog query and asks the backend for matching works.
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

// Requests all available genres for catalog filtering.
export function fetchGenres() {
  return apiRequest("/works/genres");
}

// Requests one work by its public address.
export function fetchWorkBySlug(slug) {
  return apiRequest(`/works/${encodeURIComponent(slug)}`);
}
