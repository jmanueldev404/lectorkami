# Implementa la lógica de negocio del módulo de inicio.
from datetime import timedelta
from decimal import Decimal

from redis.exceptions import RedisError
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from sqlalchemy.sql import Select

from app.core.logging import get_logger
from app.core.redis import get_redis
from app.models.chapters import Chapter
from app.models.community import WorkRating
from app.models.works import Work, WorkGenre
from app.modules.ranking.service import get_work_ranking
from app.modules.home.schemas import (
    FeaturedWorkCategory,
    FeaturedWorkRead,
    HomeFeedResponse,
    RecentChapterRead,
    RecentWorkRead,
)
from app.modules.works.service import _to_summary, get_latest_chapter_numbers
from app.shared.serializers import build_storage_url

logger = get_logger(__name__)
HOME_FEED_CACHE_TTL_SECONDS = 60


async def _get_recent_chapters(
    db: AsyncSession,
    work_ids: list[int],
) -> dict[int, list[RecentChapterRead]]:
    if not work_ids:
        return {}

    ranked_chapters = (
        select(
            Chapter.work_id.label("work_id"),
            Chapter.id.label("id"),
            Chapter.chapter_number.label("chapter_number"),
            Chapter.title.label("title"),
            Chapter.published_at.label("published_at"),
            func.row_number()
            .over(
                partition_by=Chapter.work_id,
                order_by=(Chapter.published_at.desc(), Chapter.id.desc()),
            )
            .label("chapter_rank"),
        )
        .where(Chapter.work_id.in_(work_ids), Chapter.is_published.is_(True))
        .subquery()
    )
    rows = await db.execute(
        select(
            ranked_chapters.c.work_id,
            ranked_chapters.c.id,
            ranked_chapters.c.chapter_number,
            ranked_chapters.c.title,
            ranked_chapters.c.published_at,
        )
        .where(ranked_chapters.c.chapter_rank <= 2)
        .order_by(ranked_chapters.c.work_id, ranked_chapters.c.chapter_rank)
    )

    result: dict[int, list[RecentChapterRead]] = {}
    for work_id, chapter_id, number, title, published_at in rows.all():
        result.setdefault(work_id, []).append(
            RecentChapterRead(
                id=chapter_id,
                chapter_number=number,
                title=title,
                published_at=published_at,
            )
        )
    return result


def _to_featured_work(
    work: Work,
    category: FeaturedWorkCategory,
    *,
    latest_chapter_number: Decimal | None = None,
) -> FeaturedWorkRead:
    summary = _to_summary(work, latest_chapter_number=latest_chapter_number).model_dump()
    return FeaturedWorkRead(
        **summary,
        category=category,
        synopsis=work.synopsis[:350] if work.synopsis else None,
        banner_url=build_storage_url(work.banner_url) or work.banner_url,
        author=work.author,
        artist=work.artist,
    )


async def get_home_feed(
    db: AsyncSession,
    *,
    include_nsfw: bool = False,
    limit: int = 16,
) -> HomeFeedResponse:
    cache_key = f"home:feed:nsfw:{int(include_nsfw)}:limit:{limit}"
    try:
        redis = await get_redis()
        cached = await redis.get(cache_key)
        if cached:
            return HomeFeedResponse.model_validate_json(cached)
    except (RedisError, ValueError):
        logger.debug("Caché Redis omitida para home feed", exc_info=True)

    base_works = select(Work).where(Work.is_published.is_(True))
    if not include_nsfw:
        base_works = base_works.where(Work.is_nsfw.is_(False))

    eager_load = selectinload(Work.work_genres).selectinload(WorkGenre.genre)
    latest_stmt = (
        base_works.where(Work.latest_chapter_at.is_not(None))
        .options(eager_load)
        .order_by(Work.latest_chapter_at.desc().nullslast(), Work.id.desc())
        .limit(min(limit, 16))
    )
    # Ordena esta sección por las valoraciones actualizadas en los últimos 90 días, no por los totales históricos.
    recent_rating_stats = (
        select(
            WorkRating.work_id.label("work_id"),
            func.avg(WorkRating.score).label("rating_avg"),
            func.count(WorkRating.work_id).label("rating_count"),
        )
        .where(WorkRating.updated_at >= func.now() - timedelta(days=90))
        .group_by(WorkRating.work_id)
        .subquery()
    )
    featured_queries: list[tuple[FeaturedWorkCategory, Select[tuple[Work]]]] = [
        (
            "new",
            base_works.order_by(
                func.coalesce(Work.published_at, Work.created_at).desc(),
                Work.id.desc(),
            ),
        ),
        (
            "popular",
            base_works.order_by(Work.views_count.desc(), Work.id.desc()),
        ),
        (
            "top_rated",
            base_works.join(
                recent_rating_stats,
                recent_rating_stats.c.work_id == Work.id,
            ).order_by(
                recent_rating_stats.c.rating_avg.desc(),
                recent_rating_stats.c.rating_count.desc(),
                Work.id.desc(),
            ),
        ),
    ]
    featured_raw: list[tuple[FeaturedWorkCategory, Work]] = []
    # Evita que una misma obra aparezca en varios grupos para mantener variado el carrusel.
    selected_ids: set[int] = set()
    for category, query in featured_queries:
        if selected_ids:
            query = query.where(Work.id.not_in(selected_ids))
        rows = await db.scalars(query.options(eager_load).limit(3))
        works = rows.unique().all()
        featured_raw.extend((category, work) for work in works)
        selected_ids.update(work.id for work in works)

    latest_works = list((await db.scalars(latest_stmt)).unique().all())
    popular_ranking = await get_work_ranking(
        db,
        metric="trending",
        period="day",
        page=1,
        page_size=12,
        include_nsfw=include_nsfw,
    )
    popular_works = popular_ranking.items

    recent_chapters = await _get_recent_chapters(db, [work.id for work in latest_works])
    featured_ids = [w.id for _, w in featured_raw]
    missing_latest_ids = [
        work.id for work in latest_works if not recent_chapters.get(work.id)
    ]
    latest_numbers = await get_latest_chapter_numbers(db, [*featured_ids, *missing_latest_ids])

    def _latest_number_for(work: Work) -> Decimal | None:
        chapters = recent_chapters.get(work.id)
        if chapters:
            return chapters[0].chapter_number
        return latest_numbers.get(work.id)

    response = HomeFeedResponse(
        featured_works=[
            _to_featured_work(w, category, latest_chapter_number=latest_numbers.get(w.id))
            for category, w in featured_raw
        ],
        latest_works=[
            RecentWorkRead(
                **_to_summary(w, latest_chapter_number=_latest_number_for(w)).model_dump(),
                recent_chapters=recent_chapters.get(w.id, []),
            )
            for w in latest_works
        ],
        popular_works=popular_works,
    )

    try:
        redis = await get_redis()
        await redis.set(cache_key, response.model_dump_json(), ex=HOME_FEED_CACHE_TTL_SECONDS)
    except RedisError:
        logger.debug("No se pudo guardar home feed en Redis", exc_info=True)

    return response
