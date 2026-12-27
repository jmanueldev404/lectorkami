// Centraliza la URL de API y preferencias del navegador.

// Configuración principal
export const APP_CONFIG = Object.freeze({
  apiBaseUrl: "http://192.168.1.39:8000/api/v1",
  userStorageKey: "lectorkami_session_user",
  communityLinks: Object.freeze({
    discord: "https://discord.gg/INVITACION-PENDIENTE",
    instagram: "https://www.instagram.com/lector_kami_pendiente/",
    tiktok: "https://www.tiktok.com/@lector_kami_pendiente",
    email: "lectorkami.support@gmail.com",
  }),
  sidebarStorageKey: "lectorkami_sidebar_collapsed",
  readerModeStorageKey: "lectorkami_reader_mode",
  readerTopbarStorageKey: "lectorkami_reader_topbar",
});
