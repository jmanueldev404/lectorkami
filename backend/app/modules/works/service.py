# Implementa la lógica de negocio del módulo de obras.
from datetime import datetime, timezone
from decimal import Decimal
from pathlib import PurePosixPath
import anyio
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import settings
from app.core.exceptions import BadRequestException, ConflictException, NotFoundException
from app.core.logging import get_logger
from app.core.storage import get_storage_client
from app.models.auth import User
from app.models.chapters import Chapter
from app.models.scans import ScanGroup
from app.models.works import Genre, Work, WorkGenre
from app.modules.works.schemas import (
    GenreRead,
    WorkCreateRequest,
    WorkDetailRead,
    WorkSummaryRead,
    WorkStorageAssetRead,
    WorkUpdateRequest,
)
from app.shared.pagination import PaginatedResponse
from app.shared.serializers import build_storage_url
from app.modules.scans.service import (
    ensure_scan_asset_manager,
    ensure_scan_group_member,
    ensure_scan_work_editor,
)
from app.utils.files import validate_image_upload
from app.utils.slug import build_unique_slug, slugify

logger = get_logger(__name__)


# Gestiona la operación correspondiente del módulo de obras.
def _work_genres_list(work: Work) -> list[GenreRead]:
    genres: list[GenreRead] = []
    for wg in getattr(work, "work_genres", []):
        if getattr(wg, "genre", None) is not None:
            genres.append(GenreRead.model_validate(wg.genre))
    return genres


# Obtiene el número del último capítulo publicado por cada obra indicada.
async def get_latest_chapter_numbers(
    db: AsyncSession,
    work_ids: list[int],
) -> dict[int, Decimal]:
    if not work_ids:
        return {}
    stmt = (
        select(Chapter.work_id, func.max(Chapter.chapter_number))
        .where(
            Chapter.work_id.in_(set(work_ids)),
            Chapter.is_published.is_(True),
        )
        .group_by(Chapter.work_id)
    )
    rows = await db.execute(stmt)
    return {work_id: number for work_id, number in rows.all() if number is not None}


# Gestiona la operación correspondiente del módulo de obras.
def _to_summary(
    work: Work,
    *,
    latest_chapter_number: Decimal | None = None,
) -> WorkSummaryRead:
    return WorkSummaryRead(
        id=work.id,
        title=work.title,
        slug=work.slug,
        cover_url=build_storage_url(work.cover_url),
        work_type=work.work_type,
        status=work.status,
        demographic=work.demographic,
        release_year=work.release_year,
        is_nsfw=work.is_nsfw,
        views_count=work.views_count,
        rating_avg=work.rating_avg,
        rating_count=work.rating_count,
        bookmarks_count=work.bookmarks_count,
        latest_chapter_at=work.latest_chapter_at,
        latest_chapter_number=latest_chapter_number,
        genres=_work_genres_list(work),
    )


# Gestiona la operación correspondiente del módulo de obras.
def _to_detail(
    work: Work,
    *,
    latest_chapter_number: Decimal | None = None,
) -> WorkDetailRead:
    return WorkDetailRead(
        id=work.id,
        title=work.title,
        slug=work.slug,
        alternative_titles=work.alternative_titles,
        synopsis=work.synopsis,
        cover_url=build_storage_url(work.cover_url),
        banner_url=build_storage_url(work.banner_url),
        work_type=work.work_type,
        status=work.status,
        demographic=work.demographic,
        author=work.author,
        artist=work.artist,
        release_year=work.release_year,
        is_nsfw=work.is_nsfw,
        is_published=work.is_published,
        views_count=work.views_count,
        rating_avg=work.rating_avg,
        rating_count=work.rating_count,
        bookmarks_count=work.bookmarks_count,
        latest_chapter_at=work.latest_chapter_at,
        latest_chapter_number=latest_chapter_number,
        created_by=work.created_by,
        created_at=work.created_at,
        updated_at=work.updated_at,
        genres=_work_genres_list(work),
    )


# Gestiona la operación correspondiente del módulo de obras.
async def _validate_and_get_genres(db: AsyncSession, genre_ids: list[int]) -> list[Genre]:
    if not genre_ids:
        return []
    unique_ids = list(dict.fromkeys(genre_ids))
    result = await db.scalars(select(Genre).where(Genre.id.in_(unique_ids)))
    genres = list(result.all())
    if len(genres) != len(unique_ids):
        raise BadRequestException("Uno o más genre_ids no existen")
    return genres


# Gestiona la operación correspondiente del módulo de obras.
async def _generate_available_slug(db: AsyncSession, title: str) -> str:
    base_slug = slugify(title, max_length=260)
    exists = await db.scalar(select(Work.id).where(Work.slug == base_slug))
    if exists is None:
        return base_slug
    for _ in range(5):
        candidate = build_unique_slug(title, max_length=280, suffix_len=5)
        taken = await db.scalar(select(Work.id).where(Work.slug == candidate))
        if taken is None:
            return candidate
    raise BadRequestException("No se pudo generar un slug único para la obra")


# Carga los datos requeridos.
async def _load_work(db: AsyncSession, work_id: int) -> Work | None:
    stmt = (
        select(Work)
        .options(selectinload(Work.work_genres).selectinload(WorkGenre.genre))
        .where(Work.id == work_id)
    )
    return await db.scalar(stmt)


# Lista los registros disponibles.
async def list_genres(db: AsyncSession) -> list[GenreRead]:
    rows = await db.scalars(select(Genre).order_by(Genre.name.asc()))
    return [GenreRead.model_validate(g) for g in rows.all()]


# Lista los registros disponibles.
async def list_works(
    db: AsyncSession,
    *,
    page: int,
    page_size: int,
    q: str | None = None,
    work_type: str | None = None,
    status: str | None = None,
    demographic: str | None = None,
    genre_slug: str | None = None,
    include_nsfw: bool = False,
    include_unpublished: bool = False,
    sort: str = "latest",
) -> PaginatedResponse[WorkSummaryRead]:
    base_query = select(Work)
    if not include_unpublished:
        base_query = base_query.where(Work.is_published.is_(True))

    if not include_nsfw:
        base_query = base_query.where(Work.is_nsfw.is_(False))
    if work_type:
        base_query = base_query.where(Work.work_type == work_type)
    if status:
        base_query = base_query.where(Work.status == status)
    if demographic:
        base_query = base_query.where(Work.demographic == demographic)
    if genre_slug:
        base_query = base_query.join(Work.work_genres).join(WorkGenre.genre).where(
            Genre.slug == genre_slug
        )
    if q and q.strip():
        escaped_q = (
            q.strip()
            .replace("\\", "\\\\")
            .replace("%", "\\%")
            .replace("_", "\\_")
        )
        pattern = f"%{escaped_q}%"
        base_query = base_query.where(
            or_(
                Work.title.ilike(pattern, escape="\\"),
                Work.search_text.ilike(func.immutable_unaccent(pattern), escape="\\"),
                Work.author.ilike(pattern, escape="\\"),
            )
        )

    count_query = select(func.count()).select_from(base_query.subquery())
    total = int((await db.scalar(count_query)) or 0)

    order_map = {
        "latest": Work.latest_chapter_at.desc().nullslast(),
        "popular": Work.views_count.desc(),
        "rating": Work.rating_avg.desc(),
        "bookmarks": Work.bookmarks_count.desc(),
        "newest": Work.created_at.desc(),
        "title": Work.title.asc(),
    }
    order_clause = order_map.get(sort, Work.latest_chapter_at.desc().nullslast())

    items_query = (
        base_query.options(selectinload(Work.work_genres).selectinload(WorkGenre.genre))
        .order_by(order_clause, Work.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    rows = await db.scalars(items_query)
    works = list(rows.unique().all())
    latest_numbers = await get_latest_chapter_numbers(db, [w.id for w in works])
    items = [
        _to_summary(w, latest_chapter_number=latest_numbers.get(w.id))
        for w in works
    ]

    return PaginatedResponse.create(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
    )


# Obtiene el registro solicitado.
async def get_work_by_slug(
    db: AsyncSession,
    slug: str,
    *,
    include_unpublished: bool = False,
) -> WorkDetailRead:
    stmt = (
        select(Work)
        .options(selectinload(Work.work_genres).selectinload(WorkGenre.genre))
        .where(Work.slug == slug)
    )
    work = await db.scalar(stmt)
    if work is None or (not work.is_published and not include_unpublished):
        raise NotFoundException("Obra no encontrada")
    latest_numbers = await get_latest_chapter_numbers(db, [work.id])
    return _to_detail(work, latest_chapter_number=latest_numbers.get(work.id))


# Crea un registro nuevo.
async def create_work(
    db: AsyncSession,
    data: WorkCreateRequest,
    created_by: int,
) -> WorkDetailRead:
    genres = await _validate_and_get_genres(db, data.genre_ids)
    slug = await _generate_available_slug(db, data.title)

    work = Work(
        title=data.title,
        slug=slug,
        alternative_titles=data.alternative_titles,
        synopsis=data.synopsis,
        cover_url=data.cover_url,
        banner_url=data.banner_url,
        work_type=data.work_type,
        status=data.status,
        demographic=data.demographic,
        author=data.author,
        artist=data.artist,
        release_year=data.release_year,
        is_nsfw=data.is_nsfw,
        is_published=data.is_published,
        published_at=datetime.now(timezone.utc) if data.is_published else None,
        created_by=created_by,
    )
    db.add(work)
    await db.flush()

    for genre in genres:
        db.add(WorkGenre(work_id=work.id, genre_id=genre.id))

    try:
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        raise ConflictException("Ya existe una obra con ese slug") from exc

    loaded = await _load_work(db, work.id)
    assert loaded is not None
    return _to_detail(loaded)


# Actualiza un registro existente.
async def update_work(
    db: AsyncSession,
    work_id: int,
    data: WorkUpdateRequest,
    current_user: User,
) -> WorkDetailRead:
    await ensure_scan_work_editor(db, work_id, current_user)
    work = await _load_work(db, work_id)
    if work is None:
        raise NotFoundException("Obra no encontrada")

    updates = data.model_dump(exclude_unset=True)
    genre_ids = updates.pop("genre_ids", None)
    was_published = work.is_published

    for field, value in updates.items():
        setattr(work, field, value)

    if "is_published" in updates and work.is_published != was_published:
        work.published_at = datetime.now(timezone.utc) if work.is_published else None

    if genre_ids is not None:
        genres = await _validate_and_get_genres(db, genre_ids)
        work.work_genres.clear()
        await db.flush()
        for genre in genres:
            db.add(WorkGenre(work_id=work.id, genre_id=genre.id))

    await db.commit()

    refreshed = await _load_work(db, work.id)
    assert refreshed is not None
    latest_numbers = await get_latest_chapter_numbers(db, [refreshed.id])
    return _to_detail(refreshed, latest_chapter_number=latest_numbers.get(refreshed.id))


# Gestiona la operación correspondiente del módulo de obras.
def _list_storage_objects(prefix: str, max_keys: int) -> list[dict]:
    result = get_storage_client().list_objects_v2(
        Bucket=settings.STORAGE_CONTAINER,
        Prefix=prefix,
        MaxKeys=max_keys,
    )
    return result.get("Contents", [])


# Lista los registros disponibles.
async def list_storage_assets(
    db: AsyncSession,
    current_user: User,
    *,
    prefix: str = "obra/",
    limit: int = 200,
) -> list[WorkStorageAssetRead]:
    await ensure_scan_asset_manager(db, current_user)
    clean_prefix = prefix.strip().lstrip("/")
    if not clean_prefix.startswith("obra/") or ".." in PurePosixPath(clean_prefix).parts:
        raise BadRequestException("Solo puedes explorar assets dentro de obra/")

    objects = await anyio.to_thread.run_sync(_list_storage_objects, clean_prefix, limit)
    allowed_extensions = {".jpg", ".jpeg", ".png", ".webp", ".avif"}
    results = []
    for item in objects:
        key = item["Key"]
        if PurePosixPath(key).suffix.lower() not in allowed_extensions:
            continue
        url = build_storage_url(key)
        if url:
            results.append(WorkStorageAssetRead(
                key=key,
                url=url,
                size=item["Size"],
                last_modified=item.get("LastModified"),
            ))
    return results


# Lista los registros disponibles.
async def list_scan_group_works(
    db: AsyncSession,
    scan_group_id: int,
    current_user: User,
) -> list[WorkDetailRead]:
    group = await db.scalar(select(ScanGroup).where(ScanGroup.id == scan_group_id))
    if group is None:
        raise NotFoundException("Scan group no encontrado")
    await ensure_scan_group_member(db, scan_group_id, current_user)

    stmt = (
        select(Work)
        .join(Chapter, Chapter.work_id == Work.id)
        .where(Chapter.scan_group_id == scan_group_id)
        .options(selectinload(Work.work_genres).selectinload(WorkGenre.genre))
        .distinct()
        .order_by(Work.title.asc())
    )
    rows = await db.scalars(stmt)
    works = list(rows.unique().all())
    latest_numbers = await get_latest_chapter_numbers(db, [w.id for w in works])
    return [
        _to_detail(work, latest_chapter_number=latest_numbers.get(work.id))
        for work in works
    ]


# Gestiona la operación correspondiente del módulo de obras.
def _upload_work_asset_sync(key: str, content: bytes, content_type: str) -> None:
    get_storage_client().put_object(
        Bucket=settings.STORAGE_CONTAINER,
        Key=key,
        Body=content,
        ContentType=content_type,
    )


# Gestiona la operación correspondiente del módulo de obras.
def _delete_work_asset_sync(key: str) -> None:
    get_storage_client().delete_object(Bucket=settings.STORAGE_CONTAINER, Key=key)


# Carga el recurso indicado.
async def upload_work_asset(
    db: AsyncSession,
    work_id: int,
    current_user: User,
    *,
    kind: str,
    content: bytes,
    content_type: str | None,
) -> WorkDetailRead:
    if kind not in {"cover", "banner"}:
        raise BadRequestException("El tipo de asset debe ser cover o banner")
    ext = validate_image_upload(content_type, len(content), max_size_mb=10, content=content)
    await ensure_scan_work_editor(db, work_id, current_user)
    work = await _load_work(db, work_id)
    if work is None:
        raise NotFoundException("Obra no encontrada")

    old_key = work.cover_url if kind == "cover" else work.banner_url
    folder = "portada" if kind == "cover" else "banner"
    filename = f"{kind}{ext}"
    object_key = str(
        PurePosixPath("obra") / work.work_type / work.slug / folder / filename
    )
    await anyio.to_thread.run_sync(
        _upload_work_asset_sync,
        object_key,
        content,
        content_type or "application/octet-stream",
    )
    if kind == "cover":
        work.cover_url = object_key
    else:
        work.banner_url = object_key
    try:
        await db.commit()
    except Exception:
        await db.rollback()
        if object_key != old_key:
            try:
                await anyio.to_thread.run_sync(_delete_work_asset_sync, object_key)
            except Exception:
                logger.exception("No se pudo limpiar el asset recién subido %s tras fallo de BD", object_key)
        raise

    if old_key and old_key != object_key and not old_key.startswith(("http://", "https://")):
        try:
            await anyio.to_thread.run_sync(_delete_work_asset_sync, old_key)
        except Exception:
            logger.exception("No se pudo limpiar el asset anterior de la obra %s", work_id)
    refreshed = await _load_work(db, work_id)
    assert refreshed is not None
    latest_numbers = await get_latest_chapter_numbers(db, [refreshed.id])
    return _to_detail(refreshed, latest_chapter_number=latest_numbers.get(refreshed.id))
