# Convierte referencias de objetos almacenados en URLs listas para consumir desde la API.
from urllib.parse import unquote, urlsplit

from app.core.config import settings
from app.core.storage import get_azure_storage_client, get_storage_client

# Tiempo de validez (en segundos) de las URLs firmadas generadas para lectura (1 hora).
PRESIGNED_URL_TTL_SECONDS = 60 * 60


# Extrae la clave limpia del objeto en S3 tanto si llega una clave directa como una URL del mismo endpoint.
def _storage_object_key(value: str) -> str | None:
    key = value.strip().lstrip("/")

    # Si el valor ya es una URL HTTP/HTTPS, verifica que pertenezca al endpoint S3 configurado.
    if key.startswith(("http://", "https://")):
        parsed = urlsplit(key)
        if settings.STORAGE_PROVIDER == "azure":
            endpoint = urlsplit(
                settings.AZURE_STORAGE_ENDPOINT
                or f"https://{settings.AZURE_STORAGE_ACCOUNT_NAME}.blob.core.windows.net"
            )
            if parsed.netloc.lower() != endpoint.netloc.lower():
                return None
            path_parts = [unquote(part) for part in parsed.path.split("/") if part]
            container = settings.STORAGE_CONTAINER.strip("/")
            if path_parts and path_parts[0] == container:
                path_parts = path_parts[1:]
            return "/".join(path_parts) or None

        endpoint = urlsplit(settings.STORAGE_ENDPOINT)
        # Si apunta a otro host externo (por ejemplo, una URL externa ya pública), se devuelve None para conservarla.
        if parsed.netloc.lower() != endpoint.netloc.lower():
            return None

        # Decodifica segmentos de la ruta y elimina el nombre del bucket si viene en path-style.
        path_parts = [unquote(part) for part in parsed.path.split("/") if part]
        bucket = settings.STORAGE_CONTAINER.strip("/")
        if path_parts and path_parts[0] == bucket:
            path_parts = path_parts[1:]
        key = "/".join(path_parts)
    else:
        # Si viene como clave relativa con el prefijo del bucket, lo retira para evitar duplicarlo.
        bucket_prefix = f"{settings.STORAGE_CONTAINER.strip('/')}/"
        if key.startswith(bucket_prefix):
            key = key[len(bucket_prefix) :]

    return key or None


# Devuelve una URL prefirmada para objetos del bucket propio o conserva URLs externas intactas.
def build_storage_url(object_key: str | None) -> str | None:
    if not object_key:
        return None

    key = _storage_object_key(object_key)
    # Si no corresponde al storage propio (es una URL externa), se retorna tal cual.
    if key is None:
        return object_key

    # Genera una URL temporal firmada para leer el objeto sin exponer credenciales ni hacer público el bucket.
    if settings.STORAGE_PROVIDER == "azure":
        from datetime import timedelta

        from azure.storage.blob import BlobSasPermissions, generate_blob_sas

        account_name = settings.AZURE_STORAGE_ACCOUNT_NAME
        account_key = settings.AZURE_STORAGE_ACCOUNT_KEY
        if not account_name or not account_key:
            raise RuntimeError(
                "Configura AZURE_STORAGE_ACCOUNT_NAME y AZURE_STORAGE_ACCOUNT_KEY para generar enlaces de Azure."
            )
        blob_client = get_azure_storage_client().get_blob_client(
            container=settings.STORAGE_CONTAINER,
            blob=key,
        )
        sas_token = generate_blob_sas(
            account_name=account_name,
            container_name=settings.STORAGE_CONTAINER,
            blob_name=key,
            account_key=account_key,
            permission=BlobSasPermissions(read=True),
            expiry=timedelta(seconds=PRESIGNED_URL_TTL_SECONDS),
        )
        return f"{blob_client.url}?{sas_token}"

    return get_storage_client().generate_presigned_url(
        "get_object",
        Params={"Bucket": settings.STORAGE_CONTAINER, "Key": key},
        ExpiresIn=PRESIGNED_URL_TTL_SECONDS,
    )
