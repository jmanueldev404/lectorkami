# Gestiona la conexión asíncrona a Redis para tareas y métricas temporales.
import hashlib
import time

from redis.asyncio import Redis, from_url
from redis.exceptions import RedisError

from app.core.config import settings
from app.core.logging import get_logger

# Cliente Redis compartido y logger del módulo.
redis_client: Redis | None = None
logger = get_logger(__name__)


# Abre el cliente Redis al iniciar la aplicación y verifica conexión.
async def init_redis() -> Redis:
    global redis_client

    # Crea la instancia del cliente solo si aún no existe.
    if redis_client is None:
        redis_client = from_url(settings.REDIS_URL, decode_responses=True)

    # Comprueba conectividad sin tumbar la API si Redis no responde.
    try:
        await redis_client.ping()
        logger.info("Conexión con Redis establecida")
    except RedisError:
        logger.warning(
            "Redis no está disponible; algunas funciones operarán degradadas",
            exc_info=True,
        )

    return redis_client


# Cierra la conexión a Redis al detener la aplicación.
async def close_redis() -> None:
    global redis_client

    # Libera recursos y limpia la referencia global.
    if redis_client is not None:
        await redis_client.aclose()
        redis_client = None


# Devuelve el cliente Redis activo e inicializa si hace falta.
async def get_redis() -> Redis:
    if redis_client is None:
        return await init_redis()
    return redis_client


# Identificador estable de un token de acceso para la lista de revocación.
def _access_token_revocation_id(raw_token: str, payload: dict) -> str:
    jti = payload.get("jti")
    if jti:
        return str(jti)
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


# Invalida un access token hasta su expiración (usado al cerrar sesión).
async def revoke_access_token(raw_token: str, payload: dict) -> None:
    exp = payload.get("exp")
    if not exp:
        return
    ttl = max(int(float(exp) - time.time()), 1)
    key = f"revoked:access:{_access_token_revocation_id(raw_token, payload)}"
    try:
        redis = await get_redis()
        await redis.set(key, "1", ex=ttl)
    except RedisError:
        logger.warning("No se pudo registrar la revocación del access token", exc_info=True)


# Comprueba si un access token fue revocado; si Redis falla permite continuar.
async def is_access_token_revoked(raw_token: str, payload: dict) -> bool:
    exp = payload.get("exp")
    if exp and float(exp) <= time.time():
        return True
    key = f"revoked:access:{_access_token_revocation_id(raw_token, payload)}"
    try:
        redis = await get_redis()
        return bool(await redis.exists(key))
    except RedisError:
        logger.warning("No se pudo consultar la lista de revocación de tokens", exc_info=True)
        return False


# Borra las cachés editoriales de portada y ranking tras cambios de contenido.
async def invalidate_content_caches() -> None:
    patterns = ("home:feed:*", "ranking:*")
    try:
        redis = await get_redis()
        keys: list[str] = []
        for pattern in patterns:
            async for key in redis.scan_iter(match=pattern, count=200):
                keys.append(key)
        if keys:
            await redis.delete(*keys)
    except RedisError:
        logger.warning("No se pudieron invalidar las cachés de contenido", exc_info=True)


# Atajo usado tras publicar o editar obras, capítulos y métricas relacionadas.
async def invalidate_content_cache() -> None:
    await invalidate_content_caches()
