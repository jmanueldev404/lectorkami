import { apiRequest } from "./client.js";

// Loads the public profile, including a fresh URL for the profile image.
export function fetchUserProfile(username) {
  return apiRequest(`/users/${encodeURIComponent(username)}`);
}

// Updates editable profile fields for the signed-in account.
export function updateMyProfile(profile) {
  return apiRequest("/users/me", {
    method: "PATCH",
    body: JSON.stringify(profile),
  });
}

function uploadMyAsset(file, assetType) {
  const formData = new FormData();
  formData.set("file", file);
  formData.set("asset_type", assetType);

  return apiRequest("/users/me/asset", {
    method: "POST",
    body: formData,
  });
}

// Uploads the signed-in account's avatar or profile cover.
export function uploadMyAvatar(file) {
  return uploadMyAsset(file, "avatar");
}

export function uploadMyBanner(file) {
  return uploadMyAsset(file, "banner");
}
