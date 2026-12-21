# Configura el logging de la aplicación y entrega loggers con nombre.
from contextvars import ContextVar
import logging
import sys

# Almacena el identificador de petición activo para propagarlo a todos los logs.
request_id_ctx: ContextVar[str] = ContextVar("request_id", default="-")


class RequestIdLogFilter(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        record.request_id = request_id_ctx.get()
        return True


# Define niveles y handlers base para la app y dependencias.
def setup_logging(level: int = logging.INFO) -> None:
    root_logger = logging.getLogger()
    root_logger.setLevel(level)

    # Evita duplicar handlers si ya fue inicializado.
    if root_logger.handlers:
        return

    # Envía los logs por stdout con formato uniforme incluyendo request_id.
    handler = logging.StreamHandler(sys.stdout)
    handler.setLevel(level)
    handler.addFilter(RequestIdLogFilter())
    formatter = logging.Formatter(
        fmt="%(asctime)s | %(levelname)-8s | %(request_id)s | %(name)s | %(message)s",
        datefmt="%Y-%m-%d %H:%M:%S",
    )
    handler.setFormatter(formatter)
    root_logger.addHandler(handler)

    # Silencia logs verbosos de librerías externas.
    logging.getLogger("botocore").setLevel(logging.WARNING)
    logging.getLogger("urllib3").setLevel(logging.WARNING)


# Obtiene un logger identificado por módulo o componente.
def get_logger(name: str) -> logging.Logger:
    return logging.getLogger(name)
