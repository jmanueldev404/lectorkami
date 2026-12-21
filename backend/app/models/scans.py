# Define modelos de base de datos para grupos de escaneo, roles, miembros y postulaciones.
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
    UniqueConstraint,
    func,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin

# Evita importaciones circulares en tiempo de ejecución al tipar relaciones.
if TYPE_CHECKING:
    from app.models.auth import User


# Catálogo de roles internos dentro de un grupo de escaneo.
class ScanRole(Base):
    __tablename__ = "scan_roles"

    # Clave primaria y nombres del rol dentro del scan group.
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(30), unique=True, nullable=False)
    display_name: Mapped[str] = mapped_column(String(50), nullable=False)

    # Miembros que ocupan este rol en los grupos.
    members: Mapped[list["ScanMember"]] = relationship(back_populates="scan_role")


# Grupo o equipo de traducción/edición (scanlation) de capítulos.
class ScanGroup(Base, TimestampMixin):
    __tablename__ = "scan_groups"

    # Identificador y datos públicos del grupo.
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    slug: Mapped[str] = mapped_column(String(120), unique=True, nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)

    # Recursos visuales y enlaces externos del grupo.
    logo_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    banner_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    website_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    discord_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    donation_url: Mapped[str | None] = mapped_column(String(500), nullable=True)

    # Impide borrar al usuario propietario si aún administra el grupo.
    owner_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
    )

    # Estado de verificación y actividad del grupo.
    is_verified: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="false")
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="true")

    # Propietario, miembros activos y solicitudes de ingreso al grupo.
    owner: Mapped["User"] = relationship(back_populates="owned_scan_groups")
    members: Mapped[list["ScanMember"]] = relationship(
        back_populates="scan_group",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    applications: Mapped[list["ScanGroupApplication"]] = relationship(
        back_populates="scan_group",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )


# Pertenencia y rol asignado de un usuario dentro de un grupo de escaneo.
class ScanMember(Base):
    __tablename__ = "scan_members"
    # Evita duplicar al mismo usuario en un grupo e indexa búsquedas por usuario.
    __table_args__ = (
        UniqueConstraint("scan_group_id", "user_id", name="scan_members_group_user_key"),
        Index("scan_members_user_id_idx", "user_id"),
    )

    # Clave primaria y referencias al grupo, usuario y rol.
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    scan_group_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("scan_groups.id", ondelete="CASCADE"),
        nullable=False,
    )
    user_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )
    # Impide eliminar un rol mientras existan miembros asignados a él.
    scan_role_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("scan_roles.id", ondelete="RESTRICT"),
        nullable=False,
    )

    # Fecha de ingreso al grupo asignada por el servidor.
    joined_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    # Relaciones hacia el grupo, usuario y rol desempeñado.
    scan_group: Mapped["ScanGroup"] = relationship(back_populates="members")
    user: Mapped["User"] = relationship(back_populates="scan_memberships")
    scan_role: Mapped["ScanRole"] = relationship(back_populates="members")


# Postulación de un usuario para unirse a un grupo de escaneo.
class ScanGroupApplication(Base):
    __tablename__ = "scan_group_applications"
    # Limita a una solicitud por grupo/usuario, valida estado e indexa cola de revisión.
    __table_args__ = (
        UniqueConstraint("scan_group_id", "user_id", name="scan_group_applications_unique"),
        CheckConstraint(
            "status IN ('pending','approved','rejected')",
            name="scan_group_applications_status_check",
        ),
        Index(
            "scan_group_applications_status_idx",
            "scan_group_id",
            "status",
            text("created_at DESC"),
        ),
    )

    # Identificador y referencias al grupo y al postulante.
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    scan_group_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("scan_groups.id", ondelete="CASCADE"),
        nullable=False,
    )
    user_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )

    # Mensaje del postulante y estado actual de la solicitud.
    message: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(String(20), nullable=False, server_default="pending")

    # Auditoría de revisión y marcas de tiempo.
    reviewed_by: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    # Relaciones con el grupo, el solicitante y quien revisó la postulación.
    scan_group: Mapped["ScanGroup"] = relationship(back_populates="applications")
    user: Mapped["User"] = relationship(back_populates="scan_applications", foreign_keys=[user_id])
    reviewer: Mapped["User | None"] = relationship(foreign_keys=[reviewed_by])
