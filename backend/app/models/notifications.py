# Define el modelo de base de datos para las notificaciones de usuario.
from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    func,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base

# Evita importaciones circulares en tiempo de ejecución al tipar relaciones.
if TYPE_CHECKING:
    from app.models.auth import User


# Notificación dirigida a un usuario por actividad o avisos del sistema.
class Notification(Base):
    __tablename__ = "notifications"
    # Restringe tipos y categorías, e indexa consultas de no leídas y cronológicas.
    __table_args__ = (
        CheckConstraint(
            "type IN ('new_chapter','comment_reply','mention','system','report_resolved')",
            name="notifications_type_check",
        ),
        CheckConstraint(
            "category IN ('system','activity')",
            name="notifications_category_check",
        ),
        # Acelera la consulta de notificaciones no leídas ordenadas de más reciente a antigua.
        Index(
            "notifications_user_unread_idx",
            "user_id",
            text("created_at DESC"),
            postgresql_where=text("is_read = false"),
        ),
        # Optimiza el historial completo de notificaciones por usuario.
        Index(
            "notifications_user_created_idx",
            "user_id",
            text("created_at DESC"),
        ),
    )

    # Identificador y usuario destinatario de la notificación.
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )

    # Tipo de evento y categoría para agrupar o filtrar en la interfaz.
    type: Mapped[str] = mapped_column(String(30), nullable=False)
    category: Mapped[str] = mapped_column(
        String(20), nullable=False, server_default="activity"
    )

    # Título, detalle opcional y enlace de destino al hacer clic.
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    message: Mapped[str | None] = mapped_column(Text, nullable=True)
    link_url: Mapped[str | None] = mapped_column(String(500), nullable=True)

    # Estado de lectura y marcas de tiempo de creación y lectura.
    is_read: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="false")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )
    read_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    # Relación con el usuario dueño de la notificación.
    user: Mapped["User"] = relationship(foreign_keys=[user_id])
