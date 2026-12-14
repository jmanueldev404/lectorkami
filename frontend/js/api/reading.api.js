import { apiRequest } from "./client.js";

// Saves or updates the authenticated user's reading progress for one chapter.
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

// Fetches the authenticated user's reading progress for a work.
export function fetchWorkReadProgress(workId) {
  return apiRequest(`/reading/progress/work/${encodeURIComponent(workId)}`);
}
