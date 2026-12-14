import { APP_CONFIG } from "../config.js";

// Reads and updates the authentication token in browser local storage.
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

export function clearToken() {
  localStorage.removeItem(APP_CONFIG.tokenStorageKey);
  localStorage.removeItem(APP_CONFIG.refreshTokenStorageKey);
  localStorage.removeItem(APP_CONFIG.userStorageKey);
}
