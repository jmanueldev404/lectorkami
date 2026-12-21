# Define y valida los datos de entrada y salida del módulo de autenticación.
from datetime import datetime
import uuid

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


# Define el esquema o componente RegisterRequest del módulo de autenticación.
class RegisterRequest(BaseModel):
    username: str = Field(..., min_length=3, max_length=50, pattern=r"^[a-zA-Z0-9_.-]+$")
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)

    @field_validator("username", mode="before")
    @classmethod
    def normalize_username(cls, value: str) -> str:
        return value.strip().lower() if isinstance(value, str) else value

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, value: EmailStr) -> str:
        return str(value).strip().lower()


# Define el esquema o componente LoginRequest del módulo de autenticación.
class LoginRequest(BaseModel):
    login: str = Field(..., min_length=3, max_length=255)
    password: str = Field(..., min_length=1, max_length=128)

    @field_validator("login", mode="before")
    @classmethod
    def normalize_login(cls, value: str) -> str:
        return value.strip() if isinstance(value, str) else value


# Define el esquema o componente RefreshTokenRequest del módulo de autenticación.
class RefreshTokenRequest(BaseModel):
    refresh_token: str = Field(..., min_length=10)


# Solicitud para reenviar el correo de verificación de cuenta.
class EmailVerificationRequest(BaseModel):
    email: EmailStr

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, value: EmailStr) -> str:
        return str(value).strip().lower()


# Confirmación del código/enlace de verificación de correo.
class EmailVerificationConfirmRequest(BaseModel):
    token: str = Field(..., min_length=20, max_length=255)


# Define el esquema o componente LogoutRequest del módulo de autenticación.
class LogoutRequest(BaseModel):
    refresh_token: str = Field(..., min_length=10)


# Define el esquema o componente PasswordResetRequest del módulo de autenticación.
class PasswordResetRequest(BaseModel):
    email: EmailStr

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, value: EmailStr) -> str:
        return str(value).strip().lower()


# Define el esquema o componente PasswordResetConfirmRequest del módulo de autenticación.
class PasswordResetConfirmRequest(BaseModel):
    token: str = Field(..., min_length=20, max_length=255)
    password: str = Field(..., min_length=8, max_length=128)


# Define el esquema o componente TokenPairResponse del módulo de autenticación.
# El refresh token viaja en una cookie HttpOnly y no se expone en el cuerpo JSON.
class TokenPairResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int


# Define el esquema o componente UserReadResponse del módulo de autenticación.
class UserReadResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    uuid: uuid.UUID
    username: str
    email: str
    avatar_url: str | None = None
    banner_url: str | None = None
    bio: str | None = None
    is_active: bool
    is_verified: bool
    email_verified: bool
    roles: list[str] = []
    created_at: datetime


# Define el esquema o componente AuthResponse del módulo de autenticación.
class AuthResponse(BaseModel):
    user: UserReadResponse
    tokens: TokenPairResponse
