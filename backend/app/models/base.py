# Base declarativa compartida y campos de auditoría temporal para modelos SQLAlchemy.
from datetime import datetime
from sqlalchemy import DateTime, func
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


# Clase base heredada por todos los modelos de la aplicación.
class Base(DeclarativeBase):
    pass


# Mixin que agrega marcas de tiempo de creación y actualización.
class TimestampMixin:
    # Fecha de creación asignada por el servidor de base de datos.
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    # Fecha de última modificación actualizada en cada cambio.
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )
