# Implementa la lógica de negocio del módulo de clasificación.
from datetime import date, datetime, time, timedelta, timezone

from redis.exceptions import RedisError
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.exceptions import NotFoundException
from app.core.logging import get_logger
from app.core.redis import get_redis
from app.models.community import WorkRating
from app.models.ranking import WorkDailyStat
from app.models.works import Work, WorkGenre
from app.modules.ranking.schemas import DailyStatRead, RankingEntryRead, RankingMetric, RankingPeriod
from app.modules.works.service import _to_summary, get_latest_chapter_numbers
from app.shared.pagination import PaginatedResponse
from app.shared.query import count_statement_rows

logger = get_logger(__name__)
RANKING_CACHE_TTL_SECONDS = 60


# Calcula la fecha de inicio de la ventana temporal solicitada.
def _period_start_date(period: RankingPeriod) -> date | None:
    today = datetime.now(timezone.utc).date()
    if period == "day":
        return today
    if period == "week":
        return today - timedelta(days=7)
    if period == "month":
        return today - timedelta(days=30)
    return None


# Clasificación paginada de obras por vistas, favoritos, valoración o tendencia.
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
    has_period = start_date is not None
    genre_loader = selectinload(Work.work_genres).selectinload(WorkGenre.genre)

    if metric in ("views", "trending", "bookmarks") and has_period:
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

        total = await count_statement_rows(db, base_stmt)

        if metric == "bookmarks":
            order_cols = (
                func.coalesce(agg_subq.c.p_bookmarks, 0).desc(),
                func.coalesce(agg_subq.c.p_views, 0).desc(),
                Work.views_count.desc(),
            )
        elif metric == "trending":
            order_cols = (
                (
                    func.coalesce(agg_subq.c.p_views, 0)
                    + func.coalesce(agg_subq.c.p_bookmarks, 0) * 5
                ).desc(),
                Work.views_count.desc(),
            )
        else:
            order_cols = (
                func.coalesce(agg_subq.c.p_views, 0).desc(),
                Work.views_count.desc(),
            )

        rows = (
            await db.execute(
                base_stmt.options(genre_loader)
                .order_by(*order_cols, Work.id.desc())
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

    elif metric == "rating" and has_period:
        rating_subq = (
            select(
                WorkRating.work_id.label("work_id"),
                func.avg(WorkRating.score).label("p_rating"),
                func.count(WorkRating.user_id).label("p_rating_count"),
            )
            .where(
                WorkRating.updated_at
                >= datetime.combine(start_date, time.min, tzinfo=timezone.utc)
            )
            .group_by(WorkRating.work_id)
            .subquery()
        )
        base_stmt = (
            select(
                Work,
                rating_subq.c.p_rating.label("p_rating"),
                rating_subq.c.p_rating_count.label("p_rating_count"),
            )
            .join(rating_subq, rating_subq.c.work_id == Work.id)
            .where(Work.is_published.is_(True))
        )
        if not include_nsfw:
            base_stmt = base_stmt.where(Work.is_nsfw.is_(False))

        total = await count_statement_rows(db, base_stmt)
        rows = (
            await db.execute(
                base_stmt.options(genre_loader)
                .order_by(
                    rating_subq.c.p_rating.desc(),
                    rating_subq.c.p_rating_count.desc(),
                    Work.rating_avg.desc(),
                    Work.id.desc(),
                )
                .offset((page - 1) * page_size)
                .limit(page_size)
            )
        ).unique().all()
        latest_numbers = await get_latest_chapter_numbers(db, [row.Work.id for row in rows])
        start_rank = (page - 1) * page_size + 1
        items = [
            RankingEntryRead(
                rank=start_rank + idx,
                period_rating=row.p_rating,
                work=_to_summary(row.Work, latest_chapter_number=latest_numbers.get(row.Work.id)),
            )
            for idx, row in enumerate(rows)
        ]
        result = PaginatedResponse.create(items=items, total=total, page=page, page_size=page_size)

    else:
        base_query = select(Work).where(Work.is_published.is_(True))
        if not include_nsfw:
            base_query = base_query.where(Work.is_nsfw.is_(False))

        total = await count_statement_rows(db, base_query)

        if metric == "rating":
            order_clauses = [Work.rating_avg.desc(), Work.rating_count.desc(), Work.id.desc()]
        elif metric == "bookmarks":
            order_clauses = [Work.bookmarks_count.desc(), Work.id.desc()]
        else:
            order_clauses = [Work.views_count.desc(), Work.id.desc()]

        works = list(
            (
                await db.scalars(
                    base_query.options(genre_loader)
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


# Estadísticas diarias de una obra para el rango de días solicitado.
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
