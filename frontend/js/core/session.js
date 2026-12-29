// Mantiene el access token solo en memoria y guarda datos de interfaz no sensibles en localStorage.

import { APP_CONFIG } from "../config.js";

let accessToken = null;
// Elimina tokens guardados por versiones anteriores que los persistían en localStorage.
localStorage.removeItem("lectorkami_access_token");
localStorage.removeItem("lectorkami_refresh_token");

// Tokens de acceso y renovación
export function getToken() {
  return accessToken;
}

// Guarda el access token en memoria.
export function saveToken(token) {
  accessToken = token || null;
}

// Perfil en caché de la sesión
export function getSessionUser() {
  const savedUser = localStorage.getItem(APP_CONFIG.userStorageKey);
  if (!savedUser) return null;

  try {
    return JSON.parse(savedUser);
  } catch {
    localStorage.removeItem(APP_CONFIG.userStorageKey);
    return null;
  }
}

// Guarda datos básicos del usuario en localStorage.
export function saveSessionUser(user) {
  localStorage.setItem(APP_CONFIG.userStorageKey, JSON.stringify(user));
}

// Limpieza de sesión y preferencias
export function clearToken() {
  accessToken = null;
  localStorage.removeItem(APP_CONFIG.userStorageKey);
}

// Indica si hay una sesión activa.
export function hasSession() {
  return Boolean(accessToken || getSessionUser());
}

// Lee el modo de lectura guardado.
export function getReaderModePreference() {
  const mode = localStorage.getItem(APP_CONFIG.readerModeStorageKey) || "standard";
  return ["compact", "standard", "complete", "wide", "webtoon"].includes(mode) ? mode : "standard";
}

// Guarda el modo de lectura.
export function saveReaderModePreference(mode) {
  localStorage.setItem(APP_CONFIG.readerModeStorageKey, mode);
}

// Lee si la barra del lector se oculta sola.
export function getReaderTopbarPreference() {
  const behavior = localStorage.getItem(APP_CONFIG.readerTopbarStorageKey) || "fixed";
  return ["fixed", "auto-hide"].includes(behavior) ? behavior : "fixed";
}

// Guarda la preferencia de barra del lector.
export function saveReaderTopbarPreference(behavior) {
  localStorage.setItem(APP_CONFIG.readerTopbarStorageKey, behavior);
}
