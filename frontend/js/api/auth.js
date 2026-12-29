// Llamadas HTTP de autenticación, sesión, recuperación de clave y perfil de usuario.

import { apiRequest } from "./client.js";

// Acceso, registro y sesión
export function loginUser(credentials) {
  return apiRequest("/auth/login", {
    method: "POST",
    body: JSON.stringify(credentials),
  });
}

// Registra una nueva cuenta de usuario.
export function registerUser(account) {
  return apiRequest("/auth/register", {
    method: "POST",
    body: JSON.stringify(account),
  });
}

// Obtiene el usuario con sesión activa.
export function fetchCurrentUser() {
  return apiRequest("/auth/me");
}

// Cierra la sesión actual en el backend.
export function logoutUser() {
  return apiRequest("/auth/logout", {
    method: "POST",
  });
}

// Recuperación y verificación
export function requestPasswordReset(email) {
  return apiRequest("/auth/password-reset/request", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

// Confirma el cambio de contraseña con token.
export function confirmPasswordReset(token, password) {
  return apiRequest("/auth/password-reset/confirm", {
    method: "POST",
    body: JSON.stringify({ token, password }),
  });
}

// Solicita el enlace de verificación de correo.
export function requestEmailVerification(email) {
  return apiRequest("/auth/email-verification/request", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

// Confirma el correo con el token recibido.
export function confirmEmailVerification(token) {
  return apiRequest("/auth/email-verification/confirm", {
    method: "POST",
    body: JSON.stringify({ token }),
  });
}

// Perfil y archivos del usuario
export function fetchUserProfile(username) {
  return apiRequest(`/users/${encodeURIComponent(username)}`);
}

// Actualiza los datos editables del perfil.
export function updateMyProfile(profile) {
  return apiRequest("/users/me", {
    method: "PATCH",
    body: JSON.stringify(profile),
  });
}

// Sube una imagen de perfil al backend.
function uploadMyAsset(file, assetType) {
  const formData = new FormData();
  formData.set("file", file);
  formData.set("asset_type", assetType);

  return apiRequest("/users/me/asset", {
    method: "POST",
    body: formData,
  });
}

// Sube la foto de perfil.
export function uploadMyAvatar(file) {
  return uploadMyAsset(file, "avatar");
}

// Sube la imagen de portada del perfil.
export function uploadMyBanner(file) {
  return uploadMyAsset(file, "banner");
}
