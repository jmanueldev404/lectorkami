# Define las rutas HTTP del módulo de autenticación.
from typing import Annotated

import jwt
from fastapi import APIRouter, Depends, Request, Response, status
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import get_db
from app.core.exceptions import UnauthorizedException
from app.core.redis import revoke_access_token
from app.core.security import decode_access_token
from app.models.auth import User
from app.modules.auth.schemas import (
    AuthResponse,
    EmailVerificationConfirmRequest,
    EmailVerificationRequest,
    LoginRequest,
    LogoutRequest,
    PasswordResetConfirmRequest,
    PasswordResetRequest,
    RefreshTokenRequest,
    RegisterRequest,
    TokenPairResponse,
    UserReadResponse,
)
from app.modules.auth.service import (
    _build_user_response,
    login_user,
    logout_user,
    refresh_tokens,
    register_user,
    request_email_verification,
    request_password_reset,
    reset_password,
    verify_email,
)
from app.shared.dependencies import bearer_scheme, get_client_ip, get_current_user

router = APIRouter()


def _refresh_cookie_options() -> dict:
    return {
        "path": "/api/v1/auth",
        "httponly": True,
        "secure": settings.REFRESH_COOKIE_SECURE,
        "samesite": settings.REFRESH_COOKIE_SAMESITE,
    }


def _set_refresh_cookie(response: Response, raw_token: str) -> None:
    response.set_cookie(
        key=settings.REFRESH_TOKEN_COOKIE_NAME,
        value=raw_token,
        max_age=settings.REFRESH_TOKEN_EXPIRE_DAYS * 24 * 60 * 60,
        **_refresh_cookie_options(),
    )


def _clear_refresh_cookie(response: Response) -> None:
    response.delete_cookie(key=settings.REFRESH_TOKEN_COOKIE_NAME, **_refresh_cookie_options())


def _extract_refresh_token(request: Request, data: RefreshTokenRequest | LogoutRequest | None) -> str | None:
    return request.cookies.get(settings.REFRESH_TOKEN_COOKIE_NAME) or (
        data.refresh_token if data is not None else None
    )


def _validate_cookie_origin(request: Request) -> None:
    """Protege endpoints basados en cookie verificando el header Origin cuando está presente."""
    origin = request.headers.get("origin")
    if not origin:
        return
    allowed = settings.cors_origins_list
    if "*" in allowed:
        return
    if origin not in allowed:
        raise UnauthorizedException("Origen no autorizado")


# Registra una nueva cuenta de usuario y devuelve sesión inicial (201 Created).
@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
async def register(
    data: RegisterRequest,
    request: Request,
    response: Response,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    ip = get_client_ip(request)
    ua = request.headers.get("user-agent")
    auth_response, raw_refresh = await register_user(db, data, user_agent=ua, ip_address=ip)
    _set_refresh_cookie(response, raw_refresh)
    return auth_response


# Autentica credenciales y emite tokens de acceso y refresco.
@router.post("/login", response_model=AuthResponse)
async def login(
    data: LoginRequest,
    request: Request,
    response: Response,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    ip = get_client_ip(request)
    ua = request.headers.get("user-agent")
    auth_response, raw_refresh = await login_user(db, data, user_agent=ua, ip_address=ip)
    _set_refresh_cookie(response, raw_refresh)
    return auth_response


# Rota o renueva el par de tokens usando la cookie HttpOnly o un token en el cuerpo.
@router.post("/refresh", response_model=TokenPairResponse)
async def refresh(
    request: Request,
    response: Response,
    db: Annotated[AsyncSession, Depends(get_db)],
    data: RefreshTokenRequest | None = None,
):
    if request.cookies.get(settings.REFRESH_TOKEN_COOKIE_NAME):
        _validate_cookie_origin(request)
    raw_refresh = _extract_refresh_token(request, data)
    if not raw_refresh:
        raise UnauthorizedException("Refresh token inválido o revocado")
    ip = get_client_ip(request)
    ua = request.headers.get("user-agent")
    tokens, new_raw_refresh = await refresh_tokens(
        db, raw_refresh, user_agent=ua, ip_address=ip
    )
    _set_refresh_cookie(response, new_raw_refresh)
    return tokens


# Revoca el refresh token, el access token actual y limpia la cookie de sesión.
@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(
    request: Request,
    db: Annotated[AsyncSession, Depends(get_db)],
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)] = None,
    data: LogoutRequest | None = None,
):
    if request.cookies.get(settings.REFRESH_TOKEN_COOKIE_NAME):
        _validate_cookie_origin(request)
    if credentials is not None and credentials.scheme.lower() == "bearer":
        try:
            payload = decode_access_token(credentials.credentials)
            if payload.get("type") == "access":
                await revoke_access_token(credentials.credentials, payload)
        except jwt.PyJWTError:
            pass

    raw_refresh = _extract_refresh_token(request, data)
    if raw_refresh:
        await logout_user(db, raw_refresh)

    response = Response(status_code=status.HTTP_204_NO_CONTENT)
    _clear_refresh_cookie(response)
    return response


# Inicia el flujo de recuperación de contraseña respondiendo 202 sin revelar si el email existe.
@router.post("/password-reset/request", status_code=status.HTTP_202_ACCEPTED)
async def password_reset_request(
    data: PasswordResetRequest,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    await request_password_reset(db, str(data.email))
    return {"message": "Si el correo está registrado, recibirás un enlace para recuperar tu contraseña."}


# Confirma el restablecimiento aplicando la nueva contraseña con un token de un solo uso.
@router.post("/password-reset/confirm", status_code=status.HTTP_204_NO_CONTENT)
async def password_reset_confirm(
    data: PasswordResetConfirmRequest,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    await reset_password(db, data.token, data.password)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# Reenvía el correo de verificación de cuenta sin revelar si el email existe.
@router.post("/email-verification/request", status_code=status.HTTP_202_ACCEPTED)
async def email_verification_request(
    data: EmailVerificationRequest,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    await request_email_verification(db, str(data.email))
    return {"message": "Si el correo está registrado y sin verificar, recibirás un nuevo enlace."}


# Confirma la verificación del correo con el token recibido por enlace.
@router.post("/email-verification/confirm", status_code=status.HTTP_204_NO_CONTENT)
async def email_verification_confirm(
    data: EmailVerificationConfirmRequest,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    await verify_email(db, data.token)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# Devuelve los datos del usuario autenticado actualmente a partir del Bearer token.
@router.get("/me", response_model=UserReadResponse)
async def me(current_user: Annotated[User, Depends(get_current_user)]):
    return _build_user_response(current_user)
