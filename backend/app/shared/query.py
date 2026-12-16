"""Ayudas para consultas SQLAlchemy compartidas entre módulos."""

from typing import Any

from sqlalchemy import Select, func, select
from sqlalchemy.ext.asyncio import AsyncSession


async def count_statement_rows(db: AsyncSession, statement: Select[Any]) -> int:
    """Cuenta el resultado filtrado sin arrastrar ordenamientos a la subconsulta."""
    count_statement = select(func.count()).select_from(statement.order_by(None).subquery())
    return int((await db.scalar(count_statement)) or 0)
