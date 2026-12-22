# Middleware de límite de tasa respaldado por Redis para proteger rutas sensibles.
from dataclasses import dataclass
from fastapi.responses import JSONResponse
from redis.exceptions import RedisError
from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint
from starlette.requests import Request
from starlette.responses import Response

from app.core.config import settings
from app.core.logging import get_logger
from app.core.redis import get_redis
from app.shared.dependencies import get_client_ip

logger = get_logger(__name__)

_INCREMENT_WITH_EXPIRY = """
local count = redis.call('INCR', KEYS[1])
if count == 1 then
  redis.call('EXPIRE', KEYS[1], ARGV[1])
end
return count
"""


@dataclass(frozen=True, slots=True)
class RateRule:
    bucket: str
    limit: int
    window_seconds: int


def _match_rule(method: str, path: str) -> RateRule | None:
    upper = method.upper()
    if upper == "OPTIONS" or not path.startswith("/api/v1/"):
        return None
    strict_limit = max(1, settings.RATE_LIMIT_STRICT_PER_MINUTE)
    global_limit = max(1, settings.RATE_LIMIT_GLOBAL_PER_MINUTE)

    strict_routes = {
        ("POST", "/api/v1/auth/login"): "auth_login",
        ("POST", "/api/v1/auth/register"): "auth_register",
        ("POST", "/api/v1/auth/password-reset/request"): "auth_reset_req",
        ("POST", "/api/v1/auth/password-reset/confirm"): "auth_reset_cfm",
        ("POST", "/api/v1/auth/email-verification/request"): "auth_verify_req",
        ("POST", "/api/v1/auth/email-verification/confirm"): "auth_verify_cfm",
        ("POST", "/api/v1/moderation/reports"): "reports",
    }
    bucket = strict_routes.get((upper, path))
    if bucket is not None:
        return RateRule(bucket, strict_limit, 60)

    if upper == "POST" and (
        path.endswith("/pages")
        or path.endswith("/assets")
        or path == "/api/v1/users/me/asset"
        or path == "/api/v1/auth/refresh"
    ):
        return RateRule("sensitive_write", max(strict_limit * 3, 30), 60)

    return RateRule("api_global", global_limit, 60)


class RateLimitMiddleware(BaseHTTPMiddleware):
    # Aplica cuotas por IP y endpoint usando Redis; si Redis falla, degrada sin bloquear.
    async def dispatch(self, request: Request, call_next: RequestResponseEndpoint) -> Response:
        if not settings.RATE_LIMIT_ENABLED:
            return await call_next(request)

        rule = _match_rule(request.method, request.url.path)
        if rule is None:
            return await call_next(request)

        client_ip = get_client_ip(request)
        key = f"rl:{rule.bucket}:{client_ip}"
        try:
            redis = await get_redis()
            count = int(await redis.eval(_INCREMENT_WITH_EXPIRY, 1, key, rule.window_seconds))
            if count > rule.limit:
                ttl = await redis.ttl(key)
                retry_after = max(int(ttl or rule.window_seconds), 1)
                return JSONResponse(
                    status_code=429,
                    content={
                        "error": {
                            "code": "rate_limit_exceeded",
                            "message": "Demasiadas solicitudes. Intenta de nuevo en unos momentos.",
                        }
                    },
                    headers={"Retry-After": str(retry_after)},
                )
        except RedisError:
            logger.warning("Rate limit omitido por indisponibilidad de Redis", exc_info=True)

        return await call_next(request)
