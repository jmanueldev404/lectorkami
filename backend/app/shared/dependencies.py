# Proporciona dependencias reutilizables de autenticación y autorización (RBAC) para rutas FastAPI.
from typing import Annotated

from fastapi import Depends, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
import jwt
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import settings
from app.core.database import get_db
from app.core.exceptions import ForbiddenException, UnauthorizedException
from app.core.redis import is_access_token_revoked
from app.core.security import decode_access_token
from app.models.auth import User, UserRole


# Resuelve la IP real del cliente respetando proxies confiables configurados en TRUSTED_PROXIES.
def get_client_ip(request: Request) -> str:
    peer_ip = request.client.host if request.client else "unknown"
    trusted = settings.trusted_proxies_set
    if trusted and peer_ip in trusted:
        forwarded_for = request.headers.get("x-forwarded-for")
        if forwarded_for:
            first_hop = forwarded_for.split(",")[0].strip()
            if first_hop:
                return first_hop[:45]
        real_ip = (request.headers.get("x-real-ip") or "").strip()
        if real_ip:
            return real_ip[:45]
    return peer_ip[:45]

# Extrae el token Bearer sin lanzar error automático de FastAPI para devolver nuestra excepción uniforme.
bearer_scheme = HTTPBearer(auto_error=False)


# Resuelve y valida el usuario autenticado a partir del JWT de acceso en la cabecera Authorization.
async def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> User:
    # Exige esquema HTTP Bearer válido.
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise UnauthorizedException("Token de autenticación faltante o inválido")

    # Decodifica el JWT y distingue entre token expirado y token malformado/inválido.
    try:
        payload = decode_access_token(credentials.credentials)
    except jwt.ExpiredSignatureError:
        raise UnauthorizedException("El token ha expirado")
    except jwt.PyJWTError:
        raise UnauthorizedException("Token inválido")

    # Verifica que sea un token de acceso ("access") y contenga sujeto ("sub").
    if payload.get("type") != "access" or not payload.get("sub"):
        raise UnauthorizedException("Tipo de token inválido")

    # Rechaza tokens revocados por cierre de sesión aunque aún no hayan expirado.
    if await is_access_token_revoked(credentials.credentials, payload):
        raise UnauthorizedException("Token revocado")

    # Convierte el identificador de usuario ("sub") a entero.
    try:
        user_id = int(payload["sub"])
    except (ValueError, TypeError):
        raise UnauthorizedException("Sujeto de token inválido")

    # Carga al usuario junto con sus roles y asignaciones mediante selectinload para uso asíncrono.
    stmt = (
        select(User)
        .options(selectinload(User.user_roles).selectinload(UserRole.role))
        .where(User.id == user_id)
    )
    user = await db.scalar(stmt)

    # Rechaza cuentas inexistentes o desactivadas.
    if user is None or not user.is_active:
        raise UnauthorizedException("Usuario no encontrado o inactivo")

    return user


# Resuelve el usuario actual cuando la autenticación es opcional (por ejemplo, endpoints públicos con estado).
async def get_optional_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> User | None:
    if credentials is None:
        return None
    try:
        return await get_current_user(credentials=credentials, db=db)
    except UnauthorizedException:
        return None


# Fábrica de dependencias que exige que el usuario autenticado posea al menos uno de los roles permitidos.
def require_roles(*allowed_roles: str):
    async def _role_checker(
        current_user: Annotated[User, Depends(get_current_user)],
    ) -> User:
        # Recolecta los nombres de rol cargados en la relación user_roles -> role.
        user_role_names = {
            ur.role.name
            for ur in getattr(current_user, "user_roles", [])
            if getattr(ur, "role", None) is not None
        }
        # Comprueba intersección entre los roles del usuario y los permitidos en la ruta.
        if not user_role_names.intersection(allowed_roles):
            raise ForbiddenException("No tienes permisos suficientes para esta acción")
        return current_user

    return _role_checker
