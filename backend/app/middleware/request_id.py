# Asigna un identificador único a cada petición entrante y lo propaga a logs y respuesta.
import re
import uuid

from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint
from starlette.requests import Request
from starlette.responses import Response

from app.core.logging import request_id_ctx

_REQUEST_ID_PATTERN = re.compile(r"^[a-zA-Z0-9._-]{8,64}$")


# Adjunta el ID de petición al estado de la request, al contexto de logs y a los headers de salida.
class RequestIdMiddleware(BaseHTTPMiddleware):
    # Reutiliza X-Request-ID si cumple formato seguro o genera uno nuevo en hexadecimal.
    async def dispatch(self, request: Request, call_next: RequestResponseEndpoint) -> Response:
        incoming_id = (request.headers.get("X-Request-ID") or "").strip()
        request_id = incoming_id if _REQUEST_ID_PATTERN.match(incoming_id) else uuid.uuid4().hex
        request.state.request_id = request_id

        token = request_id_ctx.set(request_id)
        try:
            response = await call_next(request)
        finally:
            request_id_ctx.reset(token)

        response.headers["X-Request-ID"] = request_id
        return response
