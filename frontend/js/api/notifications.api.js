import { apiRequest } from "./client.js";

export function fetchNotifications({ page = 1, pageSize = 100 } = {}) {
  const params = new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
  });
  return apiRequest(`/notifications?${params.toString()}`);
}

export function fetchUnreadNotificationCount() {
  return apiRequest("/notifications/unread-count");
}

export function markNotificationRead(notificationId) {
  return apiRequest(`/notifications/${encodeURIComponent(notificationId)}/read`, {
    method: "PATCH",
  });
}

export function markAllNotificationsRead() {
  return apiRequest("/notifications/read-all", { method: "POST" });
}

export function deleteAllNotifications() {
  return apiRequest("/notifications", { method: "DELETE" });
}
