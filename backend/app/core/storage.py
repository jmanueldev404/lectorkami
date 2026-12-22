# Crea el cliente de almacenamiento de objetos compatible con S3 para archivos multimedia.
from functools import lru_cache

import boto3
from botocore.client import BaseClient
from botocore.config import Config

from app.core.config import settings


# Instancia cacheada de un único cliente S3 para toda la aplicación.
@lru_cache(maxsize=1)
def get_storage_client() -> BaseClient:
    if not settings.STORAGE_ENDPOINT or not settings.STORAGE_ACCESS_KEY or not settings.STORAGE_SECRET_KEY:
        raise RuntimeError("Configura STORAGE_ENDPOINT, STORAGE_ACCESS_KEY y STORAGE_SECRET_KEY para usar S3.")
    return boto3.client(
        "s3",
        endpoint_url=settings.STORAGE_ENDPOINT,
        aws_access_key_id=settings.STORAGE_ACCESS_KEY,
        aws_secret_access_key=settings.STORAGE_SECRET_KEY,
        region_name="us-east-1",
        config=Config(
            signature_version="s3v4",
            s3={"addressing_style": "path"},
            max_pool_connections=32,
        ),
    )


@lru_cache(maxsize=1)
def get_azure_storage_client():
    """Devuelve el cliente compartido de Azure Blob Storage."""
    from azure.storage.blob import BlobServiceClient

    if not settings.AZURE_STORAGE_ACCOUNT_NAME or not settings.AZURE_STORAGE_ACCOUNT_KEY:
        raise RuntimeError(
            "Configura AZURE_STORAGE_ACCOUNT_NAME y AZURE_STORAGE_ACCOUNT_KEY para usar Azure Blob Storage."
        )

    account_url = settings.AZURE_STORAGE_ENDPOINT or (
        f"https://{settings.AZURE_STORAGE_ACCOUNT_NAME}.blob.core.windows.net"
    )
    return BlobServiceClient(account_url=account_url, credential=settings.AZURE_STORAGE_ACCOUNT_KEY)
