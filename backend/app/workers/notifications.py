# Notifica a los suscriptores de una obra cuando se publica un nuevo capítulo.
from sqlalchemy import insert, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import AsyncSessionLocal
from app.core.logging import get_logger
from app.models.notifications import Notification
from app.models.reading import UserLibrary
from app.models.works import Work

logger = get_logger(__name__)


# Crea notificaciones en lote para los usuarios con alertas activas en la obra.
async def notify_new_chapter_subscribers(
    work_id: int,
    chapter_id: int,
    chapter_number: str,
    db: AsyncSession | None = None,
) -> int:
    # Ejecuta la consulta y el guardado usando la sesión proporcionada o una propia.
    async def _run(session: AsyncSession) -> int:
        # Obtiene título y slug de la obra para construir el texto y la ruta destino.
        work = await session.scalar(select(Work).where(Work.id == work_id))
        if work is None:
            return 0

        # Busca los IDs de usuarios que tienen la obra en biblioteca con avisos activos.
        stmt = select(UserLibrary.user_id).where(
            UserLibrary.work_id == work_id,
            UserLibrary.notify_new_chapters.is_(True),
        )
        user_ids = list((await session.scalars(stmt)).all())
        if not user_ids:
            return 0

        title = f"Nuevo capítulo en {work.title}"
        message = f"Ya está disponible el capítulo {chapter_number}."
        link_url = f"/works/{work.slug}/chapters/{chapter_id}"

        rows = [
            {
                "user_id": uid,
                "type": "new_chapter",
                "category": "activity",
                "title": title,
                "message": message,
                "link_url": link_url,
            }
            for uid in user_ids
        ]
        await session.execute(insert(Notification).values(rows))
        if db is None:
            await session.commit()

        logger.info("Creadas %d notificaciones de nuevo capítulo para work_id=%d", len(user_ids), work_id)
        return len(user_ids)

    # Reutiliza la sesión activa si viene del endpoint o abre una independiente en segundo plano.
    if db is not None:
        return await _run(db)

    async with AsyncSessionLocal() as session:
        return await _run(session)
