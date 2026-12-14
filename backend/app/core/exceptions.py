# Define las excepciones de dominio mapeadas a códigos HTTP y respuestas consistentes.
from typing import Any


# Guarda el mensaje, código HTTP, identificador de error y detalles opcionales.
class AppException(Exception):
    def __init__(
        self,
        message: str,
        status_code: int = 400,
        code: str = "app_error",
        details: Any | None = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.code = code
        self.details = details


class BadRequestException(AppException):
    # Solicitud con entrada inválida o inconsistente.
    def __init__(self, message: str = "Solicitud inválida", details: Any | None = None) -> None:
        # Crea una respuesta 400 para datos de solicitud inválidos.
        super().__init__(message=message, status_code=400, code="bad_request", details=details)


class UnauthorizedException(AppException):
    # Solicitud sin autenticación válida.
    def __init__(self, message: str = "No autorizado", details: Any | None = None) -> None:
        # Crea una respuesta 401 para autenticación ausente o no válida.
        super().__init__(message=message, status_code=401, code="unauthorized", details=details)


class TokenExpiredException(AppException):
    # Token de acceso o de refresco expirado.
    def __init__(self, message: str = "El token ha expirado", details: Any | None = None) -> None:
        # Crea una respuesta 401 cuando el token ya caducó.
        super().__init__(message=message, status_code=401, code="token_expired", details=details)


class InvalidTokenException(AppException):
    # Token inválido o malformado.
    def __init__(self, message: str = "Token inválido", details: Any | None = None) -> None:
        # Crea una respuesta 401 para tokens corruptos o no válidos.
        super().__init__(message=message, status_code=401, code="invalid_token", details=details)


class TwoFactorRequiredException(AppException):
    # Se requiere segundo factor de autenticación (2FA).
    def __init__(
        self,
        message: str = "Se requiere verificación en dos pasos",
        details: Any | None = None,
    ) -> None:
        # Crea una respuesta 401 indicando que falta completar el 2FA.
        super().__init__(
            message=message,
            status_code=401,
            code="two_factor_required",
            details=details,
        )


class ForbiddenException(AppException):
    # Solicitud autenticada sin permisos suficientes.
    def __init__(self, message: str = "Acceso denegado", details: Any | None = None) -> None:
        # Crea una respuesta 403 para acciones no permitidas al usuario.
        super().__init__(message=message, status_code=403, code="forbidden", details=details)


class NotFoundException(AppException):
    # Solicitud de un recurso que no existe.
    def __init__(self, message: str = "Recurso no encontrado", details: Any | None = None) -> None:
        # Crea una respuesta 404 cuando el recurso solicitado no existe.
        super().__init__(message=message, status_code=404, code="not_found", details=details)


class MethodNotAllowedException(AppException):
    # Método HTTP no permitido para el recurso.
    def __init__(self, message: str = "Método no permitido", details: Any | None = None) -> None:
        # Crea una respuesta 405 para métodos HTTP no soportados en la ruta.
        super().__init__(
            message=message,
            status_code=405,
            code="method_not_allowed",
            details=details,
        )


class ConflictException(AppException):
    # Solicitud que entra en conflicto con el estado actual del recurso.
    def __init__(self, message: str = "El recurso ya existe", details: Any | None = None) -> None:
        # Crea una respuesta 409 para duplicados o conflictos de estado.
        super().__init__(message=message, status_code=409, code="conflict", details=details)


class GoneException(AppException):
    # Recurso que existió pero ya no está disponible.
    def __init__(
        self,
        message: str = "El recurso ya no está disponible",
        details: Any | None = None,
    ) -> None:
        # Crea una respuesta 410 para recursos eliminados o dados de baja.
        super().__init__(message=message, status_code=410, code="gone", details=details)


class PayloadTooLargeException(AppException):
    # Cuerpo de la solicitud demasiado grande.
    def __init__(
        self,
        message: str = "El contenido enviado es demasiado grande",
        details: Any | None = None,
    ) -> None:
        # Crea una respuesta 413 cuando se supera el tamaño máximo permitido.
        super().__init__(
            message=message,
            status_code=413,
            code="payload_too_large",
            details=details,
        )


class UnsupportedMediaTypeException(AppException):
    # Tipo de contenido no soportado.
    def __init__(
        self,
        message: str = "Tipo de contenido no soportado",
        details: Any | None = None,
    ) -> None:
        # Crea una respuesta 415 para encabezados Content-Type no compatibles.
        super().__init__(
            message=message,
            status_code=415,
            code="unsupported_media_type",
            details=details,
        )


class UnprocessableEntityException(AppException):
    # Entidad bien formada pero semánticamente inválida.
    def __init__(
        self,
        message: str = "Entidad no procesable",
        details: Any | None = None,
    ) -> None:
        # Crea una respuesta 422 para reglas de negocio o semántica inválidas.
        super().__init__(
            message=message,
            status_code=422,
            code="unprocessable_entity",
            details=details,
        )


class ValidationException(AppException):
    # Errores de validación con detalles por campo.
    def __init__(self, message: str = "Error de validación", details: Any | None = None) -> None:
        # Crea una respuesta 422 con el detalle de campos inválidos.
        super().__init__(
            message=message,
            status_code=422,
            code="validation_error",
            details=details,
        )


class AccountLockedException(AppException):
    # Cuenta bloqueada por intentos fallidos o política de seguridad.
    def __init__(self, message: str = "Cuenta bloqueada", details: Any | None = None) -> None:
        # Crea una respuesta 423 para cuentas temporal o permanentemente bloqueadas.
        super().__init__(
            message=message,
            status_code=423,
            code="account_locked",
            details=details,
        )


class InternalServerException(AppException):
    # Error interno inesperado del servidor.
    def __init__(
        self,
        message: str = "Error interno del servidor",
        details: Any | None = None,
    ) -> None:
        # Crea una respuesta 500 para fallos inesperados del servidor.
        super().__init__(
            message=message,
            status_code=500,
            code="internal_error",
            details=details,
        )


class ServiceUnavailableException(AppException):
    # Servicio o dependencia no disponible.
    def __init__(
        self,
        message: str = "Servicio no disponible",
        details: Any | None = None,
    ) -> None:
        # Crea una respuesta 503 cuando una dependencia o servicio está caído.
        super().__init__(
            message=message,
            status_code=503,
            code="service_unavailable",
            details=details,
        )


class GatewayTimeoutException(AppException):
    # Tiempo de espera agotado en una dependencia externa.
    def __init__(
        self,
        message: str = "Tiempo de espera agotado",
        details: Any | None = None,
    ) -> None:
        # Crea una respuesta 504 ante timeouts de servicios externos.
        super().__init__(
            message=message,
            status_code=504,
            code="gateway_timeout",
            details=details,
        )
