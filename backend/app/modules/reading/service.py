# Implementa la lógica de negocio del módulo de lectura.
from datetime import datetime, timezone

from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.exceptions import NotFoundException
from app.models.chapters import Chapter
from app.models.reading import ChapterReadProgress, UserLibrary
from app.models.works import Work, WorkGenre
from app.modules.reading.schemas import (
    LibraryEntryRead,
    LibraryUpsertRequest,
    ReadProgressRead,
    ReadProgressUpsertRequest,
)
from app.modules.works.service import _to_summary, get_latest_chapter_numbers
from app.shared.pagination import PaginatedResponse


# Gestiona la operación correspondiente del módulo de lectura.
def _to_library_read(
    entry: UserLibrary,
    *,
    latest_chapter_number=None,
) -> LibraryEntryRead:
    work_summary = None
    if getattr(entry, "work", None) is not None:
        work_summary = _to_summary(entry.work, latest_chapter_number=latest_chapter_number)
    return LibraryEntryRead(
        user_id=entry.user_id,
        work_id=entry.work_id,
        status=entry.status,
        is_favorite=entry.is_favorite,
        notify_new_chapters=entry.notify_new_chapters,
        created_at=entry.created_at,
        updated_at=entry.updated_at,
        work=work_summary,
    )


# Carga los datos requeridos.
async def _load_library_entry(
    db: AsyncSession,
    user_id: int,
    work_id: int,
) -> UserLibrary | None:
    stmt = (
        select(UserLibrary)
        .options(
            selectinload(UserLibrary.work)
            .selectinload(Work.work_genres)
            .selectinload(WorkGenre.genre)
        )
        .where(
            UserLibrary.user_id == user_id,
            UserLibrary.work_id == work_id,
        )
    )
    return await db.scalar(stmt)


# Lista los registros disponibles.
async def list_user_library(
    db: AsyncSession,
    user_id: int,
    *,
    page: int,
    page_size: int,
    status_filter: str | None = None,
    favorites_only: bool = False,
) -> PaginatedResponse[LibraryEntryRead]:
    base_query = select(UserLibrary).where(UserLibrary.user_id == user_id)
    if status_filter:
        base_query = base_query.where(UserLibrary.status == status_filter)
    if favorites_only:
        base_query = base_query.where(UserLibrary.is_favorite.is_(True))

    total = int(
        (await db.scalar(select(func.count()).select_from(base_query.subquery()))) or 0
    )

    stmt = (
        base_query.options(
            selectinload(UserLibrary.work)
            .selectinload(Work.work_genres)
            .selectinload(WorkGenre.genre)
        )
        .order_by(UserLibrary.updated_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    rows = await db.scalars(stmt)
    entries = list(rows.unique().all())
    latest_numbers = await get_latest_chapter_numbers(db, [e.work_id for e in entries])
    items = [
        _to_library_read(entry, latest_chapter_number=latest_numbers.get(entry.work_id))
        for entry in entries
    ]

    return PaginatedResponse.create(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
    )


# Gestiona la operación correspondiente del módulo de lectura.
async def upsert_library_entry(
    db: AsyncSession,
    user_id: int,
    data: LibraryUpsertRequest,
) -> LibraryEntryRead:
    work = await db.scalar(
        select(Work).where(Work.id == data.work_id, Work.is_published.is_(True))
    )
    if work is None:
        raise NotFoundException("La obra no existe")

    stmt = (
        insert(UserLibrary)
        .values(
            user_id=user_id,
            work_id=data.work_id,
            status=data.status,
            is_favorite=data.is_favorite,
            notify_new_chapters=data.notify_new_chapters,
        )
        .on_conflict_do_update(
            index_elements=[UserLibrary.user_id, UserLibrary.work_id],
            set_={
                "status": data.status,
                "is_favorite": data.is_favorite,
                "notify_new_chapters": data.notify_new_chapters,
            },
        )
    )
    await db.execute(stmt)
    await db.commit()

    loaded = await _load_library_entry(db, user_id, data.work_id)
    assert loaded is not None
    latest_numbers = await get_latest_chapter_numbers(db, [data.work_id])
    return _to_library_read(loaded, latest_chapter_number=latest_numbers.get(data.work_id))


# Elimina el registro indicado.
async def remove_library_entry(
    db: AsyncSession,
    user_id: int,
    work_id: int,
) -> None:
    entry = await db.scalar(
        select(UserLibrary).where(
            UserLibrary.user_id == user_id,
            UserLibrary.work_id == work_id,
        )
    )
    if entry is None:
        raise NotFoundException("La obra no está en tu biblioteca")

    await db.delete(entry)
    await db.commit()


# Gestiona la operación correspondiente del módulo de lectura.
async def upsert_read_progress(
    db: AsyncSession,
    user_id: int,
    data: ReadProgressUpsertRequest,
) -> ReadProgressRead:
    chapter = await db.scalar(
        select(Chapter)
        .join(Work, Work.id == Chapter.work_id)
        .where(
            Chapter.id == data.chapter_id,
            Chapter.is_published.is_(True),
            Work.is_published.is_(True),
        )
    )
    if chapter is None:
        raise NotFoundException("El capítulo no existe")

    now = datetime.now(timezone.utc)
    stmt = (
        insert(ChapterReadProgress)
        .values(
            user_id=user_id,
            work_id=chapter.work_id,
            chapter_id=chapter.id,
            last_page_read=data.last_page_read,
            is_completed=data.is_completed,
            read_at=now,
        )
        .on_conflict_do_update(
            index_elements=[ChapterReadProgress.user_id, ChapterReadProgress.chapter_id],
            set_={
                "last_page_read": data.last_page_read,
                "is_completed": data.is_completed,
                "read_at": now,
            },
        )
    )
    await db.execute(stmt)
    await db.commit()

    progress = await db.scalar(
        select(ChapterReadProgress).where(
            ChapterReadProgress.user_id == user_id,
            ChapterReadProgress.chapter_id == data.chapter_id,
        )
    )
    assert progress is not None
    return ReadProgressRead.model_validate(progress)


# Obtiene el registro solicitado.
async def get_work_read_progress(
    db: AsyncSession,
    user_id: int,
    work_id: int,
) -> list[ReadProgressRead]:
    work = await db.scalar(
        select(Work).where(Work.id == work_id, Work.is_published.is_(True))
    )
    if work is None:
        raise NotFoundException("La obra no existe")

    stmt = (
        select(ChapterReadProgress)
        .where(
            ChapterReadProgress.user_id == user_id,
            ChapterReadProgress.work_id == work_id,
        )
        .order_by(ChapterReadProgress.read_at.desc())
    )
    rows = await db.scalars(stmt)
    return [ReadProgressRead.model_validate(p) for p in rows.all()]
