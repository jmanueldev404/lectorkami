// Peticiones HTTP de notificaciones: listar, leer y limpiar.

import { apiRequest } from "./client.js";

// Lectura y conteo
export function fetchNotifications({ page = 1, pageSize = 100 } = {}) {
  const params = new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
  });
  return apiRequest(`/notifications?${params.toString()}`);
}

// Cuenta las notificaciones sin leer.
export function fetchUnreadNotificationCount() {
  return apiRequest("/notifications/unread-count");
}

// Acciones de marcado y borrado
export function markNotificationRead(notificationId) {
  return apiRequest(`/notifications/${encodeURIComponent(notificationId)}/read`, {
    method: "PATCH",
  });
}

// Elimina una notificación por ID.
export function deleteNotification(notificationId) {
  return apiRequest(`/notifications/${encodeURIComponent(notificationId)}`, {
    method: "DELETE",
  });
}

// Marca todas las notificaciones como leídas.
export function markAllNotificationsRead() {
  return apiRequest("/notifications/read-all", { method: "POST" });
}

// Vacía la bandeja de notificaciones.
export function deleteAllNotifications() {
  return apiRequest("/notifications", { method: "DELETE" });
}
