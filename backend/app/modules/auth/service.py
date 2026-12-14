# Implementa la lógica de negocio del módulo de autenticación.
from datetime import datetime, timedelta, timezone

from sqlalchemy import or_, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import settings
from app.core.exceptions import ConflictException, UnauthorizedException
from app.core.security import (
    create_access_token,
    generate_opaque_token,
    hash_password,
    hash_token,
    verify_password,
)
from app.core.logging import get_logger
from app.models.auth import AuthActionToken, RefreshToken, Role, User, UserRole
from app.shared.serializers import build_storage_url
from app.workers.emails import send_password_reset_email

logger = get_logger(__name__)
from app.modules.auth.schemas import (
    AuthResponse,
    LoginRequest,
    LogoutRequest,
    RefreshTokenRequest,
    RegisterRequest,
    TokenPairResponse,
    UserReadResponse,
)


# Gestiona la operación correspondiente del módulo de autenticación.
def _extract_role_names(user: User) -> list[str]:
    return [
        ur.role.name
        for ur in getattr(user, "user_roles", [])
        if getattr(ur, "role", None) is not None
    ]


# Construye la respuesta de la API.
def _build_user_response(user: User) -> UserReadResponse:
    return UserReadResponse(
        id=user.id,
        uuid=user.uuid,
        username=user.username,
        email=user.email,
        avatar_url=build_storage_url(user.avatar_url),
        banner_url=build_storage_url(user.banner_url),
        bio=user.bio,
        is_active=user.is_active,
        is_verified=user.is_verified,
        roles=_extract_role_names(user),
        created_at=user.created_at,
    )


# Gestiona la operación correspondiente del módulo de autenticación.
async def _issue_tokens(
    db: AsyncSession,
    user: User,
    user_agent: str | None = None,
    ip_address: str | None = None,
) -> TokenPairResponse:
    role_names = _extract_role_names(user)
    access_token = create_access_token(
        subject=str(user.id),
        extra_claims={"uuid": str(user.uuid), "roles": role_names},
    )

    raw_refresh = generate_opaque_token()
    refresh_hash = hash_token(raw_refresh)
    expires_at = datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)

    refresh_record = RefreshToken(
        user_id=user.id,
        token_hash=refresh_hash,
        user_agent=user_agent[:255] if user_agent else None,
        ip_address=ip_address[:45] if ip_address else None,
        expires_at=expires_at,
        revoked=False,
    )
    db.add(refresh_record)
    await db.commit()

    return TokenPairResponse(
        access_token=access_token,
        refresh_token=raw_refresh,
        token_type="bearer",
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    )


# Registra una cuenta nueva y crea su sesión inicial.
async def register_user(
    db: AsyncSession,
    data: RegisterRequest,
    user_agent: str | None = None,
    ip_address: str | None = None,
) -> AuthResponse:
    existing = await db.scalar(
        select(User).where(
            or_(
                User.username == data.username,
                User.email == data.email,
            )
        )
    )
    if existing is not None:
        raise ConflictException("El usuario o correo electrónico ya está registrado")

    user = User(
        username=data.username,
        email=data.email,
        hashed_password=hash_password(data.password),
        is_active=True,
        is_verified=False,
    )
    db.add(user)
    try:
        await db.flush()

        reader_role = await db.scalar(select(Role).where(Role.name == "reader"))
        if reader_role is not None:
            db.add(UserRole(user_id=user.id, role_id=reader_role.id))
            await db.flush()

        loaded_user = await db.scalar(
            select(User)
            .options(selectinload(User.user_roles).selectinload(UserRole.role))
            .where(User.id == user.id)
        )
        assert loaded_user is not None

        tokens = await _issue_tokens(db, loaded_user, user_agent=user_agent, ip_address=ip_address)
        return AuthResponse(user=_build_user_response(loaded_user), tokens=tokens)
    except IntegrityError as exc:
        await db.rollback()
        raise ConflictException("El nombre de usuario o correo electrónico ya está registrado") from exc


# Valida las credenciales e inicia una sesión.
async def login_user(
    db: AsyncSession,
    data: LoginRequest,
    user_agent: str | None = None,
    ip_address: str | None = None,
) -> AuthResponse:
    stmt = (
        select(User)
        .options(selectinload(User.user_roles).selectinload(UserRole.role))
        .where(or_(User.email == data.login, User.username == data.login))
    )
    user = await db.scalar(stmt)

    password_ok = verify_password(data.password, user.hashed_password if user is not None else None)
    if user is None or not password_ok:
        raise UnauthorizedException("Credenciales inválidas")

    if not user.is_active:
        raise UnauthorizedException("La cuenta está desactivada")

    tokens = await _issue_tokens(db, user, user_agent=user_agent, ip_address=ip_address)
    return AuthResponse(user=_build_user_response(user), tokens=tokens)


# Renueva los tokens de la sesión.
async def refresh_tokens(
    db: AsyncSession,
    data: RefreshTokenRequest,
    user_agent: str | None = None,
    ip_address: str | None = None,
) -> TokenPairResponse:
    token_hash = hash_token(data.refresh_token)
    stmt = (
        select(RefreshToken)
        .options(
            selectinload(RefreshToken.user)
            .selectinload(User.user_roles)
            .selectinload(UserRole.role)
        )
        .where(RefreshToken.token_hash == token_hash)
        .with_for_update()
    )
    record = await db.scalar(stmt)

    if record is None:
        raise UnauthorizedException("Refresh token inválido o revocado")

    if record.revoked:
        # Ante reuso de un token ya rotado, revoca todas las sesiones activas del usuario.
        await db.execute(
            update(RefreshToken)
            .where(RefreshToken.user_id == record.user_id, RefreshToken.revoked.is_(False))
            .values(revoked=True)
        )
        await db.commit()
        raise UnauthorizedException("Refresh token inválido o revocado")

    if record.expires_at <= datetime.now(timezone.utc):
        raise UnauthorizedException("El refresh token ha expirado")

    user = record.user
    if user is None or not user.is_active:
        raise UnauthorizedException("Usuario inválido o inactivo")

    # Invalida el token anterior antes de emitir su reemplazo para impedir que vuelva a usarse.
    record.revoked = True
    await db.flush()

    return await _issue_tokens(db, user, user_agent=user_agent, ip_address=ip_address)


# Cierra la sesión y revoca su token de renovación.
async def logout_user(db: AsyncSession, data: LogoutRequest) -> None:
    token_hash = hash_token(data.refresh_token)
    record = await db.scalar(select(RefreshToken).where(RefreshToken.token_hash == token_hash))
    if record is not None and not record.revoked:
        record.revoked = True
        await db.commit()


# Gestiona la operación correspondiente del módulo de autenticación.
async def request_password_reset(db: AsyncSession, email: str) -> None:
    user = await db.scalar(select(User).where(User.email == email, User.is_active.is_(True)))
    if user is None:
        return

    now = datetime.now(timezone.utc)
    active_tokens = await db.scalars(
        select(AuthActionToken).where(
            AuthActionToken.user_id == user.id,
            AuthActionToken.purpose == "password_reset",
            AuthActionToken.used_at.is_(None),
        )
    )
    for old_token in active_tokens:
        old_token.used_at = now

    raw_token = generate_opaque_token()
    db.add(AuthActionToken(
        user_id=user.id,
        token_hash=hash_token(raw_token),
        purpose="password_reset",
        expires_at=now + timedelta(hours=1),
    ))
    await db.commit()
    try:
        await send_password_reset_email(user.email, user.username, raw_token)
    except Exception:
        # Registra el fallo internamente sin exponer si el correo existe ni el estado SMTP.
        logger.exception("No se pudo enviar el correo de recuperación para user_id=%s", user.id)


# Gestiona la operación correspondiente del módulo de autenticación.
async def reset_password(db: AsyncSession, token: str, password: str) -> None:
    now = datetime.now(timezone.utc)
    action = await db.scalar(
        select(AuthActionToken)
        .where(
            AuthActionToken.token_hash == hash_token(token),
            AuthActionToken.purpose == "password_reset",
            AuthActionToken.used_at.is_(None),
            AuthActionToken.expires_at > now,
        )
        .with_for_update()
    )
    if action is None:
        raise UnauthorizedException("El enlace de recuperación no es válido o ya expiró")

    user = await db.get(User, action.user_id)
    if user is None or not user.is_active:
        raise UnauthorizedException("El enlace de recuperación no es válido o ya expiró")

    action.used_at = now
    user.hashed_password = hash_password(password)
    refresh_tokens = await db.scalars(
        select(RefreshToken).where(RefreshToken.user_id == user.id, RefreshToken.revoked.is_(False))
    )
    for refresh_token in refresh_tokens:
        refresh_token.revoked = True
    await db.commit()
