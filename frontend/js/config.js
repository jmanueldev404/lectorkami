// ============================================================================
// ARCHIVO: config.js
// QUÉ HACE: Centraliza la configuración global del frontend (URL base de la API
//           y claves de almacenamiento local en el navegador).
// SECCIONES:
//   1. Configuración principal exportada (APP_CONFIG)
// ============================================================================

// === SECCIÓN 1: CONFIGURACIÓN PRINCIPAL ===
export const APP_CONFIG = Object.freeze({
  apiBaseUrl: "http://192.168.1.38:8000/api/v1",
  tokenStorageKey: "lectorkami_access_token",
  refreshTokenStorageKey: "lectorkami_refresh_token",
  userStorageKey: "lectorkami_session_user",
  communityLinks: Object.freeze({
    discord: "https://discord.gg/INVITACION-PENDIENTE",
    instagram: "https://www.instagram.com/lector_kami_pendiente/",
    tiktok: "https://www.tiktok.com/@lector_kami_pendiente",
    email: "contacto@lectorkami.example",
  }),
  sidebarStorageKey: "lectorkami_sidebar_collapsed",
  readerModeStorageKey: "lectorkami_reader_mode",
});
