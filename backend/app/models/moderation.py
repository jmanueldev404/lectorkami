# Define el modelo de base de datos para reportes enviados por usuarios.
from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Index, Integer, String, Text, func, text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base

# Evita importaciones circulares en tiempo de ejecución al tipar relaciones.
if TYPE_CHECKING:
    from app.models.auth import User


# Reporte de moderación sobre contenido, usuarios o grupos de escaneo.
class Report(Base):
    __tablename__ = "reports"
    # Restringe tipos de objetivo y estados válidos, e indexa consultas de moderación.
    __table_args__ = (
        CheckConstraint(
            "target_type IN ('work','chapter','comment','user','scan_group')",
            name="reports_target_type_check",
        ),
        CheckConstraint(
            "status IN ('pending','reviewing','resolved','dismissed')",
            name="reports_status_check",
        ),
        Index("reports_status_idx", "status", text("created_at DESC")),
        Index("reports_target_idx", "target_type", "target_id"),
        Index(
            "reports_reporter_target_open_uq",
            "reporter_id",
            "target_type",
            "target_id",
            unique=True,
            postgresql_where=text("status IN ('pending', 'reviewing')"),
        ),
    )

    # Identificador y usuario que envía el reporte.
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    reporter_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )

    # Entidad reportada y motivo descriptivo.
    target_type: Mapped[str] = mapped_column(String(20), nullable=False)
    target_id: Mapped[int] = mapped_column(Integer, nullable=False)
    reason: Mapped[str] = mapped_column(String(50), nullable=False)
    details: Mapped[str | None] = mapped_column(Text, nullable=True)

    # Estado de revisión y auditoría de resolución.
    status: Mapped[str] = mapped_column(String(20), nullable=False, server_default="pending")
    resolved_by: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )

    # Relaciones con el usuario reportante y el moderador que resuelve.
    reporter: Mapped["User"] = relationship(foreign_keys=[reporter_id])
    resolver: Mapped["User | None"] = relationship(foreign_keys=[resolved_by])
