// ============================================================================
// ARCHIVO: api-usuarios.js
// QUÉ HACE: Obtiene perfiles públicos de lectores, actualiza la biografía del
//           usuario actual y sube nuevas imágenes de avatar o portada.
// SECCIONES:
//   1. Consulta pública y actualización de perfil
//   2. Subida de archivos de imagen (avatar y portada)
// ============================================================================

import { apiRequest } from "./cliente-http.js";

// === SECCIÓN 1: CONSULTA PÚBLICA Y ACTUALIZACIÓN ===
export function fetchUserProfile(username) {
  return apiRequest(`/users/${encodeURIComponent(username)}`);
}

export function updateMyProfile(profile) {
  return apiRequest("/users/me", {
    method: "PATCH",
    body: JSON.stringify(profile),
  });
}

// === SECCIÓN 2: SUBIDA DE AVATAR Y PORTADA ===
function uploadMyAsset(file, assetType) {
  const formData = new FormData();
  formData.set("file", file);
  formData.set("asset_type", assetType);

  return apiRequest("/users/me/asset", {
    method: "POST",
    body: formData,
  });
}

export function uploadMyAvatar(file) {
  return uploadMyAsset(file, "avatar");
}

export function uploadMyBanner(file) {
  return uploadMyAsset(file, "banner");
}
