# Define y valida los datos de entrada y salida del módulo de notificaciones.
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict

NotificationType = Literal["new_chapter", "comment_reply", "mention", "system", "report_resolved"]
NotificationCategory = Literal["system", "activity"]


# Define el esquema o componente NotificationRead del módulo de notificaciones.
class NotificationRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    type: str
    category: NotificationCategory
    title: str
    message: str | None = None
    link_url: str | None = None
    is_read: bool
    created_at: datetime
    read_at: datetime | None = None


# Define el esquema o componente UnreadCountResponse del módulo de notificaciones.
class UnreadCountResponse(BaseModel):
    unread_count: int


# Define el esquema o componente DeleteNotificationsResponse del módulo de notificaciones.
class DeleteNotificationsResponse(BaseModel):
    deleted_count: int
