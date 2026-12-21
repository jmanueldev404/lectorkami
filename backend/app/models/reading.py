# Define modelos de base de datos para bibliotecas de usuario y progreso de lectura.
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
    func,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin

# Evita importaciones circulares en tiempo de ejecución al tipar relaciones.
if TYPE_CHECKING:
    from app.models.auth import User
    from app.models.chapters import Chapter
    from app.models.works import Work


# Entrada de biblioteca personal del usuario sobre una obra.
class UserLibrary(Base, TimestampMixin):
    __tablename__ = "user_library"
    # Restringe estados válidos e indexa consultas por usuario/estado y alertas de capítulos.
    __table_args__ = (
        CheckConstraint(
            "status IN ('reading','plan_to_read','completed','on_hold','dropped')",
            name="user_library_status_check",
        ),
        Index("user_library_user_status_idx", "user_id", "status"),
        # Acelera la búsqueda de suscriptores con notificaciones activas por obra.
        Index(
            "user_library_work_notify_idx",
            "work_id",
            postgresql_where=text("notify_new_chapters = true"),
        ),
    )

    # Clave primaria compuesta por usuario y obra.
    user_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        primary_key=True,
    )
    work_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("works.id", ondelete="CASCADE"),
        primary_key=True,
    )

    # Estado de lectura, favorito y preferencia de aviso de nuevos capítulos.
    status: Mapped[str] = mapped_column(String(20), nullable=False, server_default="reading")
    is_favorite: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="false")
    notify_new_chapters: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="true")

    # Relaciones con el usuario y la obra guardada.
    user: Mapped["User"] = relationship(foreign_keys=[user_id])
    work: Mapped["Work"] = relationship(back_populates="library_entries", foreign_keys=[work_id])


# Progreso de lectura de un usuario en un capítulo específico.
class ChapterReadProgress(Base):
    __tablename__ = "chapter_read_progress"
    # Exige página válida (>= 1) e indexa historial reciente por usuario y obra.
    __table_args__ = (
        CheckConstraint("last_page_read >= 1", name="chapter_read_progress_page_check"),
        Index(
            "chapter_read_progress_user_read_at_idx",
            "user_id",
            text("read_at DESC"),
        ),
        Index(
            "chapter_read_progress_user_work_idx",
            "user_id",
            "work_id",
            text("read_at DESC"),
        ),
    )

    # Clave primaria compuesta por usuario y capítulo, más referencia a la obra.
    user_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        primary_key=True,
    )
    work_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("works.id", ondelete="CASCADE"),
        nullable=False,
    )
    chapter_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("chapters.id", ondelete="CASCADE"),
        primary_key=True,
    )

    # Última página leída, marca de capítulo completado y fecha de lectura.
    last_page_read: Mapped[int] = mapped_column(Integer, nullable=False, server_default="1")
    is_completed: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="false")
    read_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    # Relaciones con usuario, obra y capítulo leído.
    user: Mapped["User"] = relationship(foreign_keys=[user_id])
    work: Mapped["Work"] = relationship(back_populates="read_progress_entries", foreign_keys=[work_id])
    chapter: Mapped["Chapter"] = relationship(
        back_populates="read_progress_entries",
        foreign_keys=[chapter_id],
    )
