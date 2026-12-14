# Implementa la lógica de negocio del módulo de usuarios.
import anyio
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.exceptions import NotFoundException
from app.core.logging import get_logger
from app.core.storage import get_storage_client
from app.models.auth import User
from app.modules.users.schemas import PublicUserProfileRead, UserProfileUpdateRequest
from app.shared.serializers import build_storage_url
from app.utils.files import build_asset_key, validate_image_upload

logger = get_logger(__name__)


# Gestiona la operación correspondiente del módulo de usuarios.
def _to_public_profile(user: User) -> PublicUserProfileRead:
    return PublicUserProfileRead(
        id=user.id,
        uuid=user.uuid,
        username=user.username,
        avatar_url=build_storage_url(user.avatar_url),
        banner_url=build_storage_url(user.banner_url),
        bio=user.bio,
        is_verified=user.is_verified,
        created_at=user.created_at,
    )


# Gestiona la operación correspondiente del módulo de usuarios.
def _upload_asset_sync(object_key: str, data: bytes, content_type: str) -> None:
    client = get_storage_client()
    client.put_object(
        Bucket=settings.STORAGE_CONTAINER,
        Key=object_key,
        Body=data,
        ContentType=content_type,
    )


def _delete_asset_sync(object_key: str) -> None:
    if object_key.startswith(("http://", "https://")):
        return
    get_storage_client().delete_object(Bucket=settings.STORAGE_CONTAINER, Key=object_key)


# Obtiene el registro solicitado.
async def get_user_by_username(db: AsyncSession, username: str) -> PublicUserProfileRead:
    user = await db.scalar(
        select(User).where(User.username == username, User.is_active.is_(True))
    )
    if user is None:
        raise NotFoundException("Usuario no encontrado")
    return _to_public_profile(user)


# Actualiza un registro existente.
async def update_my_profile(
    db: AsyncSession,
    user: User,
    data: UserProfileUpdateRequest,
) -> PublicUserProfileRead:
    updates = data.model_dump(exclude_unset=True)
    for field, value in updates.items():
        setattr(user, field, value)

    await db.commit()
    await db.refresh(user)
    return _to_public_profile(user)


# Carga el recurso indicado.
async def upload_user_asset(
    db: AsyncSession,
    user: User,
    *,
    asset_type: str,
    content: bytes,
    content_type: str | None,
) -> PublicUserProfileRead:
    ext = validate_image_upload(content_type, len(content), max_size_mb=5, content=content)
    folder = "avatars" if asset_type == "avatar" else "banners"
    object_key = build_asset_key(folder=folder, owner_id=user.id, extension=ext)
    old_key = user.avatar_url if asset_type == "avatar" else user.banner_url

    await anyio.to_thread.run_sync(
        _upload_asset_sync,
        object_key,
        content,
        content_type or "application/octet-stream",
    )

    if asset_type == "avatar":
        user.avatar_url = object_key
    else:
        user.banner_url = object_key

    try:
        await db.commit()
    except Exception:
        await db.rollback()
        try:
            await anyio.to_thread.run_sync(_delete_asset_sync, object_key)
        except Exception:
            logger.exception("No se pudo limpiar el asset recién subido %s tras fallo de BD", object_key)
        raise

    if old_key and old_key != object_key:
        try:
            await anyio.to_thread.run_sync(_delete_asset_sync, old_key)
        except Exception:
            logger.exception("No se pudo limpiar el asset anterior del usuario %s", user.id)

    await db.refresh(user)
    return _to_public_profile(user)
