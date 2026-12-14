# Define las rutas HTTP del módulo de autenticación.
from typing import Annotated

from fastapi import APIRouter, Depends, Request, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.auth import User
from app.modules.auth.schemas import (
    AuthResponse,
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
    request_password_reset,
    reset_password,
)
from app.shared.dependencies import get_client_ip, get_current_user

router = APIRouter()


# Registra una nueva cuenta de usuario y devuelve sesión inicial (201 Created).
@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
async def register(
    data: RegisterRequest,
    request: Request,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    # Captura IP y User-Agent para auditoría o control de sesión.
    ip = get_client_ip(request)
    ua = request.headers.get("user-agent")
    return await register_user(db, data, user_agent=ua, ip_address=ip)


# Autentica credenciales y emite tokens de acceso y refresco.
@router.post("/login", response_model=AuthResponse)
async def login(
    data: LoginRequest,
    request: Request,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    # Extrae metadatos del cliente entrante para la sesión.
    ip = get_client_ip(request)
    ua = request.headers.get("user-agent")
    return await login_user(db, data, user_agent=ua, ip_address=ip)


# Rota o renueva el par de tokens usando un token de renovación válido.
@router.post("/refresh", response_model=TokenPairResponse)
async def refresh(
    data: RefreshTokenRequest,
    request: Request,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    ip = get_client_ip(request)
    ua = request.headers.get("user-agent")
    return await refresh_tokens(db, data, user_agent=ua, ip_address=ip)


# Revoca o cierra la sesión asociada al token de renovación y responde sin cuerpo (204).
@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(
    data: LogoutRequest,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    await logout_user(db, data)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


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


# Devuelve los datos del usuario autenticado actualmente a partir del Bearer token.
@router.get("/me", response_model=UserReadResponse)
async def me(current_user: Annotated[User, Depends(get_current_user)]):
    return _build_user_response(current_user)
