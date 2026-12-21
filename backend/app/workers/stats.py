# Registra las vistas de capítulos y actualiza las estadísticas diarias y acumuladas.
from datetime import datetime, timezone

from redis.exceptions import RedisError
from sqlalchemy import select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import AsyncSessionLocal
from app.core.logging import get_logger
from app.core.redis import get_redis
from app.models.chapters import Chapter
from app.models.ranking import WorkDailyStat
from app.models.works import Work

logger = get_logger(__name__)


# Contabiliza una vista única por lector/ventana de tiempo y actualiza los contadores en BD.
async def record_chapter_view(
    chapter_id: int,
    viewer_key: str,
    db: AsyncSession | None = None,
) -> bool:
    # Deduplica vistas repetidas usando SET NX con expiración en Redis.
    dedup_key = f"view:chapter:{chapter_id}:{viewer_key}"
    try:
        redis = await get_redis()
        was_set = await redis.set(dedup_key, "1", ex=settings.REDIS_TTL_VIEWS, nx=True)
        # Si la clave ya existía, el lector ya contó dentro del TTL configurado.
        if not was_set:
            return False
    except RedisError:
        # Evita inflar métricas sin control si Redis no responde.
        logger.warning(
            "No se registró la vista del capítulo %s porque Redis no está disponible",
            chapter_id,
            exc_info=True,
        )
        return False

    # Incrementa atómicamente los contadores del capítulo, la obra y la métrica diaria en PostgreSQL.
    async def _run(session: AsyncSession) -> bool:
        work_id = await session.scalar(
            select(Chapter.work_id).where(Chapter.id == chapter_id)
        )
        if work_id is None:
            return False

        await session.execute(
            update(Chapter)
            .where(Chapter.id == chapter_id)
            .values(views_count=Chapter.views_count + 1)
        )
        await session.execute(
            update(Work)
            .where(Work.id == work_id)
            .values(views_count=Work.views_count + 1)
        )

        # Inserta la fila diaria o incrementa views_count de forma atómica si ya existe.
        today = datetime.now(timezone.utc).date()
        stmt = (
            insert(WorkDailyStat)
            .values(
                work_id=work_id,
                stat_date=today,
                views_count=1,
                bookmarks_gained=0,
            )
            .on_conflict_do_update(
                index_elements=[WorkDailyStat.work_id, WorkDailyStat.stat_date],
                set_={"views_count": WorkDailyStat.views_count + 1},
            )
        )
        await session.execute(stmt)
        if db is None:
            await session.commit()
        return True

    # Reutiliza la sesión activa si se pasa por parámetro o abre una nueva sesión asíncrona.
    if db is not None:
        return await _run(db)

    async with AsyncSessionLocal() as session:
        return await _run(session)
