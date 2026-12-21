# Define modelos de base de datos para valoraciones, comentarios, reacciones y seguimientos.
from datetime import datetime
from decimal import Decimal
from typing import TYPE_CHECKING

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    SmallInteger,
    Text,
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


# Valoración numérica asignada por un usuario a una obra.
class WorkRating(Base, TimestampMixin):
    __tablename__ = "work_ratings"
    # Limita la puntuación entre 1.0 y 10.0 e indexa consultas por obra y fecha.
    __table_args__ = (
        CheckConstraint("score >= 1.0 AND score <= 10.0", name="work_ratings_score_check"),
        Index("work_ratings_work_id_idx", "work_id"),
        Index("work_ratings_updated_at_work_id_idx", "updated_at", "work_id"),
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
    # Puntuación decimal con un decimal de precisión.
    score: Mapped[Decimal] = mapped_column(Numeric(3, 1), nullable=False)

    # Relaciones con el usuario valorador y la obra valorada.
    user: Mapped["User"] = relationship(foreign_keys=[user_id])
    work: Mapped["Work"] = relationship(foreign_keys=[work_id])


# Comentario o respuesta en una obra o capítulo, con soporte de spoilers y borrado lógico.
class Comment(Base, TimestampMixin):
    __tablename__ = "comments"
    # Índices parciales para comentarios raíz por obra/capítulo y respuestas ordenadas.
    __table_args__ = (
        Index(
            "comments_work_id_idx",
            "work_id",
            text("created_at DESC"),
            postgresql_where=text("parent_id IS NULL"),
        ),
        Index(
            "comments_chapter_id_idx",
            "chapter_id",
            text("created_at DESC"),
            postgresql_where=text("parent_id IS NULL"),
        ),
        Index(
            "comments_parent_id_idx",
            "parent_id",
            text("created_at ASC"),
        ),
        Index(
            "comments_user_id_idx",
            "user_id",
            text("created_at DESC"),
        ),
    )

    # Identificador y referencias a autor, obra, capítulo y comentario padre.
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )
    work_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("works.id", ondelete="CASCADE"),
        nullable=False,
    )
    chapter_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("chapters.id", ondelete="CASCADE"),
        nullable=True,
    )
    parent_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("comments.id", ondelete="CASCADE"),
        nullable=True,
    )

    # Contenido, marca de spoiler, contadores y estado de eliminación lógica.
    content: Mapped[str] = mapped_column(Text, nullable=False)
    is_spoiler: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="false")
    likes_count: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    dislikes_count: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    is_deleted: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="false")

    # Relaciones jerárquicas, de contexto y de reacciones asociadas.
    user: Mapped["User"] = relationship(foreign_keys=[user_id])
    work: Mapped["Work"] = relationship(foreign_keys=[work_id])
    chapter: Mapped["Chapter | None"] = relationship(foreign_keys=[chapter_id])
    parent: Mapped["Comment | None"] = relationship(
        remote_side=[id],
        back_populates="replies",
    )
    replies: Mapped[list["Comment"]] = relationship(
        back_populates="parent",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    reactions: Mapped[list["CommentReaction"]] = relationship(
        back_populates="comment",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )


# Reacción positiva o negativa (1 o -1) de un usuario sobre un comentario.
class CommentReaction(Base, TimestampMixin):
    __tablename__ = "comment_reactions"
    # Restringe la reacción a valores permitidos e indexa por comentario.
    __table_args__ = (
        CheckConstraint("reaction IN (1, -1)", name="comment_reactions_check"),
        Index("comment_reactions_comment_id_idx", "comment_id"),
    )

    # Clave primaria compuesta por usuario y comentario.
    user_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        primary_key=True,
    )
    comment_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("comments.id", ondelete="CASCADE"),
        primary_key=True,
    )
    # Valor de reacción: 1 para positivo y -1 para negativo.
    reaction: Mapped[int] = mapped_column(SmallInteger, nullable=False)

    # Relaciones con el autor de la reacción y el comentario objetivo.
    user: Mapped["User"] = relationship(foreign_keys=[user_id])
    comment: Mapped["Comment"] = relationship(back_populates="reactions")


# Relación de seguimiento entre usuarios.
class UserFollow(Base):
    __tablename__ = "user_follows"
    # Impide auto-seguimiento e indexa consultas de seguidores por usuario seguido.
    __table_args__ = (
        CheckConstraint("follower_id <> following_id", name="user_follows_no_self"),
        Index("user_follows_following_idx", "following_id"),
    )

    # Clave primaria compuesta por seguidor y usuario seguido.
    follower_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        primary_key=True,
    )
    following_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        primary_key=True,
    )
    # Fecha en que se inició el seguimiento.
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )

    # Relaciones hacia el seguidor y el usuario seguido.
    follower: Mapped["User"] = relationship(foreign_keys=[follower_id])
    following: Mapped["User"] = relationship(foreign_keys=[following_id])
