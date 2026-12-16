import { STUDIO_CONFIG } from "./config.js";
import {
  clearSession,
  getRefreshToken,
  getToken,
  saveRefreshToken,
  saveToken,
} from "./session.js";

const TIMEOUT_MS = 20_000;
const NO_REFRESH = new Set([
  "/auth/login",
  "/auth/register",
  "/auth/refresh",
  "/auth/logout",
  "/auth/password-reset/request",
  "/auth/password-reset/confirm",
]);
let refreshInFlight = null;

async function requestWithTimeout(url, options = {}) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

async function refreshAccessToken() {
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      const refreshToken = getRefreshToken();
      if (!refreshToken) {
        clearSession();
        window.dispatchEvent(new CustomEvent("kami-studio:auth-expired"));
        return null;
      }
      const response = await requestWithTimeout(`${STUDIO_CONFIG.apiBaseUrl}/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: refreshToken }),
      });
      if (!response.ok) {
        if ([401, 422].includes(response.status)) {
          clearSession();
          window.dispatchEvent(new CustomEvent("kami-studio:auth-expired"));
        }
        return null;
      }
      const tokens = await response.json();
      saveToken(tokens.access_token);
      saveRefreshToken(tokens.refresh_token);
      return tokens.access_token;
    })().finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
}

async function sendRequest(endpoint, options, token) {
  const headers = new Headers(options.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (options.body && !(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  return requestWithTimeout(`${STUDIO_CONFIG.apiBaseUrl}${endpoint}`, { ...options, headers });
}

export async function apiRequest(endpoint, options = {}) {
  const token = getToken();
  let response = await sendRequest(endpoint, options, token);
  const cleanEndpoint = endpoint.split("?")[0];
  if (response.status === 401 && !NO_REFRESH.has(cleanEndpoint) && (token || getRefreshToken())) {
    const nextToken = await refreshAccessToken();
    if (nextToken) response = await sendRequest(endpoint, options, nextToken);
  }
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    const detail = Array.isArray(data?.detail)
      ? data.detail
          .map((item) => item?.msg)
          .filter((message) => typeof message === "string" && message.trim())
          .join(" ")
      : data?.detail;
    const error = new Error(
      data?.error?.message || detail || "No pudimos completar la solicitud. Inténtalo de nuevo.",
    );
    error.status = response.status;
    throw error;
  }
  return response.status === 204 ? null : response.json();
}

export function logoutUser(refreshToken) {
  return apiRequest("/auth/logout", {
    method: "POST",
    body: JSON.stringify({ refresh_token: refreshToken }),
  });
}
