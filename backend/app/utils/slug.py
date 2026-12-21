# Normaliza texto y genera slugs legibles y únicos para URLs.
import re
import secrets
import unicodedata


# Convierte un texto arbitrario en un slug en minúsculas, sin acentos y apto para URLs.
def slugify(value: str, max_length: int = 120) -> str:
    # Descompone caracteres acentuados (NFKD) para descartar tildes y diacríticos al pasar a ASCII.
    normalized = unicodedata.normalize("NFKD", value)
    ascii_only = normalized.encode("ascii", "ignore").decode("ascii")
    lowered = ascii_only.lower()

    # Reemplaza cualquier secuencia de caracteres no alfanuméricos por un único guion.
    cleaned = re.sub(r"[^a-z0-9]+", "-", lowered).strip("-")
    cleaned = re.sub(r"-{2,}", "-", cleaned)

    # Usa un valor de respaldo si el texto original no contenía caracteres ASCII válidos.
    if not cleaned:
        cleaned = "item"

    # Recorta al límite máximo respetando que no quede un guion colgante al final.
    return cleaned[:max_length].rstrip("-")


# Genera un slug agregando un sufijo hexadecimal corto para reducir colisiones en BD.
def build_unique_slug(value: str, max_length: int = 120, suffix_len: int = 5) -> str:
    # Genera bytes aleatorios criptográficos y recorta al largo exacto del sufijo.
    suffix = secrets.token_hex(max(1, (suffix_len + 1) // 2))[:suffix_len]
    # Reserva espacio para el guion separador y el sufijo dentro de max_length.
    base_max = max(1, max_length - len(suffix) - 1)
    base = slugify(value, max_length=base_max)
    return f"{base}-{suffix}"
