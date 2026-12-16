# Implementa la lógica de negocio del módulo de notificaciones.
from datetime import datetime, timezone

from sqlalchemy import delete, func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import NotFoundException
from app.models.notifications import Notification
from app.modules.notifications.schemas import (
    DeleteNotificationsResponse,
    NotificationRead,
    UnreadCountResponse,
)
from app.shared.pagination import PaginatedResponse


# Lista los registros disponibles.
async def list_notifications(
    db: AsyncSession,
    user_id: int,
    *,
    page: int,
    page_size: int,
    unread_only: bool = False,
) -> PaginatedResponse[NotificationRead]:
    base_query = select(Notification).where(Notification.user_id == user_id)
    if unread_only:
        base_query = base_query.where(Notification.is_read.is_(False))

    total = int(
        (await db.scalar(select(func.count()).select_from(base_query.subquery()))) or 0
    )

    rows = await db.scalars(
        base_query.order_by(Notification.created_at.desc(), Notification.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    items = [NotificationRead.model_validate(n) for n in rows.all()]
    return PaginatedResponse.create(items=items, total=total, page=page, page_size=page_size)


# Obtiene el registro solicitado.
async def get_unread_count(db: AsyncSession, user_id: int) -> UnreadCountResponse:
    count = int(
        (
            await db.scalar(
                select(func.count())
                .select_from(Notification)
                .where(Notification.user_id == user_id, Notification.is_read.is_(False))
            )
        )
        or 0
    )
    return UnreadCountResponse(unread_count=count)


# Gestiona la operación correspondiente del módulo de notificaciones.
async def mark_notification_read(
    db: AsyncSession,
    user_id: int,
    notification_id: int,
) -> NotificationRead:
    notif = await db.scalar(
        select(Notification).where(
            Notification.id == notification_id,
            Notification.user_id == user_id,
        )
    )
    if notif is None:
        raise NotFoundException("Notificación no encontrada")

    if not notif.is_read:
        notif.is_read = True
        notif.read_at = datetime.now(timezone.utc)
        await db.commit()
        await db.refresh(notif)

    return NotificationRead.model_validate(notif)


# Gestiona la operación correspondiente del módulo de notificaciones.
async def mark_all_read(db: AsyncSession, user_id: int) -> UnreadCountResponse:
    now = datetime.now(timezone.utc)
    await db.execute(
        update(Notification)
        .where(Notification.user_id == user_id, Notification.is_read.is_(False))
        .values(is_read=True, read_at=now)
    )
    await db.commit()
    return UnreadCountResponse(unread_count=0)


# Elimina el registro indicado.
async def delete_all_notifications(
    db: AsyncSession,
    user_id: int,
) -> DeleteNotificationsResponse:
    result = await db.execute(
        delete(Notification).where(Notification.user_id == user_id)
    )
    await db.commit()
    return DeleteNotificationsResponse(deleted_count=max(result.rowcount or 0, 0))


# Elimina una notificación de la bandeja de su propietario.
async def delete_notification(
    db: AsyncSession,
    user_id: int,
    notification_id: int,
) -> DeleteNotificationsResponse:
    result = await db.execute(
        delete(Notification).where(
            Notification.id == notification_id,
            Notification.user_id == user_id,
        )
    )
    if not result.rowcount:
        raise NotFoundException("Notificación no encontrada")

    await db.commit()
    return DeleteNotificationsResponse(deleted_count=1)
