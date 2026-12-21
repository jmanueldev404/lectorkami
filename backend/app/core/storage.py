# Crea el cliente de almacenamiento de objetos compatible con S3 para archivos multimedia.
from functools import lru_cache

import boto3
from botocore.client import BaseClient
from botocore.config import Config

from app.core.config import settings


# Instancia cacheada de un único cliente S3 para toda la aplicación.
@lru_cache(maxsize=1)
def get_storage_client() -> BaseClient:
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
