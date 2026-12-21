# Implementa la lógica de negocio del módulo de comunidad.
import re

from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.exceptions import (
    BadRequestException,
    ForbiddenException,
    NotFoundException,
)
from app.core.redis import invalidate_content_cache
from app.models.auth import User
from app.models.chapters import Chapter
from app.models.community import Comment, CommentReaction, UserFollow, WorkRating
from app.models.notifications import Notification
from app.models.works import Work
from app.modules.community.schemas import (
    CommentAuthorRead,
    CommentCreateRequest,
    CommentRead,
    CommentUpdateRequest,
    FollowSummaryRead,
    RatingRead,
    RatingUpsertRequest,
    ReactionRead,
    ReactionUpsertRequest,
)
from app.shared.pagination import PaginatedResponse
from app.shared.serializers import build_storage_url


def _to_comment_read(comment: Comment) -> CommentRead:
    author_read: CommentAuthorRead | None = None
    if getattr(comment, "user", None) is not None:
        author_read = CommentAuthorRead(
            id=comment.user.id,
            username=comment.user.username,
            avatar_url=build_storage_url(comment.user.avatar_url),
            is_verified=comment.user.is_verified,
        )

    return CommentRead(
        id=comment.id,
        user_id=comment.user_id,
        work_id=comment.work_id,
        chapter_id=comment.chapter_id,
        parent_id=comment.parent_id,
        content="[Comentario eliminado]" if comment.is_deleted else comment.content,
        is_spoiler=comment.is_spoiler,
        likes_count=comment.likes_count,
        dislikes_count=comment.dislikes_count,
        is_deleted=comment.is_deleted,
        created_at=comment.created_at,
        updated_at=comment.updated_at,
        author=author_read,
    )


async def _load_comment(db: AsyncSession, comment_id: int) -> Comment | None:
    stmt = (
        select(Comment)
        .options(selectinload(Comment.user))
        .where(Comment.id == comment_id)
    )
    return await db.scalar(stmt)


async def upsert_rating(
    db: AsyncSession,
    user_id: int,
    data: RatingUpsertRequest,
) -> RatingRead:
    work = await db.scalar(
        select(Work).where(Work.id == data.work_id, Work.is_published.is_(True))
    )
    if work is None:
        raise NotFoundException("La obra no existe")

    stmt = (
        insert(WorkRating)
        .values(
            user_id=user_id,
            work_id=data.work_id,
            score=data.score,
        )
        .on_conflict_do_update(
            index_elements=[WorkRating.user_id, WorkRating.work_id],
            set_={"score": data.score},
        )
    )
    await db.execute(stmt)
    await db.commit()
    await invalidate_content_cache()

    rating = await db.scalar(
        select(WorkRating).where(
            WorkRating.user_id == user_id,
            WorkRating.work_id == data.work_id,
        )
    )
    assert rating is not None
    return RatingRead.model_validate(rating)


async def get_user_rating(
    db: AsyncSession,
    user_id: int,
    work_id: int,
) -> RatingRead | None:
    rating = await db.scalar(
        select(WorkRating).where(
            WorkRating.user_id == user_id,
            WorkRating.work_id == work_id,
        )
    )
    if rating is None:
        return None
    return RatingRead.model_validate(rating)


async def list_comments(
    db: AsyncSession,
    *,
    page: int,
    page_size: int,
    work_id: int | None = None,
    chapter_id: int | None = None,
    parent_id: int | None = None,
    only_root: bool = False,
) -> PaginatedResponse[CommentRead]:
    base_query = select(Comment).join(Work, Work.id == Comment.work_id).where(Work.is_published.is_(True))
    if work_id is not None:
        base_query = base_query.where(Comment.work_id == work_id)
    if chapter_id is not None:
        base_query = base_query.where(Comment.chapter_id == chapter_id)
    if parent_id is not None:
        base_query = base_query.where(Comment.parent_id == parent_id)
    elif only_root:
        base_query = base_query.where(Comment.parent_id.is_(None))

    total = int(
        (await db.scalar(select(func.count()).select_from(base_query.subquery()))) or 0
    )

    stmt = (
        base_query.options(selectinload(Comment.user))
        .order_by(Comment.created_at.desc(), Comment.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    rows = await db.scalars(stmt)
    items = [_to_comment_read(c) for c in rows.all()]

    return PaginatedResponse.create(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
    )


# Crea un registro nuevo.
async def create_comment(
    db: AsyncSession,
    user_id: int,
    data: CommentCreateRequest,
) -> CommentRead:
    work = await db.scalar(
        select(Work).where(Work.id == data.work_id, Work.is_published.is_(True))
    )
    if work is None:
        raise NotFoundException("La obra no existe")

    if data.chapter_id is not None:
        chapter = await db.scalar(
            select(Chapter).where(
                Chapter.id == data.chapter_id,
                Chapter.work_id == data.work_id,
                Chapter.is_published.is_(True),
            )
        )
        if chapter is None:
            raise BadRequestException("El capítulo no pertenece a la obra indicada")

    parent: Comment | None = None
    if data.parent_id is not None:
        parent = await db.scalar(
            select(Comment).where(
                Comment.id == data.parent_id,
                Comment.work_id == data.work_id,
            )
        )
        if parent is None:
            raise BadRequestException("El comentario padre no existe en esta obra")
        if parent.is_deleted:
            raise BadRequestException("No se puede responder a un comentario eliminado")
        if parent.chapter_id != data.chapter_id:
            raise BadRequestException("La respuesta debe pertenecer al mismo contexto que el comentario padre")

    content = data.content.strip()
    mentioned_usernames = {
        name.lower()
        for name in re.findall(r"@([a-zA-Z0-9_.-]{3,50})", content)
    }
    mention_targets: list[User] = []
    if mentioned_usernames:
        mention_targets = list(
            (
                await db.scalars(
                    select(User).where(
                        User.username.in_(list(mentioned_usernames)),
                        User.is_active.is_(True),
                    )
                )
            ).all()
        )

    comment = Comment(
        user_id=user_id,
        work_id=data.work_id,
        chapter_id=data.chapter_id,
        parent_id=data.parent_id,
        content=content,
        is_spoiler=data.is_spoiler,
    )
    db.add(comment)
    await db.flush()

    notified_user_ids: set[int] = set()
    if parent is not None and parent.user_id != user_id:
        notified_user_ids.add(parent.user_id)
        db.add(
            Notification(
                user_id=parent.user_id,
                type="comment_reply",
                category="activity",
                title="Respondieron a tu comentario",
                message=content[:180],
                link_url=(
                    f"/works/{work.slug}/chapters/{data.chapter_id}"
                    if data.chapter_id is not None
                    else f"/works/{work.slug}"
                ),
            )
        )

    author_username = await db.scalar(select(User.username).where(User.id == user_id))
    link_url = (
        f"/works/{work.slug}/chapters/{data.chapter_id}"
        if data.chapter_id is not None
        else f"/works/{work.slug}"
    )
    for target in mention_targets:
        if target.id == user_id or target.id in notified_user_ids:
            continue
        notified_user_ids.add(target.id)
        db.add(
            Notification(
                user_id=target.id,
                type="mention",
                category="activity",
                title=f"{author_username or 'Alguien'} te mencionó",
                message=content[:180],
                link_url=link_url,
            )
        )

    await db.commit()

    loaded = await _load_comment(db, comment.id)
    assert loaded is not None
    return _to_comment_read(loaded)


# Actualiza un registro existente.
async def update_comment(
    db: AsyncSession,
    comment_id: int,
    current_user: User,
    data: CommentUpdateRequest,
) -> CommentRead:
    comment = await _load_comment(db, comment_id)
    if comment is None or comment.is_deleted:
        raise NotFoundException("Comentario no encontrado")

    if comment.user_id != current_user.id:
        raise ForbiddenException("Solo el autor puede editar este comentario")

    updates = data.model_dump(exclude_unset=True)
    if "content" in updates and updates["content"] is not None:
        comment.content = updates["content"].strip()
    if "is_spoiler" in updates and updates["is_spoiler"] is not None:
        comment.is_spoiler = updates["is_spoiler"]

    await db.commit()

    refreshed = await _load_comment(db, comment.id)
    assert refreshed is not None
    return _to_comment_read(refreshed)


# Elimina el registro indicado.
async def delete_comment(
    db: AsyncSession,
    comment_id: int,
    current_user: User,
    is_staff: bool = False,
) -> None:
    comment = await db.scalar(select(Comment).where(Comment.id == comment_id))
    if comment is None:
        raise NotFoundException("Comentario no encontrado")

    if comment.user_id != current_user.id and not is_staff:
        raise ForbiddenException("No tienes permisos para eliminar este comentario")

    comment.is_deleted = True
    await db.commit()


# Establece el valor indicado.
async def set_comment_reaction(
    db: AsyncSession,
    comment_id: int,
    user_id: int,
    data: ReactionUpsertRequest,
) -> ReactionRead:
    comment = await db.scalar(select(Comment).where(Comment.id == comment_id))
    if comment is None or comment.is_deleted:
        raise NotFoundException("Comentario no encontrado")

    # El trigger trg_comment_reactions_* mantiene likes_count y dislikes_count en BD.
    stmt = (
        insert(CommentReaction)
        .values(
            user_id=user_id,
            comment_id=comment_id,
            reaction=data.reaction,
        )
        .on_conflict_do_update(
            index_elements=[CommentReaction.user_id, CommentReaction.comment_id],
            set_={"reaction": data.reaction},
        )
    )
    await db.execute(stmt)
    await db.commit()

    reaction = await db.scalar(
        select(CommentReaction).where(
            CommentReaction.user_id == user_id,
            CommentReaction.comment_id == comment_id,
        )
    )
    assert reaction is not None
    return ReactionRead.model_validate(reaction)


# Elimina el registro indicado.
async def remove_comment_reaction(
    db: AsyncSession,
    comment_id: int,
    user_id: int,
) -> None:
    comment = await db.scalar(select(Comment).where(Comment.id == comment_id))
    if comment is None:
        raise NotFoundException("Comentario no encontrado")

    reaction = await db.scalar(
        select(CommentReaction).where(
            CommentReaction.user_id == user_id,
            CommentReaction.comment_id == comment_id,
        )
    )
    if reaction is None:
        raise NotFoundException("No tienes reacción en este comentario")

    await db.delete(reaction)
    await db.commit()


# Registra el seguimiento del usuario.
async def follow_user(
    db: AsyncSession,
    follower_id: int,
    following_id: int,
) -> FollowSummaryRead:
    if follower_id == following_id:
        raise BadRequestException("No puedes seguirte a ti mismo")

    target = await db.scalar(
        select(User).where(User.id == following_id, User.is_active.is_(True))
    )
    if target is None:
        raise NotFoundException("El usuario a seguir no existe")

    stmt = (
        insert(UserFollow)
        .values(follower_id=follower_id, following_id=following_id)
        .on_conflict_do_nothing(
            index_elements=[UserFollow.follower_id, UserFollow.following_id]
        )
    )
    await db.execute(stmt)
    await db.commit()

    return await get_follow_summary(db, following_id, current_user_id=follower_id)


# Elimina el seguimiento del usuario.
async def unfollow_user(
    db: AsyncSession,
    follower_id: int,
    following_id: int,
) -> FollowSummaryRead:
    existing = await db.scalar(
        select(UserFollow).where(
            UserFollow.follower_id == follower_id,
            UserFollow.following_id == following_id,
        )
    )
    if existing is not None:
        await db.delete(existing)
        await db.commit()

    return await get_follow_summary(db, following_id, current_user_id=follower_id)


async def get_follow_summary(
    db: AsyncSession,
    user_id: int,
    current_user_id: int | None = None,
) -> FollowSummaryRead:
    target = await db.scalar(
        select(User).where(User.id == user_id, User.is_active.is_(True))
    )
    if target is None:
        raise NotFoundException("Usuario no encontrado")

    followers_count = int(
        (
            await db.scalar(
                select(func.count())
                .select_from(UserFollow)
                .where(UserFollow.following_id == user_id)
            )
        )
        or 0
    )
    following_count = int(
        (
            await db.scalar(
                select(func.count())
                .select_from(UserFollow)
                .where(UserFollow.follower_id == user_id)
            )
        )
        or 0
    )
    is_following = False
    if current_user_id is not None and current_user_id != user_id:
        rel = await db.scalar(
            select(UserFollow.follower_id).where(
                UserFollow.follower_id == current_user_id,
                UserFollow.following_id == user_id,
            )
        )
        is_following = rel is not None

    return FollowSummaryRead(
        user_id=user_id,
        followers_count=followers_count,
        following_count=following_count,
        is_following=is_following,
    )
