# Define las rutas HTTP del módulo de usuarios.
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, File, Form, UploadFile
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.auth import User
from app.modules.users.schemas import PublicUserProfileRead, UserProfileUpdateRequest
from app.modules.users.service import get_user_by_username, update_my_profile, upload_user_asset
from app.shared.dependencies import get_current_user
from app.utils.files import read_image_upload

router = APIRouter()


# Gestiona la operación correspondiente del módulo de usuarios.
@router.patch("/me", response_model=PublicUserProfileRead)
async def edit_my_profile(
    data: UserProfileUpdateRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    return await update_my_profile(db, current_user, data)


# Carga el recurso indicado.
@router.post("/me/asset", response_model=PublicUserProfileRead)
async def upload_my_asset(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    file: Annotated[UploadFile, File(...)],
    asset_type: Annotated[Literal["avatar", "banner"], Form()] = "avatar",
):
    content = await read_image_upload(file, max_size_mb=5)
    return await upload_user_asset(
        db,
        current_user,
        asset_type=asset_type,
        content=content,
        content_type=file.content_type,
    )


# Obtiene la información solicitada.
@router.get("/{username}", response_model=PublicUserProfileRead)
async def read_user_profile(
    username: str,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    return await get_user_by_username(db, username)
