# Gestiona la conexión asíncrona a Redis para tareas y métricas temporales.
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


# Verifica el estado de Redis para health checks sin lanzar excepción.
async def check_redis_health() -> bool:
    try:
        client = await get_redis()
        return bool(await client.ping())
    except RedisError:
        return False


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
