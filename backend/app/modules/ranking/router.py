# Define las rutas HTTP del módulo de clasificación.
from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.modules.ranking.schemas import DailyStatRead, RankingEntryRead, RankingMetric, RankingPeriod
from app.modules.ranking.service import get_work_daily_stats, get_work_ranking
from app.shared.pagination import PaginatedResponse

router = APIRouter()


@router.get("/works", response_model=PaginatedResponse[RankingEntryRead])
async def works_ranking(
    db: Annotated[AsyncSession, Depends(get_db)],
    page: int = Query(default=1, ge=1, description="Número de página"),
    page_size: int = Query(default=30, ge=1, le=30, description="Máximo 30 obras por página"),
    metric: RankingMetric = Query(default="views"),
    period: RankingPeriod = Query(default="all"),
    include_nsfw: bool = Query(default=False),
):
    return await get_work_ranking(
        db,
        metric=metric,
        period=period,
        page=page,
        page_size=page_size,
        include_nsfw=include_nsfw,
    )


@router.get("/works/{work_id}/stats", response_model=list[DailyStatRead])
async def work_stats(
    work_id: int,
    db: Annotated[AsyncSession, Depends(get_db)],
    days: int = Query(default=30, ge=1, le=365),
):
    return await get_work_daily_stats(db, work_id, days=days)
