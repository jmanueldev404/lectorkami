# Define las rutas HTTP del módulo de moderación.
from typing import Annotated

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.auth import User
from app.modules.moderation.schemas import (
    ReportCreateRequest,
    ReportRead,
    ReportReviewRequest,
    ReportStatus,
    ReportTargetType,
)
from app.modules.moderation.service import create_report, list_reports, review_report
from app.shared.dependencies import get_current_user, require_roles
from app.shared.pagination import PaginatedResponse, PaginationParams

router = APIRouter()


# Gestiona la operación correspondiente del módulo de moderación.
@router.post("/reports", response_model=ReportRead, status_code=status.HTTP_201_CREATED)
async def submit_report(
    data: ReportCreateRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    return await create_report(db, current_user.id, data)


# Obtiene el registro solicitado.
@router.get(
    "/reports",
    response_model=PaginatedResponse[ReportRead],
    dependencies=[Depends(require_roles("moderator", "admin"))],
)
async def get_reports(
    db: Annotated[AsyncSession, Depends(get_db)],
    pagination: Annotated[PaginationParams, Depends()],
    status_filter: ReportStatus | None = Query(default=None, alias="status"),
    target_type: ReportTargetType | None = Query(default=None),
):
    return await list_reports(
        db,
        page=pagination.page,
        page_size=pagination.page_size,
        status_filter=status_filter,
        target_type=target_type,
    )


# Actualiza un registro existente.
@router.patch(
    "/reports/{report_id}",
    response_model=ReportRead,
    dependencies=[Depends(require_roles("moderator", "admin"))],
)
async def update_report(
    report_id: int,
    data: ReportReviewRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    return await review_report(db, report_id, current_user.id, data)
