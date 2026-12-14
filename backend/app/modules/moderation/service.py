# Implementa la lógica de negocio del módulo de moderación.
from datetime import datetime, timezone

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import ConflictException, NotFoundException
from app.models.auth import User
from app.models.chapters import Chapter
from app.models.community import Comment
from app.models.moderation import Report
from app.models.notifications import Notification
from app.models.platform import AuditLog
from app.models.scans import ScanGroup
from app.models.works import Work
from app.modules.moderation.schemas import ReportCreateRequest, ReportRead, ReportReviewRequest, ReportStatus
from app.shared.pagination import PaginatedResponse

_TARGET_MODELS = {
    "work": Work,
    "chapter": Chapter,
    "comment": Comment,
    "user": User,
    "scan_group": ScanGroup,
}


# Verifica que la entidad objetivo del reporte exista antes de registrar el caso.
async def _ensure_target_exists(db: AsyncSession, target_type: str, target_id: int) -> None:
    model = _TARGET_MODELS.get(target_type)
    if model is None:
        raise NotFoundException("Recurso objetivo no encontrado")
    exists = await db.scalar(select(model.id).where(model.id == target_id))
    if exists is None:
        raise NotFoundException("El contenido reportado no existe")


# Crea un registro nuevo.
async def create_report(
    db: AsyncSession,
    reporter_id: int,
    data: ReportCreateRequest,
) -> ReportRead:
    await _ensure_target_exists(db, data.target_type, data.target_id)

    report = Report(
        reporter_id=reporter_id,
        target_type=data.target_type,
        target_id=data.target_id,
        reason=data.reason.strip(),
        details=data.details.strip() if data.details else None,
        status="pending",
    )
    db.add(report)
    try:
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        raise ConflictException("Ya tienes un reporte abierto para este contenido") from exc

    await db.refresh(report)
    return ReportRead.model_validate(report)


# Lista los registros disponibles.
async def list_reports(
    db: AsyncSession,
    *,
    page: int,
    page_size: int,
    status_filter: ReportStatus | None = None,
    target_type: str | None = None,
) -> PaginatedResponse[ReportRead]:
    base_query = select(Report)
    if status_filter is not None:
        base_query = base_query.where(Report.status == status_filter)
    if target_type is not None:
        base_query = base_query.where(Report.target_type == target_type)

    total = int(
        (await db.scalar(select(func.count()).select_from(base_query.subquery()))) or 0
    )

    rows = await db.scalars(
        base_query.order_by(Report.created_at.desc(), Report.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    items = [ReportRead.model_validate(r) for r in rows.all()]
    return PaginatedResponse.create(items=items, total=total, page=page, page_size=page_size)


# Revisa y actualiza el estado de la solicitud.
async def review_report(
    db: AsyncSession,
    report_id: int,
    resolver_id: int,
    data: ReportReviewRequest,
) -> ReportRead:
    report = await db.scalar(select(Report).where(Report.id == report_id))
    if report is None:
        raise NotFoundException("Reporte no encontrado")

    previous_status = report.status
    report.status = data.status
    report.resolved_by = resolver_id
    report.resolved_at = datetime.now(timezone.utc) if data.status in ("resolved", "dismissed") else None

    db.add(
        AuditLog(
            actor_id=resolver_id,
            action=f"report_{data.status}",
            target_type=report.target_type,
            target_id=report.target_id,
            metadata_={
                "report_id": report.id,
                "previous_status": previous_status,
                "new_status": data.status,
            },
        )
    )

    if data.status in ("resolved", "dismissed") and previous_status != data.status:
        status_label = "resuelto" if data.status == "resolved" else "descartado"
        db.add(
            Notification(
                user_id=report.reporter_id,
                type="report_resolved",
                category="system",
                title="Actualización sobre tu reporte",
                message=f"Tu reporte #{report.id} fue marcado como {status_label}.",
            )
        )

    await db.commit()
    await db.refresh(report)
    return ReportRead.model_validate(report)
