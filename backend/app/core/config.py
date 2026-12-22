# Configuración y validación de ajustes desde variables de entorno.
from pathlib import Path
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict


# Ajustes cargados desde el entorno de la aplicación.
class Settings(BaseSettings):
    # Carga valores base de .env y deja que .env.local los sobrescriba localmente.
    model_config = SettingsConfigDict(
        env_file=(
            Path(__file__).resolve().parents[2] / ".env",
            Path(__file__).resolve().parents[2] / ".env.local",
        ),
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )

    # Base de datos.
    DATABASE_URL: str
    DATABASE_POOL_SIZE: int = 5
    DATABASE_MAX_OVERFLOW: int = 10
    DATABASE_ECHO: bool = False

    # Caché, rate limiting y métricas temporales.
    REDIS_URL: str
    REDIS_TTL_VIEWS: int = 3600
    RATE_LIMIT_ENABLED: bool = True
    RATE_LIMIT_STRICT_PER_MINUTE: int = 10
    RATE_LIMIT_GLOBAL_PER_MINUTE: int = 120

    # Autenticación JWT y cookie HttpOnly para el token de renovación.
    JWT_SECRET_KEY: str
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 15
    REFRESH_TOKEN_EXPIRE_DAYS: int = 30
    REFRESH_TOKEN_COOKIE_NAME: str = "lectorkami_refresh_token"
    REFRESH_COOKIE_SECURE: bool = False
    REFRESH_COOKIE_SAMESITE: str = "lax"

    # Almacenamiento de objetos.
    STORAGE_PROVIDER: Literal["s3", "azure"] = "s3"
    STORAGE_ENDPOINT: str | None = None
    STORAGE_ACCESS_KEY: str | None = None
    STORAGE_SECRET_KEY: str | None = None
    STORAGE_CONTAINER: str
    AZURE_STORAGE_ACCOUNT_NAME: str | None = None
    AZURE_STORAGE_ACCOUNT_KEY: str | None = None
    AZURE_STORAGE_ENDPOINT: str | None = None

    # CORS, proxies confiables, correo y URL del frontend.
    EXPOSE_API_DOCS: bool = True
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"
    TRUSTED_PROXIES: str = ""
    SMTP_HOST: str | None = None
    SMTP_PORT: int = 587
    SMTP_USER: str | None = None
    SMTP_PASSWORD: str | None = None
    SMTP_FROM: str | None = None
    SMTP_USE_TLS: bool = True
    FRONTEND_URL: str = "http://localhost:5173"

    # Devuelve CORS_ORIGINS como lista limpia sin espacios.
    @property
    def cors_origins_list(self) -> list[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]

    # Devuelve IPs de proxies confiables como conjunto para resolver X-Forwarded-For.
    @property
    def trusted_proxies_set(self) -> set[str]:
        return {p.strip() for p in self.TRUSTED_PROXIES.split(",") if p.strip()}


# Instancia global de configuración.
settings = Settings()
