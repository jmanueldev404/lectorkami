"""Operaciones síncronas de almacenamiento para ejecutar fuera del ciclo asíncrono."""

from collections.abc import Iterable
from itertools import islice
import logging

import anyio

from app.core.config import settings
from app.core.storage import get_azure_storage_client, get_storage_client

logger = logging.getLogger(__name__)


def upload_storage_object(object_key: str, content: bytes, content_type: str) -> None:
    if settings.STORAGE_PROVIDER == "azure":
        from azure.storage.blob import ContentSettings

        get_azure_storage_client().get_container_client(settings.STORAGE_CONTAINER).upload_blob(
            name=object_key,
            data=content,
            overwrite=True,
            content_settings=ContentSettings(content_type=content_type),
        )
        return

    get_storage_client().put_object(
        Bucket=settings.STORAGE_CONTAINER,
        Key=object_key,
        Body=content,
        ContentType=content_type,
    )


def delete_storage_object(object_key: str) -> None:
    if object_key.startswith(("http://", "https://")):
        return
    if settings.STORAGE_PROVIDER == "azure":
        from azure.core.exceptions import ResourceNotFoundError

        try:
            get_azure_storage_client().get_blob_client(
                container=settings.STORAGE_CONTAINER,
                blob=object_key,
            ).delete_blob()
        except ResourceNotFoundError:
            pass
        return

    get_storage_client().delete_object(
        Bucket=settings.STORAGE_CONTAINER,
        Key=object_key,
    )


def list_storage_objects(prefix: str, max_keys: int) -> list[dict]:
    if settings.STORAGE_PROVIDER == "azure":
        container = get_azure_storage_client().get_container_client(settings.STORAGE_CONTAINER)
        return [
            {"Key": blob.name, "Size": blob.size, "LastModified": blob.last_modified}
            for blob in islice(container.list_blobs(name_starts_with=prefix), max_keys)
        ]

    result = get_storage_client().list_objects_v2(
        Bucket=settings.STORAGE_CONTAINER,
        Prefix=prefix,
        MaxKeys=max_keys,
    )
    return result.get("Contents", [])


async def safe_delete_storage_objects(keys: Iterable[str], *, context: str = "almacenamiento") -> None:
    """Elimina uno o varios objetos de storage sin interrumpir la operación principal."""
    for key in keys:
        if not key or key.startswith(("http://", "https://")):
            continue
        try:
            await anyio.to_thread.run_sync(delete_storage_object, key)
        except Exception:
            logger.warning("No se pudo eliminar %s (%s)", key, context, exc_info=True)
