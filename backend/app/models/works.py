# Define modelos de base de datos para obras, géneros y su relación intermedia.
from datetime import datetime
from decimal import Decimal
from typing import TYPE_CHECKING

from sqlalchemy import (
    ARRAY,
    BigInteger,
    Boolean,
    CheckConstraint,
    Computed,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin

# Evita importaciones circulares en tiempo de ejecución al tipar relaciones.
if TYPE_CHECKING:
    from app.models.auth import User
    from app.models.chapters import Chapter
    from app.models.reading import ChapterReadProgress, UserLibrary


# Género o etiqueta temática asignable a obras del catálogo.
class Genre(Base):
    __tablename__ = "genres"

    # Identificador, nombre visible y slug único para URLs o filtros.
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    slug: Mapped[str] = mapped_column(String(60), unique=True, nullable=False)

    # Relaciones hacia las asignaciones con obras.
    work_genres: Mapped[list["WorkGenre"]] = relationship(
        back_populates="genre",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )


# Obra principal del catálogo (manga, manhwa, manhua, webtoon o novela).
class Work(Base, TimestampMixin):
    __tablename__ = "works"
    # Restricciones de dominio e índices para filtros, rankings y búsqueda con trigramas/GIN.
    __table_args__ = (
        CheckConstraint(
            "work_type IN ('manga','manhwa','manhua','webtoon','novel')",
            name="works_type_check",
        ),
        CheckConstraint(
            "status IN ('ongoing','completed','hiatus','cancelled')",
            name="works_status_check",
        ),
        CheckConstraint(
            "demographic IS NULL OR demographic IN ('shonen','shojo','seinen','josei','kodomo','none')",
            name="works_demographic_check",
        ),
        CheckConstraint(
            "release_year IS NULL OR release_year BETWEEN 1900 AND 2100",
            name="works_release_year_check",
        ),
        Index(
            "works_type_status_idx",
            "is_nsfw",
            "work_type",
            "status",
            postgresql_where=text("is_published = true"),
        ),
        Index(
            "works_views_count_idx",
            text("views_count DESC"),
            postgresql_where=text("is_published = true"),
        ),
        Index(
            "works_rating_avg_idx",
            text("rating_avg DESC"),
            postgresql_where=text("is_published = true"),
        ),
        Index(
            "works_latest_chapter_idx",
            text("latest_chapter_at DESC NULLS LAST"),
            postgresql_where=text("is_published = true"),
        ),
        Index(
            "works_published_at_idx",
            text("COALESCE(published_at, created_at) DESC"),
            text("id DESC"),
            postgresql_where=text("is_published = true"),
        ),
        Index(
            "works_search_text_trgm_idx",
            "search_text",
            postgresql_using="gin",
            postgresql_ops={"search_text": "gin_trgm_ops"},
        ),
        Index(
            "works_alt_titles_gin_idx",
            "alternative_titles",
            postgresql_using="gin",
        ),
        Index(
            "works_title_trgm_idx",
            "title",
            postgresql_using="gin",
            postgresql_ops={"title": "gin_trgm_ops"},
        ),
        Index(
            "works_author_trgm_idx",
            "author",
            postgresql_using="gin",
            postgresql_ops={"author": "gin_trgm_ops"},
        ),
    )

    # Identificador, títulos, sinopsis y rutas multimedia.
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    slug: Mapped[str] = mapped_column(String(280), unique=True, nullable=False)
    alternative_titles: Mapped[list[str]] = mapped_column(
        ARRAY(Text),
        nullable=False,
        server_default="{}",
    )
    # Columna generada en PostgreSQL mediante función SQL para búsquedas combinadas.
    search_text: Mapped[str | None] = mapped_column(
        Text,
        Computed("build_work_search_text(title, alternative_titles)", persisted=True),
        nullable=True,
    )
    synopsis: Mapped[str | None] = mapped_column(Text, nullable=True)
    cover_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    banner_url: Mapped[str | None] = mapped_column(String(500), nullable=True)

    # Clasificación editorial, autoría y año de publicación.
    work_type: Mapped[str] = mapped_column(String(20), nullable=False, server_default="manhwa")
    status: Mapped[str] = mapped_column(String(20), nullable=False, server_default="ongoing")
    demographic: Mapped[str | None] = mapped_column(String(30), nullable=True)
    author: Mapped[str | None] = mapped_column(String(150), nullable=True)
    artist: Mapped[str | None] = mapped_column(String(150), nullable=True)
    release_year: Mapped[int | None] = mapped_column(Integer, nullable=True)

    # Visibilidad, contenido sensible y métricas acumuladas.
    is_nsfw: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="false")
    is_published: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="true")
    views_count: Mapped[int] = mapped_column(BigInteger, nullable=False, server_default="0")
    rating_avg: Mapped[Decimal] = mapped_column(
        Numeric(4, 2),
        nullable=False,
        server_default="0.00",
    )
    rating_sum: Mapped[Decimal] = mapped_column(
        Numeric(14, 1),
        nullable=False,
        server_default="0.0",
    )
    rating_count: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    bookmarks_count: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")

    # Fechas clave de publicación y usuario creador.
    latest_chapter_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_by: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )

    # Relaciones con creador, géneros, capítulos, bibliotecas y progreso de lectura.
    creator: Mapped["User | None"] = relationship(foreign_keys=[created_by])
    work_genres: Mapped[list["WorkGenre"]] = relationship(
        back_populates="work",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    chapters: Mapped[list["Chapter"]] = relationship(
        back_populates="work",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    library_entries: Mapped[list["UserLibrary"]] = relationship(
        back_populates="work",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    read_progress_entries: Mapped[list["ChapterReadProgress"]] = relationship(
        back_populates="work",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )


# Tabla intermedia muchos-a-muchos entre obras y géneros.
class WorkGenre(Base):
    __tablename__ = "work_genres"
    # Índice para filtrar o agrupar obras por género.
    __table_args__ = (Index("work_genres_genre_id_idx", "genre_id"),)

    # Clave primaria compuesta por obra y género.
    work_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("works.id", ondelete="CASCADE"),
        primary_key=True,
    )
    genre_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("genres.id", ondelete="CASCADE"),
        primary_key=True,
    )

    # Relaciones hacia la obra y el género asociados.
    work: Mapped["Work"] = relationship(back_populates="work_genres")
    genre: Mapped["Genre"] = relationship(back_populates="work_genres")
