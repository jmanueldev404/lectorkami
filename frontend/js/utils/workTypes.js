export const WORK_TYPES = Object.freeze([
  { value: "manga", label: "Manga" },
  { value: "manhwa", label: "Manhwa" },
  { value: "manhua", label: "Manhua" },
  { value: "webtoon", label: "Webtoon" },
  { value: "novel", label: "Novela" },
]);

// Converts the API work type into a label shown to readers.
export function getWorkTypeLabel(type = "") {
  const match = WORK_TYPES.find(
    (workType) => workType.value === String(type).toLowerCase(),
  );
  return match?.label || "Obra";
}
