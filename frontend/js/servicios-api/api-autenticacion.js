// ============================================================================
// ARCHIVO: api-autenticacion.js
// QUÉ HACE: Contiene todas las llamadas HTTP relacionadas con inicio de sesión,
//           registro, cierre de sesión, cuenta activa y recuperación de clave.
// SECCIONES:
//   1. Acceso, registro y sesión actual
//   2. Cierre de sesión y recuperación de contraseña
// ============================================================================

import { apiRequest } from "./cliente-http.js";

// === SECCIÓN 1: ACCESO, REGISTRO Y SESIÓN ACTUAL ===
export function loginUser(credentials) {
  return apiRequest("/auth/login", {
    method: "POST",
    body: JSON.stringify(credentials),
  });
}

export function registerUser(account) {
  return apiRequest("/auth/register", {
    method: "POST",
    body: JSON.stringify(account),
  });
}

export function fetchCurrentUser() {
  return apiRequest("/auth/me");
}

// === SECCIÓN 2: CIERRE DE SESIÓN Y RECUPERACIÓN DE CLAVE ===
export function logoutUser(refreshToken) {
  return apiRequest("/auth/logout", {
    method: "POST",
    body: JSON.stringify({ refresh_token: refreshToken }),
  });
}

export function requestPasswordReset(email) {
  return apiRequest("/auth/password-reset/request", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

export function confirmPasswordReset(token, password) {
  return apiRequest("/auth/password-reset/confirm", {
    method: "POST",
    body: JSON.stringify({ token, password }),
  });
}
