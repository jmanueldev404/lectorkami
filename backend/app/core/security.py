# Utilidades de hash de contraseñas, tokens JWT de acceso y tokens opacos.
from datetime import datetime, timedelta, timezone
import hashlib
import secrets
from typing import Any

import jwt
from pwdlib import PasswordHash
from pwdlib.exceptions import UnknownHashError
from pwdlib.hashers.argon2 import Argon2Hasher

from app.core.config import settings

# Instancia del hasher Argon2 para contraseñas.
password_hash = PasswordHash((Argon2Hasher(),))
# Hash ficticio para igualar tiempos de respuesta cuando el usuario no existe en /login.
_DUMMY_PASSWORD_HASH = password_hash.hash("lectorkami-dummy-timing-guard")


# Genera el hash Argon2 de una contraseña en texto plano.
def hash_password(password: str) -> str:
    return password_hash.hash(password)


# Verifica si una contraseña en texto plano coincide con su hash sin lanzar por hashes corruptos.
def verify_password(plain_password: str, hashed_password: str | None) -> bool:
    target_hash = hashed_password or _DUMMY_PASSWORD_HASH
    try:
        matched = password_hash.verify(plain_password, target_hash)
    except (UnknownHashError, ValueError, TypeError):
        return False
    return bool(hashed_password) and matched


# Crea un token JWT de acceso firmado con expiración y claims opcionales.
def create_access_token(subject: str, extra_claims: dict[str, Any] | None = None) -> str:
    now = datetime.now(timezone.utc)
    expire = now + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    payload: dict[str, Any] = {
        "sub": subject,
        "type": "access",
        "iat": now,
        "exp": expire,
        "jti": secrets.token_urlsafe(16),
    }
    if extra_claims:
        payload.update(extra_claims)
    return jwt.encode(payload, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


# Valida la firma, expiración y claims obligatorios de un token JWT.
def decode_access_token(token: str) -> dict[str, Any]:
    return jwt.decode(
        token,
        settings.JWT_SECRET_KEY,
        algorithms=[settings.JWT_ALGORITHM],
        options={"require": ["exp", "sub", "iat"]},
    )


# Genera un token opaco aleatorio criptográficamente seguro.
def generate_opaque_token() -> str:
    return secrets.token_urlsafe(32)


# Aplica SHA-256 al token crudo antes de guardarlo en base de datos.
def hash_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()
