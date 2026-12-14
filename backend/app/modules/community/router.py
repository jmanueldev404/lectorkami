# Define las rutas HTTP del módulo de comunidad.
from typing import Annotated

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.auth import User
from app.modules.community.schemas import (
    CommentCreateRequest,
    CommentRead,
    CommentUpdateRequest,
    FollowSummaryRead,
    RatingRead,
    RatingUpsertRequest,
    ReactionRead,
    ReactionUpsertRequest,
)
from app.modules.community.service import (
    create_comment,
    delete_comment,
    follow_user,
    get_follow_summary,
    get_user_rating,
    list_comments,
    remove_comment_reaction,
    set_comment_reaction,
    unfollow_user,
    update_comment,
    upsert_rating,
)
from app.shared.dependencies import get_current_user, get_optional_current_user
from app.shared.pagination import PaginatedResponse, PaginationParams

router = APIRouter()


# Gestiona la operación correspondiente del módulo de comunidad.
@router.put("/ratings", response_model=RatingRead)
async def rate_work(
    data: RatingUpsertRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    return await upsert_rating(db, current_user.id, data)


# Gestiona la operación correspondiente del módulo de comunidad.
@router.get("/ratings/work/{work_id}", response_model=RatingRead | None)
async def my_work_rating(
    work_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    return await get_user_rating(db, current_user.id, work_id)


# Obtiene el registro solicitado.
@router.get("/comments", response_model=PaginatedResponse[CommentRead])
async def get_comments(
    db: Annotated[AsyncSession, Depends(get_db)],
    pagination: Annotated[PaginationParams, Depends()],
    work_id: int | None = Query(default=None, gt=0),
    chapter_id: int | None = Query(default=None, gt=0),
    parent_id: int | None = Query(default=None, gt=0),
    only_root: bool = Query(default=False),
):
    return await list_comments(
        db,
        page=pagination.page,
        page_size=pagination.page_size,
        work_id=work_id,
        chapter_id=chapter_id,
        parent_id=parent_id,
        only_root=only_root,
    )


# Gestiona la operación correspondiente del módulo de comunidad.
@router.post("/comments", response_model=CommentRead, status_code=status.HTTP_201_CREATED)
async def post_comment(
    data: CommentCreateRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    return await create_comment(db, current_user.id, data)


# Gestiona la operación correspondiente del módulo de comunidad.
@router.patch("/comments/{comment_id}", response_model=CommentRead)
async def edit_comment(
    comment_id: int,
    data: CommentUpdateRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    return await update_comment(db, comment_id, current_user, data)


# Elimina el registro indicado.
@router.delete("/comments/{comment_id}", status_code=status.HTTP_204_NO_CONTENT)
async def remove_comment(
    comment_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    role_names = {
        ur.role.name
        for ur in getattr(current_user, "user_roles", [])
        if getattr(ur, "role", None) is not None
    }
    is_staff = bool(role_names.intersection({"moderator", "admin"}))
    await delete_comment(db, comment_id, current_user, is_staff=is_staff)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# Gestiona la operación correspondiente del módulo de comunidad.
@router.put("/comments/{comment_id}/reactions", response_model=ReactionRead)
async def react_to_comment(
    comment_id: int,
    data: ReactionUpsertRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    return await set_comment_reaction(db, comment_id, current_user.id, data)


# Elimina el registro indicado.
@router.delete("/comments/{comment_id}/reactions", status_code=status.HTTP_204_NO_CONTENT)
async def delete_comment_reaction(
    comment_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    await remove_comment_reaction(db, comment_id, current_user.id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# Gestiona la operación correspondiente del módulo de comunidad.
@router.post("/follows/{user_id}", response_model=FollowSummaryRead)
async def follow(
    user_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    return await follow_user(db, current_user.id, user_id)


# Gestiona la operación correspondiente del módulo de comunidad.
@router.delete("/follows/{user_id}", response_model=FollowSummaryRead)
async def unfollow(
    user_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    return await unfollow_user(db, current_user.id, user_id)


# Registra el seguimiento del usuario.
@router.get("/follows/{user_id}/summary", response_model=FollowSummaryRead)
async def follow_summary(
    user_id: int,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User | None, Depends(get_optional_current_user)] = None,
):
    return await get_follow_summary(
        db,
        user_id,
        current_user_id=current_user.id if current_user else None,
    )
