# Define parámetros de paginación reutilizables y la estructura genérica de respuesta paginada.
from math import ceil
from typing import Generic, TypeVar

from fastapi import Query
from pydantic import BaseModel

# Tipo genérico que representa el modelo de cada elemento devuelto en la página.
T = TypeVar("T")


# Dependencia de FastAPI para validar y calcular offset/limit desde query params.
class PaginationParams:
    def __init__(
        self,
        page: int = Query(default=1, ge=1, description="Número de página"),
        page_size: int = Query(default=20, ge=1, le=100, description="Elementos por página"),
    ) -> None:
        # Almacena número de página (base 1) y tamaño de página acotado entre 1 y 100.
        self.page = page
        self.page_size = page_size

    @property
    def offset(self) -> int:
        # Calcula cuántos registros omitir antes de la página solicitada.
        return (self.page - 1) * self.page_size

    @property
    def limit(self) -> int:
        # Expone el límite máximo de registros a consultar para esta página.
        return self.page_size


# Esquema de salida estándar para listados paginados de la API.
class PaginatedResponse(BaseModel, Generic[T]):
    items: list[T]
    total: int
    page: int
    page_size: int
    total_pages: int

    @classmethod
    def create(
        cls,
        items: list[T],
        total: int,
        page: int,
        page_size: int,
    ) -> "PaginatedResponse[T]":
        # Calcula el total de páginas redondeando hacia arriba; devuelve 0 si no hay registros.
        total_pages = ceil(total / page_size) if total > 0 else 0
        return cls(
            items=items,
            total=total,
            page=page,
            page_size=page_size,
            total_pages=total_pages,
        )
