# Define modelos de base de datos para estadísticas diarias por obra.
from datetime import date
from typing import TYPE_CHECKING

from sqlalchemy import (
    Date,
    ForeignKey,
    Index,
    Integer,
    UniqueConstraint,
    func,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base

# Evita importaciones circulares en tiempo de ejecución al tipar relaciones.
if TYPE_CHECKING:
    from app.models.works import Work


# Métricas diarias acumuladas de vistas y favoritos para una obra.
class WorkDailyStat(Base):
    __tablename__ = "work_daily_stats"
    # Garantiza un registro por obra y fecha, e indexa rankings diarios por vistas.
    __table_args__ = (
        UniqueConstraint("work_id", "stat_date", name="work_daily_stats_work_date_key"),
        Index(
            "work_daily_stats_date_views_idx",
            "stat_date",
            text("views_count DESC"),
        ),
    )

    # Identificador del registro y obra asociada.
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    work_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("works.id", ondelete="CASCADE"),
        nullable=False,
    )

    # Fecha de corte estadístico asignada por el servidor.
    stat_date: Mapped[date] = mapped_column(
        Date,
        nullable=False,
        server_default=func.current_date(),
    )

    # Contadores diarios de vistas y nuevos marcadores/favoritos.
    views_count: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    bookmarks_gained: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")

    # Relación hacia la obra correspondiente.
    work: Mapped["Work"] = relationship(foreign_keys=[work_id])
