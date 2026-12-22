// Solicita en una respuesta las obras destacadas, las 12 más populares de hoy y las últimas actualizaciones de la portada.

import { apiRequest } from "./http-client.js";

// Consulta del feed principal
export function fetchHomeFeed() {
  return apiRequest("/home/feed?limit=16");
}
