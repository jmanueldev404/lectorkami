# Define modelos de base de datos para usuarios, roles y tokens de autenticación.
from datetime import datetime
import secrets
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
from sqlalchemy.dialects.postgresql import CITEXT
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin

# Evita importaciones circulares en tiempo de ejecución al tipar relaciones.
if TYPE_CHECKING:
    from app.models.scans import ScanGroup, ScanGroupApplication, ScanMember


# Catálogo de roles del sistema.
class Role(Base):
    __tablename__ = "roles"

    # Clave primaria y datos básicos del rol.
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(30), unique=True, nullable=False)
    display_name: Mapped[str] = mapped_column(String(50), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)

    # Asignaciones de este rol a usuarios.
    user_roles: Mapped[list["UserRole"]] = relationship(
        back_populates="role",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )


# Cuenta de usuario y perfil público.
class User(Base, TimestampMixin):
    __tablename__ = "users"
    # Limita longitudes máximas de username y email en base de datos.
    __table_args__ = (
        CheckConstraint("uuid ~ '^[0-9A-F]{16}$'", name="users_uuid_hex_chk"),
        CheckConstraint("char_length(username) <= 50", name="users_username_len"),
        CheckConstraint("char_length(email) <= 255", name="users_email_len"),
    )

    # Identificadores y credenciales.
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    uuid: Mapped[str] = mapped_column(
        String(16),
        unique=True,
        nullable=False,
        default=lambda: secrets.token_hex(8).upper(),
        server_default=text("upper(substring(replace(gen_random_uuid()::text, '-', ''), 1, 16))"),
    )
    username: Mapped[str] = mapped_column(CITEXT, unique=True, nullable=False)
    email: Mapped[str] = mapped_column(CITEXT, unique=True, nullable=False)
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)

    # Datos de perfil y estado de la cuenta.
    avatar_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    banner_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    bio: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="true")
    is_verified: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="false")
    email_verified: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="false")

    # Relaciones de roles y tokens del usuario.
    user_roles: Mapped[list["UserRole"]] = relationship(
        back_populates="user",
        foreign_keys="UserRole.user_id",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    refresh_tokens: Mapped[list["RefreshToken"]] = relationship(
        back_populates="user",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    action_tokens: Mapped[list["AuthActionToken"]] = relationship(
        back_populates="user",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )

    # Relaciones con grupos de escaneo y postulaciones.
    owned_scan_groups: Mapped[list["ScanGroup"]] = relationship(
        back_populates="owner",
        cascade="save-update, merge",
    )
    scan_memberships: Mapped[list["ScanMember"]] = relationship(
        back_populates="user",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    scan_applications: Mapped[list["ScanGroupApplication"]] = relationship(
        back_populates="user",
        foreign_keys="ScanGroupApplication.user_id",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )


# Tokens de refresco para renovar sesiones.
class RefreshToken(Base):
    __tablename__ = "refresh_tokens"
    # Acelera consultas de tokens activos por usuario y expiración.
    __table_args__ = (
        Index("refresh_tokens_user_active_idx", "user_id", "revoked", "expires_at"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    # Elimina los tokens si se borra el usuario.
    user_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )
    token_hash: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)
    user_agent: Mapped[str | None] = mapped_column(String(255), nullable=True)
    ip_address: Mapped[str | None] = mapped_column(String(45), nullable=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    revoked: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="false")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    user: Mapped["User"] = relationship(back_populates="refresh_tokens")


# Tokens de un solo uso para verificación de correo o cambio de contraseña.
class AuthActionToken(Base):
    __tablename__ = "auth_action_tokens"
    # Restringe los propósitos permitidos del token.
    __table_args__ = (
        CheckConstraint(
            "purpose IN ('email_verification', 'password_reset')",
            name="auth_action_tokens_purpose_check",
        ),
        Index("auth_action_tokens_lookup_idx", "user_id", "purpose", "used_at"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )
    token_hash: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)
    purpose: Mapped[str] = mapped_column(String(30), nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    used_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    user: Mapped["User"] = relationship(back_populates="action_tokens")


# Tabla intermedia entre usuarios y roles.
class UserRole(Base):
    __tablename__ = "user_roles"
    # Índice para buscar usuarios por rol.
    __table_args__ = (Index("user_roles_role_id_idx", "role_id"),)

    # Clave primaria compuesta por usuario y rol.
    user_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        primary_key=True,
    )
    role_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("roles.id", ondelete="CASCADE"),
        primary_key=True,
    )
    # Conserva el registro aunque se elimine el usuario que asignó el rol.
    assigned_by: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    assigned_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    # Relaciones de usuario, rol y quien realizó la asignación.
    user: Mapped["User"] = relationship(back_populates="user_roles", foreign_keys=[user_id])
    role: Mapped["Role"] = relationship(back_populates="user_roles")
    assigner: Mapped["User | None"] = relationship(foreign_keys=[assigned_by])
