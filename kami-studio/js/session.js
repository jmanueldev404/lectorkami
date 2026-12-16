import { STUDIO_CONFIG } from "./config.js";

export function getToken() {
  return localStorage.getItem(STUDIO_CONFIG.tokenStorageKey);
}

export function saveToken(token) {
  localStorage.setItem(STUDIO_CONFIG.tokenStorageKey, token);
}

export function getRefreshToken() {
  return localStorage.getItem(STUDIO_CONFIG.refreshTokenStorageKey);
}

export function saveRefreshToken(token) {
  localStorage.setItem(STUDIO_CONFIG.refreshTokenStorageKey, token);
}

export function getSessionUser() {
  const value = localStorage.getItem(STUDIO_CONFIG.userStorageKey);
  if (!value) return null;
  try {
    return JSON.parse(value);
  } catch {
    localStorage.removeItem(STUDIO_CONFIG.userStorageKey);
    return null;
  }
}

export function saveSessionUser(user) {
  localStorage.setItem(STUDIO_CONFIG.userStorageKey, JSON.stringify(user));
}

export function clearSession() {
  localStorage.removeItem(STUDIO_CONFIG.tokenStorageKey);
  localStorage.removeItem(STUDIO_CONFIG.refreshTokenStorageKey);
  localStorage.removeItem(STUDIO_CONFIG.userStorageKey);
}
