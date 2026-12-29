// Traduce tipos de obra, estados y demografías del backend.

// Catálogos de etiquetas constantes
export const WORK_TYPES = Object.freeze([
  { value: "manga", label: "Manga" },
  { value: "manhwa", label: "Manhwa" },
  { value: "manhua", label: "Manhua" },
  { value: "webtoon", label: "Webtoon" },
  { value: "novel", label: "Novela" },
]);

export const WORK_STATUS_LABELS = Object.freeze({
  ongoing: "En publicación",
  completed: "Finalizada",
  hiatus: "En pausa",
  cancelled: "Cancelada",
});

export const DEMOGRAPHIC_LABELS = Object.freeze({
  shonen: "Shōnen",
  shojo: "Shōjo",
  seinen: "Seinen",
  josei: "Josei",
  kodomo: "Kodomo",
});

// Funciones auxiliares de traducción
export function getWorkTypeLabel(type = "") {
  const match = WORK_TYPES.find(
    (workType) => workType.value === String(type).toLowerCase(),
  );
  return match?.label || "Obra";
}

// Traduce el estado de publicación.
export function getWorkStatusLabel(status = "") {
  return WORK_STATUS_LABELS[String(status).toLowerCase()] || status || "";
}

// Traduce la demografía de una obra.
export function getDemographicLabel(demographic = "") {
  return DEMOGRAPHIC_LABELS[String(demographic).toLowerCase()] || "";
}
