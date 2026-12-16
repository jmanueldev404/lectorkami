const configuredApiUrl = globalThis.KAMI_STUDIO_CONFIG?.apiBaseUrl;
const apiHost = window.location.hostname || "localhost";

export const STUDIO_CONFIG = Object.freeze({
  apiBaseUrl: (configuredApiUrl || `${window.location.protocol}//${apiHost}:8000/api/v1`).replace(/\/$/, ""),
  tokenStorageKey: "kami_studio_access_token",
  refreshTokenStorageKey: "kami_studio_refresh_token",
  userStorageKey: "kami_studio_session_user",
});
