# Valida archivos de imagen subidos (MIME + magic bytes) y construye claves seguras para S3.
from decimal import Decimal, InvalidOperation
from pathlib import PurePosixPath
import re
import struct
import uuid

from fastapi import UploadFile

from app.core.exceptions import BadRequestException

# Formatos MIME de imagen permitidos y sus extensiones asociadas.
ALLOWED_IMAGE_CONTENT_TYPES: dict[str, str] = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/avif": ".avif",
}


# Verifica la cabecera binaria real de la imagen para evitar contenido falsificado por Content-Type.
def _matches_image_magic_bytes(content: bytes, expected_ext: str) -> bool:
    if expected_ext == ".jpg":
        return content.startswith(b"\xff\xd8\xff")
    if expected_ext == ".png":
        return content.startswith(b"\x89PNG\r\n\x1a\n")
    if expected_ext == ".webp":
        return len(content) >= 12 and content[:4] == b"RIFF" and content[8:12] == b"WEBP"
    if expected_ext == ".avif":
        return (
            len(content) >= 12
            and content[4:8] == b"ftyp"
            and content[8:12] in {b"avif", b"avis", b"mif1"}
        )
    return False


# Extrae ancho y alto en píxeles de imágenes PNG, JPEG o WEBP sin dependencias externas.
def extract_image_dimensions(content: bytes, extension: str) -> tuple[int | None, int | None]:
    ext = extension.lower()
    try:
        if ext == ".png" and len(content) >= 24 and content.startswith(b"\x89PNG\r\n\x1a\n"):
            width, height = struct.unpack(">II", content[16:24])
            return (width, height) if width > 0 and height > 0 else (None, None)

        if ext == ".webp" and len(content) >= 30 and content[:4] == b"RIFF" and content[8:12] == b"WEBP":
            chunk = content[12:16]
            if chunk == b"VP8 " and len(content) >= 30:
                width = struct.unpack("<H", content[26:28])[0] & 0x3FFF
                height = struct.unpack("<H", content[28:30])[0] & 0x3FFF
                return (width, height) if width > 0 and height > 0 else (None, None)
            if chunk == b"VP8L" and len(content) >= 25:
                bits = struct.unpack("<I", content[21:25])[0]
                width = (bits & 0x3FFF) + 1
                height = ((bits >> 14) & 0x3FFF) + 1
                return (width, height) if width > 0 and height > 0 else (None, None)
            if chunk == b"VP8X" and len(content) >= 30:
                width = int.from_bytes(content[24:27], "little") + 1
                height = int.from_bytes(content[27:30], "little") + 1
                return (width, height) if width > 0 and height > 0 else (None, None)

        if ext == ".jpg" and content.startswith(b"\xff\xd8"):
            idx = 2
            size = len(content)
            sof_markers = {
                0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7,
                0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF,
            }
            while idx + 3 < size:
                if content[idx] != 0xFF:
                    idx += 1
                    continue
                while idx < size and content[idx] == 0xFF:
                    idx += 1
                if idx >= size:
                    break
                marker = content[idx]
                idx += 1
                if marker in (0xD8, 0xD9, 0x01) or 0xD0 <= marker <= 0xD7:
                    continue
                if idx + 1 >= size:
                    break
                seg_len = struct.unpack(">H", content[idx : idx + 2])[0]
                if seg_len < 2 or idx + seg_len > size:
                    break
                if marker in sof_markers and idx + 7 <= size:
                    height, width = struct.unpack(">HH", content[idx + 3 : idx + 7])
                    return (width, height) if width > 0 and height > 0 else (None, None)
                idx += seg_len
    except (struct.error, IndexError, ValueError):
        return (None, None)

    return (None, None)


# Verifica tipo MIME, tamaño y magic bytes (cuando se proporcionan los bytes reales).
def validate_image_upload(
    content_type: str | None,
    size_bytes: int,
    max_size_mb: int = 10,
    content: bytes | None = None,
) -> str:
    if not content_type or content_type.lower() not in ALLOWED_IMAGE_CONTENT_TYPES:
        raise BadRequestException(
            "Formato de imagen no permitido. Usa JPEG, PNG, WEBP o AVIF"
        )

    max_bytes = max_size_mb * 1024 * 1024
    if size_bytes <= 0:
        raise BadRequestException("El archivo está vacío")
    if size_bytes > max_bytes:
        raise BadRequestException(
            f"La imagen supera el tamaño máximo permitido de {max_size_mb} MB"
        )

    ext = ALLOWED_IMAGE_CONTENT_TYPES[content_type.lower()]
    if content is not None and not _matches_image_magic_bytes(content, ext):
        raise BadRequestException(
            "El archivo no corresponde a una imagen válida del formato declarado"
        )

    return ext


# Lee el archivo hasta un byte por encima del límite para cortar cargas excesivas temprano.
async def read_image_upload(upload: UploadFile, max_size_mb: int = 10) -> bytes:
    # Valida el Content-Type antes de leer bytes de la subida.
    validate_image_upload(upload.content_type, size_bytes=1, max_size_mb=max_size_mb)
    max_bytes = max_size_mb * 1024 * 1024
    # Lee como máximo max_bytes + 1 para detectar archivos que superan el tope sin cargar de más.
    content = await upload.read(max_bytes + 1)
    validate_image_upload(
        upload.content_type,
        len(content),
        max_size_mb=max_size_mb,
        content=content,
    )
    return content


# Limpia caracteres no seguros para evitar traversal o rutas inválidas en claves de objeto.
def _sanitize_segment(segment: str) -> str:
    cleaned = re.sub(r"[^a-zA-Z0-9_-]+", "-", segment).strip("-")
    return cleaned or "file"


# Genera una clave por página con extensión explícita para compatibilidad con listados y CDN.
def build_chapter_page_key(
    work_slug: str,
    chapter_number: str | int | float,
    page_number: int,
    extension: str,
    category: str = "general",
) -> str:
    category_seg = _sanitize_segment(category.lower())
    w_seg = _sanitize_segment(work_slug)
    ext = extension if extension.startswith(".") else f".{extension}"

    # Normaliza el número de capítulo (por ejemplo, 1.50 -> 1.5) y valida que sea positivo.
    try:
        decimal_number = Decimal(str(chapter_number))
        if not decimal_number.is_finite() or decimal_number <= 0:
            raise InvalidOperation
        normalized_number = format(decimal_number.normalize(), "f")
    except InvalidOperation as exc:
        raise BadRequestException("El número de capítulo no es válido") from exc

    chapter_seg = f"cap-{normalized_number}"
    filename = f"page_{page_number}{ext.lower()}"
    return str(PurePosixPath("obra") / category_seg / w_seg / "capitulos" / chapter_seg / filename)


# Genera una clave única con token aleatorio para portadas, banners o avatares.
def build_asset_key(
    folder: str,
    owner_id: str | int,
    extension: str,
) -> str:
    ext = extension if extension.startswith(".") else f".{extension}"
    f_seg = _sanitize_segment(folder)
    o_seg = _sanitize_segment(str(owner_id))
    # Evita colisiones y fuerza invalidación de caché al actualizar un asset.
    token = uuid.uuid4().hex[:12]
    return str(PurePosixPath(f_seg) / o_seg / f"{token}{ext.lower()}")
