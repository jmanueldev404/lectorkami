# Crea la aplicación FastAPI y conecta ciclo de vida, middlewares y rutas.
from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text

from app.api.v1 import api_router
from app.core.config import settings
from app.core.database import AsyncSessionLocal, engine
from app.core.exceptions import AppException
from app.core.logging import get_logger, setup_logging
from app.core.redis import check_redis_health, close_redis, init_redis
from app.core.version import VERSION
from app.middleware.rate_limit import RateLimitMiddleware
from app.middleware.request_id import RequestIdMiddleware

# Inicializa el sistema de logs antes de crear la app y sus dependencias.
setup_logging()
logger = get_logger(__name__)


# Gestiona inicio y cierre de recursos externos junto al ciclo de vida de FastAPI.
@asynccontextmanager
async def lifespan(app: FastAPI):
    if len(settings.JWT_SECRET_KEY) < 32:
        logger.warning("JWT_SECRET_KEY tiene menos de 32 caracteres; usa una clave más robusta en producción")
    # Abre o prepara la conexión con Redis/Valkey al arrancar.
    await init_redis()
    yield
    # Libera conexiones del pool de base de datos y cierra Redis al apagar.
    await engine.dispose()
    await close_redis()


# Instancia principal de la API de LectorKami.
app = FastAPI(
    title="LectorKami",
    description="API para la plataforma LectorKami",
    version=VERSION,
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json",
    lifespan=lifespan,
)


# Traduce excepciones de dominio (AppException) a respuestas JSON uniformes.
@app.exception_handler(AppException)
async def app_exception_handler(request: Request, exc: AppException) -> JSONResponse:
    content: dict[str, Any] = {
        "error": {
            "code": exc.code,
            "message": exc.message,
        }
    }
    if exc.details is not None:
        content["error"]["details"] = exc.details
    return JSONResponse(status_code=exc.status_code, content=content)

@app.get("/")
def read_root():
    return {"message": "LectorKami API is running.",
            "status": "ok",
            "version": VERSION,
            "description": "API de la plataforma LectorKami"
            }


# Endpoint ligero de salud para monitoreo de base de datos y Redis.
@app.get("/health", tags=["health"])
async def health_check() -> JSONResponse:
    db_ok = False
    try:
        async with AsyncSessionLocal() as session:
            await session.execute(text("SELECT 1"))
            db_ok = True
    except Exception:
        logger.warning("Fallo de verificación de PostgreSQL en /health", exc_info=True)

    redis_ok = await check_redis_health()
    status_code = 200 if db_ok else 503
    return JSONResponse(
        status_code=status_code,
        content={
            "status": "ok" if (db_ok and redis_ok) else ("degraded" if db_ok else "unhealthy"),
            "database": "ok" if db_ok else "unavailable",
            "redis": "ok" if redis_ok else "unavailable",
        },
    )


_cors_origins = settings.cors_origins_list
_allow_credentials = "*" not in _cors_origins

# Registra CORS para permitir peticiones desde el frontend configurado.
app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins,
    allow_credentials=_allow_credentials,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-Request-ID"],
)

# Monta todas las rutas de la versión 1 de la API bajo /api/v1.
app.include_router(api_router)

# Protege rutas sensibles contra abuso mediante límites por IP en Redis.
app.add_middleware(RateLimitMiddleware)

# Agrega un identificador único a cada solicitud para facilitar su seguimiento en logs.
app.add_middleware(RequestIdMiddleware)
