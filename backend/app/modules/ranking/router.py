# Define las rutas HTTP del módulo de clasificación.
from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.modules.ranking.schemas import DailyStatRead, RankingEntryRead, RankingMetric, RankingPeriod
from app.modules.ranking.service import get_work_daily_stats, get_work_ranking
from app.shared.pagination import PaginatedResponse, PaginationParams

router = APIRouter()


# Gestiona la operación correspondiente del módulo de clasificación.
@router.get("/works", response_model=PaginatedResponse[RankingEntryRead])
async def works_ranking(
    db: Annotated[AsyncSession, Depends(get_db)],
    pagination: Annotated[PaginationParams, Depends()],
    metric: RankingMetric = Query(default="views"),
    period: RankingPeriod = Query(default="all"),
    include_nsfw: bool = Query(default=False),
):
    return await get_work_ranking(
        db,
        metric=metric,
        period=period,
        page=pagination.page,
        page_size=pagination.page_size,
        include_nsfw=include_nsfw,
    )


# Gestiona la operación correspondiente del módulo de clasificación.
@router.get("/works/{work_id}/stats", response_model=list[DailyStatRead])
async def work_stats(
    work_id: int,
    db: Annotated[AsyncSession, Depends(get_db)],
    days: int = Query(default=30, ge=1, le=365),
):
    return await get_work_daily_stats(db, work_id, days=days)
