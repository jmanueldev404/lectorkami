// ============================================================================
// ARCHIVO: session-store.js
// QUÉ HACE: Lee, guarda y limpia los tokens de sesión, datos básicos del usuario
//           y preferencias locales del navegador en localStorage.
// SECCIONES:
//   1. Tokens de acceso y renovación (access / refresh)
//   2. Perfil en caché de la sesión actual
//   3. Limpieza completa de sesión y preferencias de interfaz
// ============================================================================

import { APP_CONFIG } from "../config.js";

// === SECCIÓN 1: TOKENS DE ACCESO Y RENOVACIÓN ===
export function getToken() {
  return localStorage.getItem(APP_CONFIG.tokenStorageKey);
}

export function saveToken(token) {
  localStorage.setItem(APP_CONFIG.tokenStorageKey, token);
}

export function getRefreshToken() {
  return localStorage.getItem(APP_CONFIG.refreshTokenStorageKey);
}

export function saveRefreshToken(token) {
  localStorage.setItem(APP_CONFIG.refreshTokenStorageKey, token);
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
  localStorage.removeItem(APP_CONFIG.tokenStorageKey);
  localStorage.removeItem(APP_CONFIG.refreshTokenStorageKey);
  localStorage.removeItem(APP_CONFIG.userStorageKey);
}

export function getReaderModePreference() {
  return localStorage.getItem(APP_CONFIG.readerModeStorageKey) || "standard";
}

export function saveReaderModePreference(mode) {
  localStorage.setItem(APP_CONFIG.readerModeStorageKey, mode);
}
