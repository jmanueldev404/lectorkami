// ============================================================================
// ARCHIVO: api-lectura.js
// QUÉ HACE: Registra y consulta el progreso de lectura de los capítulos para la
//           cuenta autenticada.
// SECCIONES:
//   1. Guardar y consultar progreso de lectura
// ============================================================================

import { apiRequest } from "./cliente-http.js";

// === SECCIÓN 1: GUARDAR Y CONSULTAR PROGRESO ===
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

export function fetchWorkReadProgress(workId) {
  return apiRequest(`/reading/progress/work/${encodeURIComponent(workId)}`);
}
