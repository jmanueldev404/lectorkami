# Define modelos de base de datos para registros de auditoría de la plataforma.
from datetime import datetime
from typing import Any, TYPE_CHECKING

from sqlalchemy import BigInteger, DateTime, ForeignKey, Index, Integer, String, func, text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base

# Evita importaciones circulares en tiempo de ejecución al tipar relaciones.
if TYPE_CHECKING:
    from app.models.auth import User


# Registro de auditoría para acciones administrativas o eventos relevantes.
class AuditLog(Base):
    __tablename__ = "audit_log"
    # Indexa consultas por actor y cronología, y por entidad objetivo.
    __table_args__ = (
        Index("audit_log_actor_idx", "actor_id", text("created_at DESC")),
        Index("audit_log_target_idx", "target_type", "target_id"),
    )

    # Identificador de gran alcance y usuario que ejecutó la acción.
    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    actor_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )

    # Acción ejecutada y recurso afectado por el evento.
    action: Mapped[str] = mapped_column(String(50), nullable=False)
    target_type: Mapped[str | None] = mapped_column(String(30), nullable=True)
    target_id: Mapped[int | None] = mapped_column(Integer, nullable=True)

    # Carga JSON adicional mapeada a la columna SQL "metadata".
    metadata_: Mapped[dict[str, Any] | None] = mapped_column(
        "metadata",
        JSONB,
        nullable=True,
    )

    # Marca de tiempo de registro en el servidor de base de datos.
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )

    # Relación opcional hacia el usuario que realizó la acción.
    actor: Mapped["User | None"] = relationship(foreign_keys=[actor_id])
