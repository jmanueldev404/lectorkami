# Implementa la lógica de negocio del módulo de capítulos.
from datetime import datetime, timezone

import anyio
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.exceptions import BadRequestException, ConflictException, NotFoundException
from app.core.logging import get_logger
from app.core.redis import invalidate_content_cache
from app.models.chapters import Chapter, ChapterPage
from app.models.scans import ScanGroup
from app.models.works import Work
from app.models.auth import User
from app.shared.audit import record_audit
from app.modules.chapters.schemas import (
    ChapterCreateRequest,
    ChapterDetailRead,
    ChapterPageRead,
    ChapterSummaryRead,
    ChapterUpdateRequest,
)
from app.shared.pagination import PaginatedResponse
from app.shared.serializers import build_storage_url
from app.shared.storage_assets import delete_storage_object, upload_storage_object
from app.utils.files import (
    build_chapter_page_key,
    extract_image_dimensions,
    validate_image_upload,
)
from app.modules.scans.service import (
    ensure_scan_chapter_manager,
    ensure_scan_group_member,
    ensure_scan_upload_access,
)

logger = get_logger(__name__)


def _to_page_read(page: ChapterPage) -> ChapterPageRead:
    return ChapterPageRead(
        id=page.id,
        chapter_id=page.chapter_id,
        page_number=page.page_number,
        image_url=build_storage_url(page.image_url) or page.image_url,
        width=page.width,
        height=page.height,
    )


def _to_summary(chapter: Chapter, *, page_count: int = 0) -> ChapterSummaryRead:
    return ChapterSummaryRead(
        id=chapter.id,
        work_id=chapter.work_id,
        scan_group_id=chapter.scan_group_id,
        uploaded_by=chapter.uploaded_by,
        chapter_number=chapter.chapter_number,
        volume_number=chapter.volume_number,
        title=chapter.title,
        views_count=chapter.views_count,
        page_count=page_count,
        is_published=chapter.is_published,
        published_at=chapter.published_at,
    )


def _to_detail(chapter: Chapter) -> ChapterDetailRead:
    ordered_pages = sorted(chapter.pages, key=lambda p: p.page_number)
    return ChapterDetailRead(
        id=chapter.id,
        work_id=chapter.work_id,
        scan_group_id=chapter.scan_group_id,
        uploaded_by=chapter.uploaded_by,
        chapter_number=chapter.chapter_number,
        volume_number=chapter.volume_number,
        title=chapter.title,
        views_count=chapter.views_count,
        page_count=len(ordered_pages),
        is_published=chapter.is_published,
        published_at=chapter.published_at,
        pages=[_to_page_read(p) for p in ordered_pages],
        created_at=chapter.created_at,
        updated_at=chapter.updated_at,
    )


# Obtiene la cantidad de páginas por capítulo en una sola consulta agrupada.
async def _get_page_counts(db: AsyncSession, chapter_ids: list[int]) -> dict[int, int]:
    if not chapter_ids:
        return {}
    counts = await db.execute(
        select(ChapterPage.chapter_id, func.count(ChapterPage.id))
        .where(ChapterPage.chapter_id.in_(chapter_ids))
        .group_by(ChapterPage.chapter_id)
    )
    return {chapter_id: int(count) for chapter_id, count in counts.all()}


async def _get_work_or_404(
    db: AsyncSession,
    work_id: int,
    *,
    require_published: bool = False,
) -> Work:
    work = await db.scalar(select(Work).where(Work.id == work_id))
    if work is None or (require_published and not work.is_published):
        raise NotFoundException("La obra especificada no existe")
    return work


async def _load_chapter_with_pages(db: AsyncSession, chapter_id: int) -> Chapter | None:
    stmt = (
        select(Chapter)
        .options(selectinload(Chapter.pages))
        .where(Chapter.id == chapter_id)
    )
    return await db.scalar(stmt)


async def ensure_chapter_upload_access(
    db: AsyncSession,
    chapter_id: int,
    current_user: User,
) -> None:
    scan_group_id = await db.scalar(
        select(Chapter.scan_group_id).where(Chapter.id == chapter_id)
    )
    if scan_group_id is None:
        exists = await db.scalar(select(Chapter.id).where(Chapter.id == chapter_id))
        if exists is None:
            raise NotFoundException("Capítulo no encontrado")
    await ensure_scan_upload_access(db, scan_group_id, current_user)


async def list_chapters_by_work(
    db: AsyncSession,
    work_id: int,
    *,
    page: int,
    page_size: int,
    order: str = "desc",
    include_unpublished: bool = False,
) -> PaginatedResponse[ChapterSummaryRead]:
    await _get_work_or_404(db, work_id, require_published=not include_unpublished)

    base_query = select(Chapter).where(Chapter.work_id == work_id)
    if not include_unpublished:
        base_query = base_query.where(Chapter.is_published.is_(True))

    total = int(
        (await db.scalar(select(func.count()).select_from(base_query.subquery()))) or 0
    )

    order_expr = (
        Chapter.chapter_number.asc() if order == "asc" else Chapter.chapter_number.desc()
    )
    rows = await db.scalars(
        base_query.order_by(order_expr, Chapter.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    chapters = list(rows.all())
    page_counts = await _get_page_counts(db, [chapter.id for chapter in chapters])
    items = [
        _to_summary(c, page_count=page_counts.get(c.id, 0))
        for c in chapters
    ]

    return PaginatedResponse.create(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
    )


async def list_chapters_by_scan_group(
    db: AsyncSession,
    scan_group_id: int,
    current_user: User,
    *,
    page: int,
    page_size: int,
) -> PaginatedResponse[ChapterSummaryRead]:
    await ensure_scan_group_member(db, scan_group_id, current_user)
    base_query = select(Chapter).where(Chapter.scan_group_id == scan_group_id)
    total = int((await db.scalar(select(func.count()).select_from(base_query.subquery()))) or 0)
    rows = await db.scalars(
        base_query.order_by(Chapter.created_at.desc(), Chapter.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    chapters = list(rows.all())
    page_counts = await _get_page_counts(db, [chapter.id for chapter in chapters])

    return PaginatedResponse.create(
        items=[
            _to_summary(chapter, page_count=page_counts.get(chapter.id, 0))
            for chapter in chapters
        ],
        total=total,
        page=page,
        page_size=page_size,
    )


async def get_chapter_detail(
    db: AsyncSession,
    chapter_id: int,
    *,
    include_unpublished: bool = False,
) -> ChapterDetailRead:
    chapter = await _load_chapter_with_pages(db, chapter_id)
    if chapter is None or (not chapter.is_published and not include_unpublished):
        raise NotFoundException("Capítulo no encontrado")
    if not include_unpublished:
        work_published = await db.scalar(select(Work.is_published).where(Work.id == chapter.work_id))
        if not work_published:
            raise NotFoundException("Capítulo no encontrado")
    return _to_detail(chapter)


async def get_chapter_for_management(
    db: AsyncSession,
    chapter_id: int,
    current_user: User,
) -> ChapterDetailRead:
    chapter = await _load_chapter_with_pages(db, chapter_id)
    if chapter is None:
        raise NotFoundException("Capítulo no encontrado")
    await ensure_scan_chapter_manager(db, chapter.scan_group_id, current_user)
    return _to_detail(chapter)


# Crea un registro nuevo.
async def create_chapter(
    db: AsyncSession,
    data: ChapterCreateRequest,
    uploaded_by: int,
    current_user: User,
) -> ChapterDetailRead:
    await ensure_scan_upload_access(db, data.scan_group_id, current_user)
    await _get_work_or_404(db, data.work_id)

    if data.scan_group_id is not None:
        scan_group = await db.scalar(
            select(ScanGroup).where(ScanGroup.id == data.scan_group_id)
        )
        if scan_group is None:
            raise BadRequestException("El scan group especificado no existe")

    duplicate = await db.scalar(
        select(Chapter.id).where(
            Chapter.work_id == data.work_id,
            Chapter.scan_group_id.is_(data.scan_group_id)
            if data.scan_group_id is None
            else Chapter.scan_group_id == data.scan_group_id,
            Chapter.chapter_number == data.chapter_number,
        )
    )
    if duplicate is not None:
        raise ConflictException("Ya existe un capítulo con ese número para esta obra y scan")

    chapter = Chapter(
        work_id=data.work_id,
        scan_group_id=data.scan_group_id,
        uploaded_by=uploaded_by,
        chapter_number=data.chapter_number,
        volume_number=data.volume_number,
        title=data.title,
        is_published=data.is_published,
        published_at=datetime.now(timezone.utc) if data.is_published else None,
    )
    db.add(chapter)

    try:
        await db.flush()
        record_audit(
            db,
            actor_id=uploaded_by,
            action="chapter_create",
            target_type="chapter",
            target_id=chapter.id,
            metadata={
                "work_id": chapter.work_id,
                "scan_group_id": chapter.scan_group_id,
                "chapter_number": str(chapter.chapter_number),
                "is_published": chapter.is_published,
            },
        )
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        raise ConflictException("Ya existe un capítulo con ese número para esta obra y scan") from exc

    await invalidate_content_cache()
    loaded = await _load_chapter_with_pages(db, chapter.id)
    assert loaded is not None
    return _to_detail(loaded)


# Actualiza un registro existente e indica si pasó de borrador a publicado.
async def update_chapter_with_state(
    db: AsyncSession,
    chapter_id: int,
    data: ChapterUpdateRequest,
    current_user: User,
) -> tuple[ChapterDetailRead, bool]:
    chapter = await _load_chapter_with_pages(db, chapter_id)
    if chapter is None:
        raise NotFoundException("Capítulo no encontrado")

    await ensure_scan_chapter_manager(db, chapter.scan_group_id, current_user)

    updates = data.model_dump(exclude_unset=True)
    was_published = chapter.is_published
    if "scan_group_id" in updates:
        if updates["scan_group_id"] != chapter.scan_group_id:
            await ensure_scan_chapter_manager(db, updates["scan_group_id"], current_user)
    if "scan_group_id" in updates and updates["scan_group_id"] is not None:
        scan_group = await db.scalar(
            select(ScanGroup).where(ScanGroup.id == updates["scan_group_id"])
        )
        if scan_group is None:
            raise BadRequestException("El scan group especificado no existe")

    target_scan_group_id = updates.get("scan_group_id", chapter.scan_group_id)
    target_number = updates.get("chapter_number", chapter.chapter_number)
    if target_scan_group_id != chapter.scan_group_id or target_number != chapter.chapter_number:
        duplicate = await db.scalar(
            select(Chapter.id).where(
                Chapter.work_id == chapter.work_id,
                Chapter.id != chapter.id,
                Chapter.scan_group_id.is_(None)
                if target_scan_group_id is None
                else Chapter.scan_group_id == target_scan_group_id,
                Chapter.chapter_number == target_number,
            )
        )
        if duplicate is not None:
            raise ConflictException("Ya existe un capítulo con ese número para esta obra y scan")

    for field, value in updates.items():
        setattr(chapter, field, value)

    if "is_published" in updates and chapter.is_published != was_published:
        chapter.published_at = datetime.now(timezone.utc) if chapter.is_published else None

    record_audit(
        db,
        actor_id=current_user.id,
        action="chapter_update",
        target_type="chapter",
        target_id=chapter.id,
        metadata={
            "work_id": chapter.work_id,
            "chapter_number": str(chapter.chapter_number),
            "is_published": chapter.is_published,
        },
    )

    try:
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        raise ConflictException("Ya existe un capítulo con ese número para esta obra y scan") from exc

    await invalidate_content_cache()
    refreshed = await _load_chapter_with_pages(db, chapter.id)
    assert refreshed is not None
    newly_published = not was_published and refreshed.is_published
    return _to_detail(refreshed), newly_published


# Actualiza un registro existente.
async def update_chapter(
    db: AsyncSession,
    chapter_id: int,
    data: ChapterUpdateRequest,
    current_user: User,
) -> ChapterDetailRead:
    detail, _ = await update_chapter_with_state(db, chapter_id, data, current_user)
    return detail


# Elimina el registro indicado.
async def delete_chapter(db: AsyncSession, chapter_id: int, current_user: User) -> None:
    chapter = await _load_chapter_with_pages(db, chapter_id)
    if chapter is None:
        raise NotFoundException("Capítulo no encontrado")

    await ensure_scan_chapter_manager(db, chapter.scan_group_id, current_user)

    page_keys = [p.image_url for p in chapter.pages]
    record_audit(
        db,
        actor_id=current_user.id,
        action="chapter_delete",
        target_type="chapter",
        target_id=chapter.id,
        metadata={"work_id": chapter.work_id, "chapter_number": str(chapter.chapter_number)},
    )
    await db.delete(chapter)
    await db.commit()
    await invalidate_content_cache()

    # La limpieza del almacenamiento es secundaria; si falla la eliminación del archivo, no se restaura el capítulo.
    for key in page_keys:
        try:
            await anyio.to_thread.run_sync(delete_storage_object, key)
        except Exception:
            pass


# Carga el recurso indicado.
async def upload_chapter_pages(
    db: AsyncSession,
    chapter_id: int,
    uploads: list[tuple[int, bytes, str | None]],
    current_user: User,
) -> ChapterDetailRead:
    chapter = await _load_chapter_with_pages(db, chapter_id)
    if chapter is None:
        raise NotFoundException("Capítulo no encontrado")

    await ensure_scan_upload_access(db, chapter.scan_group_id, current_user)

    work = await _get_work_or_404(db, chapter.work_id)
    existing_by_num = {p.page_number: p for p in chapter.pages}
    uploaded_keys: list[str] = []
    old_keys_to_delete: list[str] = []

    try:
        for page_number, raw_bytes, content_type in uploads:
            if page_number <= 0:
                raise BadRequestException("El número de página debe ser mayor a 0")
            ext = validate_image_upload(
                content_type,
                len(raw_bytes),
                max_size_mb=15,
                content=raw_bytes,
            )
            width, height = extract_image_dimensions(raw_bytes, ext)
            object_key = build_chapter_page_key(
                work_slug=work.slug,
                chapter_number=chapter.chapter_number,
                page_number=page_number,
                extension=ext,
                category=work.work_type,
            )
            await anyio.to_thread.run_sync(
                upload_storage_object,
                object_key,
                raw_bytes,
                content_type or "application/octet-stream",
            )
            uploaded_keys.append(object_key)

            current_page = existing_by_num.get(page_number)
            if current_page is not None:
                old_key = current_page.image_url
                current_page.image_url = object_key
                current_page.width = width
                current_page.height = height
                if old_key != object_key:
                    old_keys_to_delete.append(old_key)
            else:
                new_page = ChapterPage(
                    chapter_id=chapter.id,
                    page_number=page_number,
                    image_url=object_key,
                    width=width,
                    height=height,
                )
                db.add(new_page)

        record_audit(
            db,
            actor_id=current_user.id,
            action="chapter_pages_upload",
            target_type="chapter",
            target_id=chapter.id,
            metadata={"pages": len(uploads), "work_id": chapter.work_id},
        )
        await db.commit()
    except Exception:
        await db.rollback()
        for key in uploaded_keys:
            try:
                await anyio.to_thread.run_sync(delete_storage_object, key)
            except Exception:
                logger.exception("No se pudo limpiar la página %s tras fallo de subida", key)
        raise

    for old_key in old_keys_to_delete:
        try:
            await anyio.to_thread.run_sync(delete_storage_object, old_key)
        except Exception:
            logger.exception("No se pudo limpiar el objeto anterior %s", old_key)

    refreshed = await _load_chapter_with_pages(db, chapter.id)
    assert refreshed is not None
    return _to_detail(refreshed)
