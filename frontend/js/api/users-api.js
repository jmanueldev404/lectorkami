// Obtiene perfiles públicos de lectores, actualiza la biografía del usuario actual y sube nuevas imágenes de avatar o portada.

import { apiRequest } from "./http-client.js";

// Consulta pública y actualización
export function fetchUserProfile(username) {
  return apiRequest(`/users/${encodeURIComponent(username)}`);
}

export function updateMyProfile(profile) {
  return apiRequest("/users/me", {
    method: "PATCH",
    body: JSON.stringify(profile),
  });
}

// Subida de avatar y portada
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
