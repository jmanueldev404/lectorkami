// ============================================================================
// ARCHIVO: session-store.js
// QUÉ HACE: Mantiene el access token solo en memoria y guarda datos de interfaz
//           no sensibles en localStorage. El refresh token vive en cookie HttpOnly.
// SECCIONES:
//   1. Tokens de acceso y renovación (access / refresh)
//   2. Perfil en caché de la sesión actual
//   3. Limpieza completa de sesión y preferencias de interfaz
// ============================================================================

import { APP_CONFIG } from "../config.js";

let accessToken = null;
// Elimina tokens guardados por versiones anteriores que los persistían en localStorage.
localStorage.removeItem("lectorkami_access_token");
localStorage.removeItem("lectorkami_refresh_token");

// === SECCIÓN 1: TOKENS DE ACCESO Y RENOVACIÓN ===
export function getToken() {
  return accessToken;
}

export function saveToken(token) {
  accessToken = token || null;
}

// === SECCIÓN 2: PERFIL EN CACHÉ DE LA SESIÓN ===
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

export function saveSessionUser(user) {
  localStorage.setItem(APP_CONFIG.userStorageKey, JSON.stringify(user));
}

// === SECCIÓN 3: LIMPIEZA DE SESIÓN Y PREFERENCIAS ===
export function clearToken() {
  accessToken = null;
  localStorage.removeItem(APP_CONFIG.userStorageKey);
}

export function hasSession() {
  return Boolean(accessToken || getSessionUser());
}

export function getReaderModePreference() {
  return localStorage.getItem(APP_CONFIG.readerModeStorageKey) || "standard";
}

export function saveReaderModePreference(mode) {
  localStorage.setItem(APP_CONFIG.readerModeStorageKey, mode);
}
