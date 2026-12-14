# Validadores compartidos para URLs externas y referencias multimedia en esquemas Pydantic.
from urllib.parse import urlsplit


# Valida que la cadena sea una URL HTTP/HTTPS bien formada para enlaces o recursos externos.
def validate_http_url(value: str | None, *, field_label: str = "URL") -> str | None:
    if value is None:
        return None
    cleaned = value.strip()
    if not cleaned:
        return None

    parsed = urlsplit(cleaned)
    if parsed.scheme.lower() not in {"http", "https"} or not parsed.netloc:
        raise ValueError(f"{field_label} debe ser una URL válida que comience con http:// o https://")

    return cleaned
