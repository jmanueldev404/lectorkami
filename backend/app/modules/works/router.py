# Define las rutas HTTP del módulo de obras.
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, File, Query, UploadFile, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.auth import User
from app.modules.works.schemas import (
    GenreRead,
    WorkCreateRequest,
    WorkDetailRead,
    WorkSummaryRead,
    WorkStorageAssetRead,
    WorkUpdateRequest,
)
from app.modules.works.service import (
    create_work,
    get_work_by_slug,
    list_genres,
    list_works,
    list_storage_assets,
    list_scan_group_works,
    update_work,
    upload_work_asset,
)
from app.modules.scans.service import ensure_scan_work_editor
from app.shared.dependencies import get_current_user, require_roles
from app.shared.pagination import PaginatedResponse, PaginationParams
from app.utils.files import read_image_upload

router = APIRouter()


# Obtiene el registro solicitado.
@router.get("/genres", response_model=list[GenreRead])
async def get_genres(db: Annotated[AsyncSession, Depends(get_db)]):
    return await list_genres(db)


# Obtiene el registro solicitado.
@router.get(
    "/storage-assets",
    response_model=list[WorkStorageAssetRead],
    dependencies=[Depends(require_roles("admin", "moderator"))],
)
async def get_storage_assets(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    prefix: str = Query(default="obra/", max_length=200),
    limit: int = Query(default=200, ge=1, le=500),
):
    return await list_storage_assets(db, current_user, prefix=prefix, limit=limit)


# Obtiene el registro solicitado.
@router.get("/scan-group/{group_id}", response_model=list[WorkDetailRead])
async def get_works_for_scan_group(
    group_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    return await list_scan_group_works(db, group_id, current_user)


# Obtiene el registro solicitado.
@router.get("", response_model=PaginatedResponse[WorkSummaryRead])
async def get_works(
    db: Annotated[AsyncSession, Depends(get_db)],
    pagination: Annotated[PaginationParams, Depends()],
    q: str | None = Query(default=None, max_length=200),
    work_type: Literal["manga", "manhwa", "manhua", "webtoon", "novel"] | None = Query(
        default=None
    ),
    status_filter: Literal["ongoing", "completed", "hiatus", "cancelled"] | None = Query(
        default=None,
        alias="status",
    ),
    demographic: Literal["shonen", "shojo", "seinen", "josei", "kodomo", "none"] | None = Query(
        default=None
    ),
    genre: str | None = Query(default=None, max_length=60),
    include_nsfw: bool = Query(default=False),
    sort: Literal["latest", "popular", "rating", "bookmarks", "newest", "title"] = Query(
        default="latest"
    ),
):
    return await list_works(
        db,
        page=pagination.page,
        page_size=pagination.page_size,
        q=q,
        work_type=work_type,
        status=status_filter,
        demographic=demographic,
        genre_slug=genre,
        include_nsfw=include_nsfw,
        sort=sort,
    )


# Gestiona la operación correspondiente del módulo de obras.
@router.get(
    "/manage/{slug}",
    response_model=WorkDetailRead,
    dependencies=[Depends(require_roles("admin", "moderator"))],
)
async def manage_work_detail(
    slug: str,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    return await get_work_by_slug(db, slug, include_unpublished=True)


# Gestiona la operación correspondiente del módulo de obras.
@router.get(
    "/manage",
    response_model=PaginatedResponse[WorkSummaryRead],
    dependencies=[Depends(require_roles("admin", "moderator"))],
)
async def manage_works(
    db: Annotated[AsyncSession, Depends(get_db)],
    pagination: Annotated[PaginationParams, Depends()],
    q: str | None = Query(default=None, max_length=200),
):
    return await list_works(
        db,
        page=pagination.page,
        page_size=pagination.page_size,
        q=q,
        include_nsfw=True,
        include_unpublished=True,
        sort="title",
    )


# Obtiene la información solicitada.
@router.get("/{slug}", response_model=WorkDetailRead)
async def read_work(
    slug: str,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    return await get_work_by_slug(db, slug)


# Carga el recurso indicado.
@router.post("/{work_id}/assets", response_model=WorkDetailRead)
async def upload_work_asset_file(
    work_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    kind: str = Query(..., pattern="^(cover|banner)$"),
    file: UploadFile = File(...),
):
    await ensure_scan_work_editor(db, work_id, current_user)
    content = await read_image_upload(file, max_size_mb=10)
    return await upload_work_asset(
        db,
        work_id,
        current_user,
        kind=kind,
        content=content,
        content_type=file.content_type,
    )


# Crea un registro nuevo.
@router.post(
    "",
    response_model=WorkDetailRead,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_roles("uploader", "moderator", "admin"))],
)
async def create_new_work(
    data: WorkCreateRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    return await create_work(db, data, created_by=current_user.id)


# Gestiona la operación correspondiente del módulo de obras.
@router.patch("/{work_id}", response_model=WorkDetailRead)
async def patch_work(
    work_id: int,
    data: WorkUpdateRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    return await update_work(db, work_id, data, current_user)
