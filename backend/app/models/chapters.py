# Define modelos de base de datos para capítulos y sus páginas de imagen.
from datetime import datetime
from decimal import Decimal
from typing import TYPE_CHECKING

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    UniqueConstraint,
    func,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin

# Evita importaciones circulares en tiempo de ejecución al tipar relaciones.
if TYPE_CHECKING:
    from app.models.auth import User
    from app.models.reading import ChapterReadProgress
    from app.models.scans import ScanGroup
    from app.models.works import Work


# Capítulo publicado o en borrador perteneciente a una obra.
class Chapter(Base, TimestampMixin):
    __tablename__ = "chapters"
    # Restricciones, índices y unicidad parcial según grupo de escaneo.
    __table_args__ = (
        CheckConstraint("chapter_number > 0", name="chapters_chapter_number_check"),
        Index(
            "chapters_work_id_number_idx",
            "work_id",
            text("chapter_number DESC"),
        ),
        Index(
            "chapters_published_at_idx",
            text("published_at DESC"),
            postgresql_where=text("is_published = true"),
        ),
        Index("chapters_scan_group_id_idx", "scan_group_id"),
        # Evita duplicar el mismo número de capítulo dentro de un mismo scan group.
        Index(
            "chapters_work_number_scan_uq",
            "work_id",
            "chapter_number",
            "scan_group_id",
            unique=True,
            postgresql_where=text("scan_group_id IS NOT NULL"),
        ),
        # Evita duplicar capítulos sin grupo de escaneo en la misma obra.
        Index(
            "chapters_work_number_no_scan_uq",
            "work_id",
            "chapter_number",
            unique=True,
            postgresql_where=text("scan_group_id IS NULL"),
        ),
        Index(
            "chapters_work_published_at_idx",
            "work_id",
            text("published_at DESC"),
            postgresql_where=text("is_published = true"),
        ),
        Index(
            "chapters_work_latest_num_idx",
            "work_id",
            text("chapter_number DESC"),
            postgresql_where=text("is_published = true"),
        ),
    )

    # Identificadores y claves foráneas del capítulo.
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    work_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("works.id", ondelete="CASCADE"),
        nullable=False,
    )
    scan_group_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("scan_groups.id", ondelete="SET NULL"),
        nullable=True,
    )
    uploaded_by: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )

    # Numeración, título y métricas de lectura.
    chapter_number: Mapped[Decimal] = mapped_column(Numeric(8, 2), nullable=False)
    volume_number: Mapped[int | None] = mapped_column(Integer, nullable=True)
    title: Mapped[str | None] = mapped_column(String(255), nullable=True)
    views_count: Mapped[int] = mapped_column(BigInteger, nullable=False, server_default="0")

    # Estado de publicación y fecha efectiva de salida (NULL mientras es borrador).
    is_published: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="true")
    published_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    # Obra, grupo de escaneo y usuario que subió el capítulo.
    work: Mapped["Work"] = relationship(back_populates="chapters")
    scan_group: Mapped["ScanGroup | None"] = relationship(foreign_keys=[scan_group_id])
    uploader: Mapped["User | None"] = relationship(foreign_keys=[uploaded_by])

    # Páginas ordenadas y registros de progreso de lectura.
    pages: Mapped[list["ChapterPage"]] = relationship(
        back_populates="chapter",
        cascade="all, delete-orphan",
        passive_deletes=True,
        order_by="ChapterPage.page_number",
    )
    read_progress_entries: Mapped[list["ChapterReadProgress"]] = relationship(
        back_populates="chapter",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )


# Página individual de imagen dentro de un capítulo.
class ChapterPage(Base):
    __tablename__ = "chapter_pages"
    # Garantiza número de página único por capítulo y dimensiones válidas.
    __table_args__ = (
        UniqueConstraint("chapter_id", "page_number", name="chapter_pages_chapter_page_key"),
        CheckConstraint("page_number > 0", name="chapter_pages_page_number_check"),
        CheckConstraint(
            "(width IS NULL OR width > 0) AND (height IS NULL OR height > 0)",
            name="chapter_pages_dimensions_check",
        ),
    )

    # Clave primaria y enlace al capítulo padre.
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    chapter_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("chapters.id", ondelete="CASCADE"),
        nullable=False,
    )

    # Orden de página, ruta/URL de imagen y dimensiones opcionales.
    page_number: Mapped[int] = mapped_column(Integer, nullable=False)
    image_url: Mapped[str] = mapped_column(String(500), nullable=False)
    width: Mapped[int | None] = mapped_column(Integer, nullable=True)
    height: Mapped[int | None] = mapped_column(Integer, nullable=True)

    # Relación inversa hacia el capítulo.
    chapter: Mapped["Chapter"] = relationship(back_populates="pages")
