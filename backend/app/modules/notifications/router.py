# Define las rutas HTTP del módulo de notificaciones.
from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.auth import User
from app.modules.notifications.schemas import (
    DeleteNotificationsResponse,
    NotificationRead,
    UnreadCountResponse,
)
from app.modules.notifications.service import (
    delete_all_notifications,
    delete_notification,
    get_unread_count,
    list_notifications,
    mark_all_read,
    mark_notification_read,
)
from app.shared.dependencies import get_current_user
from app.shared.pagination import PaginatedResponse, PaginationParams

router = APIRouter()


# Obtiene el registro solicitado.
@router.get("", response_model=PaginatedResponse[NotificationRead])
async def get_my_notifications(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    pagination: Annotated[PaginationParams, Depends()],
    unread_only: bool = Query(default=False),
):
    return await list_notifications(
        db,
        current_user.id,
        page=pagination.page,
        page_size=pagination.page_size,
        unread_only=unread_only,
    )


# Gestiona la operación correspondiente del módulo de notificaciones.
@router.get("/unread-count", response_model=UnreadCountResponse)
async def unread_count(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    return await get_unread_count(db, current_user.id)


# Obtiene la información solicitada.
@router.patch("/{notification_id}/read", response_model=NotificationRead)
async def read_notification(
    notification_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    return await mark_notification_read(db, current_user.id, notification_id)


# Obtiene la información solicitada.
@router.post("/read-all", response_model=UnreadCountResponse)
async def read_all_notifications(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    return await mark_all_read(db, current_user.id)


# Elimina un aviso leído de la bandeja del usuario actual.
@router.delete("/{notification_id}", response_model=DeleteNotificationsResponse)
async def delete_my_notification(
    notification_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    return await delete_notification(db, current_user.id, notification_id)


# Elimina el registro indicado.
@router.delete("", response_model=DeleteNotificationsResponse)
async def delete_my_notifications(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    return await delete_all_notifications(db, current_user.id)
