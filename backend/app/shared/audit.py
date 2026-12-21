# Registra acciones relevantes en la tabla audit_log dentro de la transacción activa.
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.models.platform import AuditLog


def record_audit(
    db: AsyncSession,
    *,
    actor_id: int | None,
    action: str,
    target_type: str | None = None,
    target_id: int | None = None,
    metadata: dict[str, Any] | None = None,
) -> None:
    db.add(
        AuditLog(
            actor_id=actor_id,
            action=action,
            target_type=target_type,
            target_id=target_id,
            metadata_=metadata,
        )
    )
