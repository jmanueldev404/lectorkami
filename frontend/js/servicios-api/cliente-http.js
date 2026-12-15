// ============================================================================
// ARCHIVO: cliente-http.js
// QUÉ HACE: Gestiona todas las peticiones HTTP al backend FastAPI: agrega el
//           token Bearer, aplica tiempo límite (timeout), extrae errores y
//           renueva automáticamente el token JWT cuando expira.
// SECCIONES:
//   1. Extracción de mensajes de error y control de tiempo límite
//   2. Renovación automática de token de acceso
//   3. Función principal apiRequest exportada
// ============================================================================

import { APP_CONFIG } from "../config.js";
import {
  clearToken,
  getRefreshToken,
  getToken,
  saveRefreshToken,
  saveToken,
} from "../almacenamiento/sesion-local.js";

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

// === SECCIÓN 1: EXTRACCIÓN DE ERRORES Y CONTROL DE TIMEOUT ===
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

// === SECCIÓN 2: RENOVACIÓN AUTOMÁTICA DE TOKEN JWT ===
async function refreshAccessToken() {
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      const refreshToken = getRefreshToken();
      if (!refreshToken) {
        clearToken();
        window.dispatchEvent(new CustomEvent("lectorkami:auth-expired"));
        return null;
      }

      const response = await fetchWithTimeout(`${APP_CONFIG.apiBaseUrl}/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: refreshToken }),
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
      saveRefreshToken(tokens.refresh_token);
      return tokens.access_token;
    })().finally(() => {
      refreshInFlight = null;
    });
  }

  return refreshInFlight;
}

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
    headers,
  });
}

// === SECCIÓN 3: FUNCIÓN PRINCIPAL DE PETICIONES A LA API ===
export async function apiRequest(endpoint, options = {}) {
  const token = getToken();
  let response = await sendRequest(endpoint, options, token);

  const cleanEndpoint = endpoint.split("?")[0];
  const isNonRefreshableAuth = NON_REFRESHABLE_AUTH_ENDPOINTS.has(cleanEndpoint);

  // Renueva el access token ante 401 en cualquier ruta protegida (incluyendo /auth/me).
  if (response.status === 401 && !isNonRefreshableAuth && (token || getRefreshToken())) {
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
