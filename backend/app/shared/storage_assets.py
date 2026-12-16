"""Operaciones S3 síncronas para ejecutar fuera del ciclo asíncrono."""

from app.core.config import settings
from app.core.storage import get_storage_client


def upload_storage_object(object_key: str, content: bytes, content_type: str) -> None:
    get_storage_client().put_object(
        Bucket=settings.STORAGE_CONTAINER,
        Key=object_key,
        Body=content,
        ContentType=content_type,
    )


def delete_storage_object(object_key: str) -> None:
    if object_key.startswith(("http://", "https://")):
        return
    get_storage_client().delete_object(
        Bucket=settings.STORAGE_CONTAINER,
        Key=object_key,
    )


def list_storage_objects(prefix: str, max_keys: int) -> list[dict]:
    result = get_storage_client().list_objects_v2(
        Bucket=settings.STORAGE_CONTAINER,
        Prefix=prefix,
        MaxKeys=max_keys,
    )
    return result.get("Contents", [])
