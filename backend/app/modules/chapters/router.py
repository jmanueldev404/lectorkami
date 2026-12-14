# Define las rutas HTTP del módulo de capítulos.
from typing import Annotated, Literal

from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, Query, Request, Response, UploadFile, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.exceptions import BadRequestException
from app.models.auth import User
from app.modules.chapters.schemas import (
    ChapterCreateRequest,
    ChapterDetailRead,
    ChapterSummaryRead,
    ChapterUpdateRequest,
)
from app.modules.chapters.service import (
    create_chapter,
    delete_chapter,
    ensure_chapter_upload_access,
    get_chapter_detail,
    list_chapters_by_work,
    list_chapters_by_scan_group,
    update_chapter_with_state,
    upload_chapter_pages,
)
from app.shared.dependencies import get_client_ip, get_current_user, get_optional_current_user
from app.shared.pagination import PaginatedResponse, PaginationParams
from app.workers.notifications import notify_new_chapter_subscribers
from app.workers.stats import record_chapter_view
from app.utils.files import read_image_upload

MAX_CHAPTER_PAGES_PER_UPLOAD = 60

router = APIRouter()


# Obtiene el registro solicitado.
@router.get("/work/{work_id}", response_model=PaginatedResponse[ChapterSummaryRead])
async def get_work_chapters(
    work_id: int,
    db: Annotated[AsyncSession, Depends(get_db)],
    pagination: Annotated[PaginationParams, Depends()],
    order: Literal["asc", "desc"] = Query(default="desc"),
):
    return await list_chapters_by_work(
        db,
        work_id,
        page=pagination.page,
        page_size=pagination.page_size,
        order=order,
    )


# Obtiene el registro solicitado.
@router.get("/scan-group/{scan_group_id}", response_model=PaginatedResponse[ChapterSummaryRead])
async def get_scan_group_chapters(
    scan_group_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    pagination: Annotated[PaginationParams, Depends()],
):
    return await list_chapters_by_scan_group(
        db,
        scan_group_id,
        current_user,
        page=pagination.page,
        page_size=pagination.page_size,
    )


# Obtiene el registro solicitado.
@router.get("/{chapter_id}", response_model=ChapterDetailRead)
async def get_chapter(
    chapter_id: int,
    request: Request,
    background_tasks: BackgroundTasks,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User | None, Depends(get_optional_current_user)] = None,
):
    chapter = await get_chapter_detail(db, chapter_id)
    viewer_key = (
        f"u:{current_user.id}"
        if current_user is not None
        else f"ip:{get_client_ip(request)}"
    )
    background_tasks.add_task(record_chapter_view, chapter_id=chapter_id, viewer_key=viewer_key)
    return chapter

# Crea un registro nuevo.
@router.post("", response_model=ChapterDetailRead, status_code=status.HTTP_201_CREATED)
async def create_new_chapter(
    data: ChapterCreateRequest,
    background_tasks: BackgroundTasks,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    created = await create_chapter(db, data, uploaded_by=current_user.id, current_user=current_user)
    if created.is_published:
        background_tasks.add_task(
            notify_new_chapter_subscribers,
            work_id=created.work_id,
            chapter_id=created.id,
            chapter_number=str(created.chapter_number),
        )
    return created


# Gestiona la operación correspondiente del módulo de capítulos.
@router.patch("/{chapter_id}", response_model=ChapterDetailRead)
async def patch_chapter(
    chapter_id: int,
    data: ChapterUpdateRequest,
    background_tasks: BackgroundTasks,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    updated, newly_published = await update_chapter_with_state(db, chapter_id, data, current_user)
    if newly_published:
        background_tasks.add_task(
            notify_new_chapter_subscribers,
            work_id=updated.work_id,
            chapter_id=updated.id,
            chapter_number=str(updated.chapter_number),
        )
    return updated


# Elimina el registro indicado.
@router.delete(
    "/{chapter_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def remove_chapter(
    chapter_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    await delete_chapter(db, chapter_id, current_user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# Carga el recurso indicado.
@router.post(
    "/{chapter_id}/pages",
    response_model=ChapterDetailRead,
)
async def upload_pages(
    chapter_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    files: Annotated[list[UploadFile], File(...)],
    start_page: Annotated[int, Form()] = 1,
):
    if not files:
        raise BadRequestException("Debes enviar al menos una imagen")
    if len(files) > MAX_CHAPTER_PAGES_PER_UPLOAD:
        raise BadRequestException(
            f"Puedes subir como máximo {MAX_CHAPTER_PAGES_PER_UPLOAD} páginas por solicitud"
        )
    if start_page <= 0:
        raise BadRequestException("start_page debe ser mayor a 0")

    await ensure_chapter_upload_access(db, chapter_id, current_user)

    payload: list[tuple[int, bytes, str | None]] = []
    for idx, upload in enumerate(files):
        content = await read_image_upload(upload, max_size_mb=15)
        payload.append((start_page + idx, content, upload.content_type))

    return await upload_chapter_pages(db, chapter_id, payload, current_user)
