// Cliente HTTP al backend: token Bearer, timeout y renovación JWT.

import { APP_CONFIG } from "../config.js";
import {
  clearToken,
  getToken,
  hasSession,
  saveToken,
} from "../core/session.js";

const DEFAULT_TIMEOUT_MS = 20_000;
const NON_REFRESHABLE_AUTH_ENDPOINTS = new Set([
  "/auth/login",
  "/auth/register",
  "/auth/refresh",
  "/auth/logout",
  "/auth/password-reset/request",
  "/auth/password-reset/confirm",
]);
let refreshInFlight = null;

// Extracción de errores y control de timeout
function extractErrorMessage(errorData) {
  if (errorData?.error?.message) {
    return errorData.error.message;
  }
  if (typeof errorData?.detail === "string") {
    return errorData.detail;
  }
  if (Array.isArray(errorData?.detail)) {
    const messages = errorData.detail
      .map((item) => item?.msg)
      .filter((msg) => typeof msg === "string" && msg.trim());
    if (messages.length) return messages.join(" ");
  }
  return "No pudimos completar la solicitud. Inténtalo de nuevo.";
}

// Ejecuta fetch con tiempo límite.
async function fetchWithTimeout(url, options = {}) {
  const { timeoutMs = DEFAULT_TIMEOUT_MS, signal: externalSignal, ...fetchOptions } = options;
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener("abort", () => controller.abort(), { once: true });
    }
  }

  try {
    return await fetch(url, { ...fetchOptions, signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

// Renovación automática de token jwt
async function refreshAccessToken() {
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      const response = await fetchWithTimeout(`${APP_CONFIG.apiBaseUrl}/auth/refresh`, {
        method: "POST",
        credentials: "include",
      });

      if (!response.ok) {
        if (response.status === 401 || response.status === 422) {
          clearToken();
          window.dispatchEvent(new CustomEvent("lectorkami:auth-expired"));
        }
        return null;
      }

      const tokens = await response.json();
      saveToken(tokens.access_token);
      return tokens.access_token;
    })().finally(() => {
      refreshInFlight = null;
    });
  }

  return refreshInFlight;
}

// Envía una petición HTTP al backend.
function sendRequest(endpoint, options, token) {
  const headers = new Headers(options.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);

  if (
    options.body &&
    !(options.body instanceof FormData) &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json");
  }

  return fetchWithTimeout(`${APP_CONFIG.apiBaseUrl}${endpoint}`, {
    ...options,
    credentials: "include",
    headers,
  });
}

// Función principal de peticiones a la api
export async function apiRequest(endpoint, options = {}) {
  const cleanEndpoint = endpoint.split("?")[0];
  const isNonRefreshableAuth = NON_REFRESHABLE_AUTH_ENDPOINTS.has(cleanEndpoint);

  // Si hay sesión en caché pero no token en memoria (ej. tras recargar), renueva antes de pedir rutas protegidas.
  let token = getToken();
  if (!token && hasSession() && !isNonRefreshableAuth) {
    token = await refreshAccessToken();
    const isProtectedOnly =
      cleanEndpoint === "/auth/me" ||
      cleanEndpoint.startsWith("/notifications") ||
      cleanEndpoint.startsWith("/users/me");
    if (!token && isProtectedOnly) {
      const error = new Error("Tu sesión expiró. Inicia sesión de nuevo.");
      error.status = 401;
      throw error;
    }
  }

  let response = await sendRequest(endpoint, options, token);

  // Renueva el access token ante 401 en cualquier ruta protegida (incluyendo /auth/me).
  if (response.status === 401 && !isNonRefreshableAuth) {
    const refreshedToken = await refreshAccessToken();
    if (refreshedToken) {
      response = await sendRequest(endpoint, options, refreshedToken);
    }
  }

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    const error = new Error(extractErrorMessage(errorData));
    error.status = response.status;
    throw error;
  }

  if (response.status === 204) {
    return null;
  }

  return response.json();
}
