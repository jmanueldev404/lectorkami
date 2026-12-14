# Implementa la lógica de negocio del módulo de clasificación.
from datetime import date, datetime, timedelta, timezone

from redis.exceptions import RedisError
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.exceptions import NotFoundException
from app.core.logging import get_logger
from app.core.redis import get_redis
from app.models.ranking import WorkDailyStat
from app.models.works import Work, WorkGenre
from app.modules.ranking.schemas import DailyStatRead, RankingEntryRead, RankingMetric, RankingPeriod
from app.modules.works.service import _to_summary, get_latest_chapter_numbers
from app.shared.pagination import PaginatedResponse

logger = get_logger(__name__)
RANKING_CACHE_TTL_SECONDS = 60


# Gestiona la operación correspondiente del módulo de clasificación.
def _period_start_date(period: RankingPeriod) -> date | None:
    today = datetime.now(timezone.utc).date()
    if period == "day":
        return today
    if period == "week":
        return today - timedelta(days=7)
    if period == "month":
        return today - timedelta(days=30)
    return None


# Obtiene el registro solicitado.
async def get_work_ranking(
    db: AsyncSession,
    *,
    metric: RankingMetric = "views",
    period: RankingPeriod = "all",
    page: int = 1,
    page_size: int = 20,
    include_nsfw: bool = False,
) -> PaginatedResponse[RankingEntryRead]:
    cache_key = f"ranking:{metric}:{period}:{page}:{page_size}:nsfw:{int(include_nsfw)}"
    try:
        redis = await get_redis()
        cached = await redis.get(cache_key)
        if cached:
            return PaginatedResponse[RankingEntryRead].model_validate_json(cached)
    except (RedisError, ValueError):
        logger.debug("Caché Redis omitida para ranking", exc_info=True)

    start_date = _period_start_date(period)

    if metric in ("views", "trending") and start_date is not None:
        agg_subq = (
            select(
                WorkDailyStat.work_id.label("work_id"),
                func.coalesce(func.sum(WorkDailyStat.views_count), 0).label("p_views"),
                func.coalesce(func.sum(WorkDailyStat.bookmarks_gained), 0).label("p_bookmarks"),
            )
            .where(WorkDailyStat.stat_date >= start_date)
            .group_by(WorkDailyStat.work_id)
            .subquery()
        )

        base_stmt = (
            select(
                Work,
                func.coalesce(agg_subq.c.p_views, 0).label("p_views"),
                func.coalesce(agg_subq.c.p_bookmarks, 0).label("p_bookmarks"),
            )
            .outerjoin(agg_subq, Work.id == agg_subq.c.work_id)
            .where(Work.is_published.is_(True))
        )
        if not include_nsfw:
            base_stmt = base_stmt.where(Work.is_nsfw.is_(False))

        total = int(
            (await db.scalar(select(func.count()).select_from(base_stmt.subquery()))) or 0
        )

        order_col = (
            (func.coalesce(agg_subq.c.p_views, 0) + func.coalesce(agg_subq.c.p_bookmarks, 0) * 5).desc()
            if metric == "trending"
            else func.coalesce(agg_subq.c.p_views, 0).desc()
        )

        rows = (
            await db.execute(
                base_stmt.options(selectinload(Work.work_genres).selectinload(WorkGenre.genre))
                .order_by(order_col, Work.views_count.desc(), Work.id.desc())
                .offset((page - 1) * page_size)
                .limit(page_size)
            )
        ).unique().all()

        latest_numbers = await get_latest_chapter_numbers(db, [row.Work.id for row in rows])
        start_rank = (page - 1) * page_size + 1
        items = [
            RankingEntryRead(
                rank=start_rank + idx,
                period_views=int(row.p_views or 0),
                period_bookmarks=int(row.p_bookmarks or 0),
                work=_to_summary(row.Work, latest_chapter_number=latest_numbers.get(row.Work.id)),
            )
            for idx, row in enumerate(rows)
        ]
        result = PaginatedResponse.create(items=items, total=total, page=page, page_size=page_size)
    else:
        base_query = select(Work).where(Work.is_published.is_(True))
        if not include_nsfw:
            base_query = base_query.where(Work.is_nsfw.is_(False))

        total = int(
            (await db.scalar(select(func.count()).select_from(base_query.subquery()))) or 0
        )

        if metric == "rating":
            order_clauses = [Work.rating_avg.desc(), Work.rating_count.desc(), Work.id.desc()]
        elif metric == "bookmarks":
            order_clauses = [Work.bookmarks_count.desc(), Work.id.desc()]
        else:
            order_clauses = [Work.views_count.desc(), Work.id.desc()]

        works = list(
            (
                await db.scalars(
                    base_query.options(selectinload(Work.work_genres).selectinload(WorkGenre.genre))
                    .order_by(*order_clauses)
                    .offset((page - 1) * page_size)
                    .limit(page_size)
                )
            )
            .unique()
            .all()
        )
        latest_numbers = await get_latest_chapter_numbers(db, [w.id for w in works])

        start_rank = (page - 1) * page_size + 1
        items = [
            RankingEntryRead(
                rank=start_rank + idx,
                work=_to_summary(w, latest_chapter_number=latest_numbers.get(w.id)),
            )
            for idx, w in enumerate(works)
        ]
        result = PaginatedResponse.create(items=items, total=total, page=page, page_size=page_size)

    try:
        redis = await get_redis()
        await redis.set(cache_key, result.model_dump_json(), ex=RANKING_CACHE_TTL_SECONDS)
    except RedisError:
        logger.debug("No se pudo guardar ranking en Redis", exc_info=True)

    return result


# Obtiene el registro solicitado.
async def get_work_daily_stats(
    db: AsyncSession,
    work_id: int,
    days: int = 30,
) -> list[DailyStatRead]:
    work_exists = await db.scalar(
        select(Work.id).where(Work.id == work_id, Work.is_published.is_(True))
    )
    if work_exists is None:
        raise NotFoundException("Obra no encontrada")

    since = datetime.now(timezone.utc).date() - timedelta(days=days)
    stmt = (
        select(WorkDailyStat)
        .where(WorkDailyStat.work_id == work_id, WorkDailyStat.stat_date >= since)
        .order_by(WorkDailyStat.stat_date.asc())
    )
    rows = await db.scalars(stmt)
    return [DailyStatRead.model_validate(r) for r in rows.all()]
