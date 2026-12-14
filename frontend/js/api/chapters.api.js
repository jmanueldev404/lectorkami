import { apiRequest } from "./client.js";

// Requests a page of chapters that belong to one work.
export function fetchWorkChapters(workId, { page = 1, pageSize = 20 } = {}) {
  const params = new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
    order: "desc",
  });

  return apiRequest(`/chapters/work/${workId}?${params.toString()}`);
}

// Requests one chapter and its page images.
export function fetchChapter(chapterId) {
  return apiRequest(`/chapters/${encodeURIComponent(chapterId)}`);
}
