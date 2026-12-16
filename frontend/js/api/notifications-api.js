// ============================================================================
// ARCHIVO: notifications-api.js
// QUÉ HACE: Gestiona las peticiones HTTP para leer notificaciones, contar las
//           no leídas, marcarlas como leídas o limpiar la bandeja.
// SECCIONES:
//   1. Lectura y conteo de notificaciones
//   2. Acciones de marcado y borrado
// ============================================================================

import { apiRequest } from "./http-client.js";

// === SECCIÓN 1: LECTURA Y CONTEO ===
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

// === SECCIÓN 2: ACCIONES DE MARCADO Y BORRADO ===
export function markNotificationRead(notificationId) {
  return apiRequest(`/notifications/${encodeURIComponent(notificationId)}/read`, {
    method: "PATCH",
  });
}

export function deleteNotification(notificationId) {
  return apiRequest(`/notifications/${encodeURIComponent(notificationId)}`, {
    method: "DELETE",
  });
}

export function markAllNotificationsRead() {
  return apiRequest("/notifications/read-all", { method: "POST" });
}

export function deleteAllNotifications() {
  return apiRequest("/notifications", { method: "DELETE" });
}
