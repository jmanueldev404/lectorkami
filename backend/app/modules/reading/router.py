# Define las rutas HTTP del módulo de lectura.
from typing import Annotated

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.auth import User
from app.modules.reading.schemas import (
    LibraryEntryRead,
    LibraryStatus,
    LibraryUpsertRequest,
    ReadProgressRead,
    ReadProgressUpsertRequest,
)
from app.modules.reading.service import (
    get_work_read_progress,
    list_user_library,
    remove_library_entry,
    upsert_library_entry,
    upsert_read_progress,
)
from app.shared.dependencies import get_current_user
from app.shared.pagination import PaginatedResponse, PaginationParams

router = APIRouter()


# Obtiene el registro solicitado.
@router.get("/library", response_model=PaginatedResponse[LibraryEntryRead])
async def get_my_library(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    pagination: Annotated[PaginationParams, Depends()],
    status_filter: LibraryStatus | None = Query(default=None, alias="status"),
    favorites_only: bool = Query(default=False),
):
    return await list_user_library(
        db,
        current_user.id,
        page=pagination.page,
        page_size=pagination.page_size,
        status_filter=status_filter,
        favorites_only=favorites_only,
    )


# Guarda los cambios solicitados.
@router.put("/library", response_model=LibraryEntryRead)
async def save_to_library(
    data: LibraryUpsertRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    return await upsert_library_entry(db, current_user.id, data)


# Elimina el registro indicado.
@router.delete("/library/{work_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_from_library(
    work_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    await remove_library_entry(db, current_user.id, work_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# Guarda los cambios solicitados.
@router.put("/progress", response_model=ReadProgressRead)
async def save_read_progress(
    data: ReadProgressUpsertRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    return await upsert_read_progress(db, current_user.id, data)


# Lista los registros disponibles.
@router.get("/progress/work/{work_id}", response_model=list[ReadProgressRead])
async def list_progress_for_work(
    work_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    return await get_work_read_progress(db, current_user.id, work_id)
