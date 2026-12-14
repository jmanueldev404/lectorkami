# Define las rutas HTTP del módulo de grupos de traducción.
from typing import Annotated

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.auth import User
from app.modules.scans.schemas import (
    ApplicationStatus,
    ScanApplicationCreateRequest,
    ScanApplicationRead,
    ScanApplicationReviewRequest,
    ScanGroupCreateRequest,
    ScanGroupDetailRead,
    ScanGroupSummaryRead,
    ScanGroupUpdateRequest,
    ScanMemberUpsertRequest,
    ScanRoleRead,
)
from app.modules.scans.service import (
    create_application,
    create_scan_group,
    get_scan_group_by_slug,
    list_applications,
    list_my_scan_groups,
    list_scan_groups,
    list_scan_roles,
    remove_scan_member,
    review_application,
    update_scan_group,
    upsert_scan_member,
)
from app.shared.dependencies import get_current_user, require_roles
from app.shared.pagination import PaginatedResponse, PaginationParams

router = APIRouter()


# Obtiene el registro solicitado.
@router.get("/roles", response_model=list[ScanRoleRead])
async def get_scan_roles(db: Annotated[AsyncSession, Depends(get_db)]):
    return await list_scan_roles(db)


# Obtiene el registro solicitado.
@router.get("", response_model=PaginatedResponse[ScanGroupSummaryRead])
async def get_scan_groups(
    db: Annotated[AsyncSession, Depends(get_db)],
    pagination: Annotated[PaginationParams, Depends()],
    q: str | None = Query(default=None, max_length=100),
    only_verified: bool = Query(default=False),
):
    return await list_scan_groups(
        db,
        page=pagination.page,
        page_size=pagination.page_size,
        q=q,
        only_verified=only_verified,
    )


# Obtiene el registro solicitado.
@router.get("/mine", response_model=list[ScanGroupDetailRead])
async def get_my_scan_groups(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    return await list_my_scan_groups(db, current_user)


# Obtiene la información solicitada.
@router.get("/{slug}", response_model=ScanGroupDetailRead)
async def read_scan_group(
    slug: str,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    return await get_scan_group_by_slug(db, slug)


# Crea un registro nuevo.
@router.post(
    "",
    response_model=ScanGroupDetailRead,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_roles("uploader", "moderator", "admin"))],
)
async def create_group(
    data: ScanGroupCreateRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    return await create_scan_group(db, data, owner_id=current_user.id)


# Gestiona la operación correspondiente del módulo de grupos de traducción.
@router.patch("/{group_id}", response_model=ScanGroupDetailRead)
async def patch_group(
    group_id: int,
    data: ScanGroupUpdateRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    return await update_scan_group(db, group_id, current_user, data)


# Guarda los cambios solicitados.
@router.put("/{group_id}/members", response_model=ScanGroupDetailRead)
async def save_group_member(
    group_id: int,
    data: ScanMemberUpsertRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    return await upsert_scan_member(db, group_id, current_user, data)


# Elimina el registro indicado.
@router.delete("/{group_id}/members/{member_user_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_group_member(
    group_id: int,
    member_user_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    await remove_scan_member(db, group_id, member_user_id, current_user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# Registra una solicitud.
@router.post(
    "/{group_id}/applications",
    response_model=ScanApplicationRead,
    status_code=status.HTTP_201_CREATED,
)
async def apply_to_group(
    group_id: int,
    data: ScanApplicationCreateRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    return await create_application(db, group_id, current_user.id, data)


# Obtiene el registro solicitado.
@router.get("/{group_id}/applications", response_model=list[ScanApplicationRead])
async def get_group_applications(
    group_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    status_filter: ApplicationStatus | None = Query(default=None, alias="status"),
):
    return await list_applications(db, group_id, current_user, status_filter=status_filter)


# Gestiona la operación correspondiente del módulo de grupos de traducción.
@router.patch(
    "/{group_id}/applications/{application_id}",
    response_model=ScanApplicationRead,
)
async def decide_application(
    group_id: int,
    application_id: int,
    data: ScanApplicationReviewRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    return await review_application(db, group_id, application_id, current_user, data)
