# Implementa la lógica de negocio del módulo de grupos de traducción.
from datetime import datetime, timezone

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.exceptions import (
    BadRequestException,
    ConflictException,
    ForbiddenException,
    NotFoundException,
)
from app.models.chapters import Chapter
from app.models.auth import User
from app.models.scans import ScanGroup, ScanGroupApplication, ScanMember, ScanRole
from app.models.works import Work
from app.modules.scans.schemas import (
    ApplicationStatus,
    ScanApplicationCreateRequest,
    ScanApplicationRead,
    ScanApplicationReviewRequest,
    ScanGroupCreateRequest,
    ScanGroupDetailRead,
    ScanGroupSummaryRead,
    ScanGroupUpdateRequest,
    ScanMemberRead,
    ScanMemberUpsertRequest,
    ScanMemberUserRead,
    ScanRoleRead,
)
from app.shared.pagination import PaginatedResponse
from app.shared.serializers import build_storage_url
from app.utils.slug import build_unique_slug, slugify


GLOBAL_SCAN_ROLES = {"moderator", "admin"}
SCAN_CONTRIBUTOR_ROLES = {"leader", "translator", "cleaner", "typesetter", "proofreader"}


# Gestiona la operación correspondiente del módulo de grupos de traducción.
def _user_role_names(user: User) -> set[str]:
    return {
        member.role.name
        for member in getattr(user, "user_roles", [])
        if getattr(member, "role", None) is not None
    }


# Gestiona la operación correspondiente del módulo de grupos de traducción.
async def ensure_scan_upload_access(
    db: AsyncSession,
    scan_group_id: int | None,
    current_user: User,
) -> None:
    await ensure_scan_group_member(db, scan_group_id, current_user)
    if _user_role_names(current_user).intersection(GLOBAL_SCAN_ROLES):
        return

    owner_id = await db.scalar(
        select(ScanGroup.owner_id).where(ScanGroup.id == scan_group_id)
    )
    if owner_id == current_user.id:
        return

    role_name = await db.scalar(
        select(ScanRole.name)
        .join(ScanMember, ScanMember.scan_role_id == ScanRole.id)
        .where(
            ScanMember.scan_group_id == scan_group_id,
            ScanMember.user_id == current_user.id,
        )
    )
    if role_name not in SCAN_CONTRIBUTOR_ROLES:
        raise ForbiddenException("Tu usuario no tiene permisos para subir a este scan group")


# Gestiona la operación correspondiente del módulo de grupos de traducción.
async def ensure_scan_group_member(
    db: AsyncSession,
    scan_group_id: int | None,
    current_user: User,
) -> None:
    if _user_role_names(current_user).intersection(GLOBAL_SCAN_ROLES):
        return
    if scan_group_id is None:
        raise ForbiddenException("Debes pertenecer a un scan group para acceder a estos capítulos")
    group = await db.scalar(
        select(ScanGroup).where(ScanGroup.id == scan_group_id, ScanGroup.is_active.is_(True))
    )
    if group is None:
        raise NotFoundException("Scan group no encontrado")
    if group.owner_id == current_user.id:
        return
    member_id = await db.scalar(
        select(ScanMember.id).where(
            ScanMember.scan_group_id == scan_group_id,
            ScanMember.user_id == current_user.id,
        )
    )
    if member_id is None:
        raise ForbiddenException("No perteneces a este scan group")


# Gestiona la operación correspondiente del módulo de grupos de traducción.
async def ensure_scan_chapter_manager(
    db: AsyncSession,
    scan_group_id: int | None,
    current_user: User,
) -> None:
    if _user_role_names(current_user).intersection(GLOBAL_SCAN_ROLES):
        return
    if scan_group_id is None:
        raise ForbiddenException("No tienes permisos para administrar este capítulo")
    group = await db.scalar(select(ScanGroup).where(ScanGroup.id == scan_group_id))
    if group is None:
        raise NotFoundException("Scan group no encontrado")
    if group.owner_id == current_user.id:
        return
    is_leader = await db.scalar(
        select(ScanMember.id)
        .join(ScanRole, ScanRole.id == ScanMember.scan_role_id)
        .where(
            ScanMember.scan_group_id == scan_group_id,
            ScanMember.user_id == current_user.id,
            ScanRole.name == "leader",
        )
    )
    if is_leader is None:
        raise ForbiddenException("Solo el líder del scan puede publicar o administrar capítulos")


# Gestiona la operación correspondiente del módulo de grupos de traducción.
async def ensure_scan_work_editor(
    db: AsyncSession,
    work_id: int,
    current_user: User,
) -> None:
    role_names = _user_role_names(current_user)
    if role_names.intersection(GLOBAL_SCAN_ROLES):
        return

    created_by = await db.scalar(select(Work.created_by).where(Work.id == work_id))
    if created_by is not None and created_by == current_user.id:
        return

    if "uploader" not in role_names:
        raise ForbiddenException("Solo un uploader o administrador puede editar obras")

    owned_group = await db.scalar(
        select(ScanGroup.id)
        .join(Chapter, Chapter.scan_group_id == ScanGroup.id)
        .where(
            Chapter.work_id == work_id,
            ScanGroup.owner_id == current_user.id,
            ScanGroup.is_active.is_(True),
        )
        .limit(1)
    )
    if owned_group is not None:
        return

    leader_group = await db.scalar(
        select(ScanGroup.id)
        .join(Chapter, Chapter.scan_group_id == ScanGroup.id)
        .join(ScanMember, ScanMember.scan_group_id == ScanGroup.id)
        .join(ScanRole, ScanRole.id == ScanMember.scan_role_id)
        .where(
            Chapter.work_id == work_id,
            ScanGroup.is_active.is_(True),
            ScanMember.user_id == current_user.id,
            ScanRole.name == "leader",
        )
        .limit(1)
    )
    if leader_group is None:
        raise ForbiddenException("Solo el líder del scan asignado puede editar esta obra")


# Gestiona la operación correspondiente del módulo de grupos de traducción.
async def ensure_scan_asset_manager(db: AsyncSession, current_user: User) -> None:
    if _user_role_names(current_user).intersection(GLOBAL_SCAN_ROLES):
        return
    raise ForbiddenException("Solo moderadores o administradores pueden explorar el almacenamiento global")


# Lista los registros disponibles.
async def list_my_scan_groups(db: AsyncSession, current_user: User) -> list[ScanGroupDetailRead]:
    role_names = _user_role_names(current_user)
    stmt = select(ScanGroup)
    if not role_names.intersection({"admin", "moderator"}):
        stmt = stmt.where(ScanGroup.is_active.is_(True))
        stmt = stmt.outerjoin(ScanMember, ScanMember.scan_group_id == ScanGroup.id).where(
            (ScanGroup.owner_id == current_user.id) | (ScanMember.user_id == current_user.id)
        )
    stmt = stmt.options(
        selectinload(ScanGroup.members).selectinload(ScanMember.user),
        selectinload(ScanGroup.members).selectinload(ScanMember.scan_role),
    ).order_by(ScanGroup.name.asc())
    groups = await db.scalars(stmt.distinct())
    return [_to_detail(group) for group in groups.unique().all()]


# Gestiona la operación correspondiente del módulo de grupos de traducción.
def _to_member_user(user: User | None) -> ScanMemberUserRead | None:
    if user is None:
        return None
    return ScanMemberUserRead(
        id=user.id,
        username=user.username,
        avatar_url=build_storage_url(user.avatar_url),
        is_verified=user.is_verified,
    )


# Gestiona la operación correspondiente del módulo de grupos de traducción.
def _to_member_read(member: ScanMember) -> ScanMemberRead:
    return ScanMemberRead(
        id=member.id,
        scan_group_id=member.scan_group_id,
        user_id=member.user_id,
        scan_role_id=member.scan_role_id,
        joined_at=member.joined_at,
        user=_to_member_user(getattr(member, "user", None)),
        scan_role=(
            ScanRoleRead.model_validate(member.scan_role)
            if getattr(member, "scan_role", None) is not None
            else None
        ),
    )


# Gestiona la operación correspondiente del módulo de grupos de traducción.
def _to_summary(group: ScanGroup) -> ScanGroupSummaryRead:
    return ScanGroupSummaryRead(
        id=group.id,
        name=group.name,
        slug=group.slug,
        description=group.description,
        logo_url=build_storage_url(group.logo_url),
        owner_id=group.owner_id,
        is_verified=group.is_verified,
        is_active=group.is_active,
    )


# Gestiona la operación correspondiente del módulo de grupos de traducción.
def _to_detail(group: ScanGroup) -> ScanGroupDetailRead:
    return ScanGroupDetailRead(
        id=group.id,
        name=group.name,
        slug=group.slug,
        description=group.description,
        logo_url=build_storage_url(group.logo_url),
        banner_url=build_storage_url(group.banner_url),
        website_url=group.website_url,
        discord_url=group.discord_url,
        donation_url=group.donation_url,
        owner_id=group.owner_id,
        is_verified=group.is_verified,
        is_active=group.is_active,
        created_at=group.created_at,
        updated_at=group.updated_at,
        members=[_to_member_read(m) for m in getattr(group, "members", [])],
    )


# Gestiona la operación correspondiente del módulo de grupos de traducción.
def _to_application_read(app_row: ScanGroupApplication) -> ScanApplicationRead:
    return ScanApplicationRead(
        id=app_row.id,
        scan_group_id=app_row.scan_group_id,
        user_id=app_row.user_id,
        message=app_row.message,
        status=app_row.status,
        reviewed_by=app_row.reviewed_by,
        reviewed_at=app_row.reviewed_at,
        created_at=app_row.created_at,
        applicant=_to_member_user(getattr(app_row, "user", None)),
    )


# Carga los datos requeridos.
async def _load_group_detail(db: AsyncSession, group_id: int) -> ScanGroup | None:
    stmt = (
        select(ScanGroup)
        .options(
            selectinload(ScanGroup.members).selectinload(ScanMember.user),
            selectinload(ScanGroup.members).selectinload(ScanMember.scan_role),
        )
        .where(ScanGroup.id == group_id)
    )
    return await db.scalar(stmt)


# Gestiona la operación correspondiente del módulo de grupos de traducción.
async def _ensure_group_leader_or_staff(
    db: AsyncSession,
    group: ScanGroup,
    current_user: User,
) -> None:
    role_names = {
        ur.role.name
        for ur in getattr(current_user, "user_roles", [])
        if getattr(ur, "role", None) is not None
    }
    if group.owner_id == current_user.id or role_names.intersection({"moderator", "admin"}):
        return

    leader_member = await db.scalar(
        select(ScanMember.id)
        .join(ScanRole, ScanMember.scan_role_id == ScanRole.id)
        .where(
            ScanMember.scan_group_id == group.id,
            ScanMember.user_id == current_user.id,
            ScanRole.name == "leader",
        )
    )
    if leader_member is None:
        raise ForbiddenException("No tienes permisos para administrar este scan group")


# Gestiona la operación correspondiente del módulo de grupos de traducción.
async def _generate_group_slug(db: AsyncSession, name: str) -> str:
    base_slug = slugify(name, max_length=100)
    exists = await db.scalar(select(ScanGroup.id).where(ScanGroup.slug == base_slug))
    if exists is None:
        return base_slug
    for _ in range(5):
        candidate = build_unique_slug(name, max_length=120, suffix_len=5)
        taken = await db.scalar(select(ScanGroup.id).where(ScanGroup.slug == candidate))
        if taken is None:
            return candidate
    raise BadRequestException("No se pudo generar un slug único para el scan group")


# Lista los registros disponibles.
async def list_scan_roles(db: AsyncSession) -> list[ScanRoleRead]:
    rows = await db.scalars(select(ScanRole).order_by(ScanRole.id.asc()))
    return [ScanRoleRead.model_validate(r) for r in rows.all()]


# Lista los registros disponibles.
async def list_scan_groups(
    db: AsyncSession,
    *,
    page: int,
    page_size: int,
    q: str | None = None,
    only_verified: bool = False,
) -> PaginatedResponse[ScanGroupSummaryRead]:
    base_query = select(ScanGroup).where(ScanGroup.is_active.is_(True))
    if only_verified:
        base_query = base_query.where(ScanGroup.is_verified.is_(True))
    if q and q.strip():
        pattern = f"%{q.strip()}%"
        base_query = base_query.where(ScanGroup.name.ilike(pattern))

    total = int(
        (await db.scalar(select(func.count()).select_from(base_query.subquery()))) or 0
    )

    rows = await db.scalars(
        base_query.order_by(ScanGroup.is_verified.desc(), ScanGroup.name.asc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    items = [_to_summary(g) for g in rows.all()]
    return PaginatedResponse.create(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
    )


# Obtiene el registro solicitado.
async def get_scan_group_by_slug(db: AsyncSession, slug: str) -> ScanGroupDetailRead:
    stmt = (
        select(ScanGroup)
        .options(
            selectinload(ScanGroup.members).selectinload(ScanMember.user),
            selectinload(ScanGroup.members).selectinload(ScanMember.scan_role),
        )
        .where(ScanGroup.slug == slug, ScanGroup.is_active.is_(True))
    )
    group = await db.scalar(stmt)
    if group is None:
        raise NotFoundException("Scan group no encontrado")
    return _to_detail(group)


# Crea un registro nuevo.
async def create_scan_group(
    db: AsyncSession,
    data: ScanGroupCreateRequest,
    owner_id: int,
) -> ScanGroupDetailRead:
    existing_name = await db.scalar(
        select(ScanGroup.id).where(ScanGroup.name == data.name.strip())
    )
    if existing_name is not None:
        raise ConflictException("Ya existe un scan group con ese nombre")

    slug = await _generate_group_slug(db, data.name)
    group = ScanGroup(
        name=data.name.strip(),
        slug=slug,
        description=data.description,
        logo_url=data.logo_url,
        banner_url=data.banner_url,
        website_url=data.website_url,
        discord_url=data.discord_url,
        donation_url=data.donation_url,
        owner_id=owner_id,
        is_active=True,
    )
    db.add(group)
    await db.flush()

    leader_role = await db.scalar(select(ScanRole).where(ScanRole.name == "leader"))
    if leader_role is not None:
        db.add(
            ScanMember(
                scan_group_id=group.id,
                user_id=owner_id,
                scan_role_id=leader_role.id,
            )
        )

    try:
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        raise ConflictException("Ya existe un scan group con ese nombre o identificador") from exc

    loaded = await _load_group_detail(db, group.id)
    assert loaded is not None
    return _to_detail(loaded)


# Actualiza un registro existente.
async def update_scan_group(
    db: AsyncSession,
    group_id: int,
    current_user: User,
    data: ScanGroupUpdateRequest,
) -> ScanGroupDetailRead:
    group = await _load_group_detail(db, group_id)
    if group is None:
        raise NotFoundException("Scan group no encontrado")

    await _ensure_group_leader_or_staff(db, group, current_user)

    updates = data.model_dump(exclude_unset=True)
    if "is_active" in updates and updates["is_active"] != group.is_active:
        is_staff = bool(_user_role_names(current_user).intersection(GLOBAL_SCAN_ROLES))
        if group.owner_id != current_user.id and not is_staff:
            raise ForbiddenException("Solo el fundador del scan o un moderador puede cambiar su estado activo")

    if "name" in updates and updates["name"] is not None:
        clean_name = updates["name"].strip()
        dup = await db.scalar(
            select(ScanGroup.id).where(
                ScanGroup.name == clean_name, ScanGroup.id != group_id
            )
        )
        if dup is not None:
            raise ConflictException("Ya existe otro scan group con ese nombre")
        updates["name"] = clean_name

    for field, value in updates.items():
        setattr(group, field, value)

    try:
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        raise ConflictException("Ya existe otro scan group con ese nombre") from exc

    refreshed = await _load_group_detail(db, group_id)
    assert refreshed is not None
    return _to_detail(refreshed)


# Gestiona la operación correspondiente del módulo de grupos de traducción.
async def upsert_scan_member(
    db: AsyncSession,
    group_id: int,
    current_user: User,
    data: ScanMemberUpsertRequest,
) -> ScanGroupDetailRead:
    group = await _load_group_detail(db, group_id)
    if group is None:
        raise NotFoundException("Scan group no encontrado")

    await _ensure_group_leader_or_staff(db, group, current_user)

    if data.user_id == group.owner_id and current_user.id != group.owner_id:
        is_staff = bool(_user_role_names(current_user).intersection(GLOBAL_SCAN_ROLES))
        if not is_staff:
            raise ForbiddenException("No puedes modificar el rol del fundador del scan group")

    target_user = await db.scalar(select(User).where(User.id == data.user_id, User.is_active.is_(True)))
    if target_user is None:
        raise NotFoundException("El usuario no existe")

    scan_role = await db.scalar(select(ScanRole).where(ScanRole.id == data.scan_role_id))
    if scan_role is None:
        raise BadRequestException("El rol de scan no existe")

    member = await db.scalar(
        select(ScanMember).where(
            ScanMember.scan_group_id == group_id,
            ScanMember.user_id == data.user_id,
        )
    )
    if member is None:
        db.add(
            ScanMember(
                scan_group_id=group_id,
                user_id=data.user_id,
                scan_role_id=data.scan_role_id,
            )
        )
    else:
        member.scan_role_id = data.scan_role_id

    await db.commit()
    refreshed = await _load_group_detail(db, group_id)
    assert refreshed is not None
    return _to_detail(refreshed)


# Elimina el registro indicado.
async def remove_scan_member(
    db: AsyncSession,
    group_id: int,
    member_user_id: int,
    current_user: User,
) -> None:
    group = await _load_group_detail(db, group_id)
    if group is None:
        raise NotFoundException("Scan group no encontrado")

    await _ensure_group_leader_or_staff(db, group, current_user)

    if group.owner_id == member_user_id:
        raise BadRequestException("No puedes remover al fundador del scan group")

    member = await db.scalar(
        select(ScanMember).where(
            ScanMember.scan_group_id == group_id,
            ScanMember.user_id == member_user_id,
        )
    )
    if member is None:
        raise NotFoundException("El miembro no pertenece a este scan group")

    await db.delete(member)
    await db.commit()


# Crea un registro nuevo.
async def create_application(
    db: AsyncSession,
    group_id: int,
    user_id: int,
    data: ScanApplicationCreateRequest,
) -> ScanApplicationRead:
    group = await db.scalar(
        select(ScanGroup).where(ScanGroup.id == group_id, ScanGroup.is_active.is_(True))
    )
    if group is None:
        raise NotFoundException("Scan group no encontrado")

    already_member = await db.scalar(
        select(ScanMember.id).where(
            ScanMember.scan_group_id == group_id,
            ScanMember.user_id == user_id,
        )
    )
    if already_member is not None:
        raise ConflictException("Ya eres miembro de este scan group")

    existing_app = await db.scalar(
        select(ScanGroupApplication).where(
            ScanGroupApplication.scan_group_id == group_id,
            ScanGroupApplication.user_id == user_id,
        )
    )
    if existing_app is not None:
        if existing_app.status == "pending":
            raise ConflictException(
                "Ya tienes una postulación pendiente en este scan group"
            )
        existing_app.message = data.message
        existing_app.status = "pending"
        existing_app.reviewed_by = None
        existing_app.reviewed_at = None
        await db.commit()
        await db.refresh(existing_app)
        app_row = existing_app
    else:
        app_row = ScanGroupApplication(
            scan_group_id=group_id,
            user_id=user_id,
            message=data.message,
            status="pending",
        )
        db.add(app_row)
        await db.commit()
        await db.refresh(app_row)

    loaded = await db.scalar(
        select(ScanGroupApplication)
        .options(selectinload(ScanGroupApplication.user))
        .where(ScanGroupApplication.id == app_row.id)
    )
    assert loaded is not None
    return _to_application_read(loaded)


# Lista los registros disponibles.
async def list_applications(
    db: AsyncSession,
    group_id: int,
    current_user: User,
    *,
    status_filter: ApplicationStatus | None = None,
) -> list[ScanApplicationRead]:
    group = await _load_group_detail(db, group_id)
    if group is None:
        raise NotFoundException("Scan group no encontrado")

    await _ensure_group_leader_or_staff(db, group, current_user)

    stmt = (
        select(ScanGroupApplication)
        .options(selectinload(ScanGroupApplication.user))
        .where(ScanGroupApplication.scan_group_id == group_id)
    )
    if status_filter is not None:
        stmt = stmt.where(ScanGroupApplication.status == status_filter)

    rows = await db.scalars(stmt.order_by(ScanGroupApplication.created_at.desc()))
    return [_to_application_read(r) for r in rows.all()]


# Revisa y actualiza el estado de la solicitud.
async def review_application(
    db: AsyncSession,
    group_id: int,
    application_id: int,
    current_user: User,
    data: ScanApplicationReviewRequest,
) -> ScanApplicationRead:
    group = await _load_group_detail(db, group_id)
    if group is None:
        raise NotFoundException("Scan group no encontrado")

    await _ensure_group_leader_or_staff(db, group, current_user)

    app_row = await db.scalar(
        select(ScanGroupApplication)
        .options(selectinload(ScanGroupApplication.user))
        .where(
            ScanGroupApplication.id == application_id,
            ScanGroupApplication.scan_group_id == group_id,
        )
    )
    if app_row is None:
        raise NotFoundException("Postulación no encontrada")

    app_row.status = data.status
    app_row.reviewed_by = current_user.id
    app_row.reviewed_at = datetime.now(timezone.utc)

    if data.status == "approved":
        role_id = data.scan_role_id
        if role_id is None:
            default_role = await db.scalar(
                select(ScanRole).where(ScanRole.name == "member")
            )
            if default_role is None:
                raise BadRequestException(
                    "Indica scan_role_id para asignar al nuevo miembro"
                )
            role_id = default_role.id
        else:
            role_exists = await db.scalar(
                select(ScanRole.id).where(ScanRole.id == role_id)
            )
            if role_exists is None:
                raise BadRequestException("El scan_role_id indicado no existe")

        existing_member = await db.scalar(
            select(ScanMember).where(
                ScanMember.scan_group_id == group_id,
                ScanMember.user_id == app_row.user_id,
            )
        )
        if existing_member is None:
            db.add(
                ScanMember(
                    scan_group_id=group_id,
                    user_id=app_row.user_id,
                    scan_role_id=role_id,
                )
            )
        else:
            existing_member.scan_role_id = role_id

    await db.commit()
    reloaded = await db.scalar(
        select(ScanGroupApplication)
        .options(selectinload(ScanGroupApplication.user))
        .where(ScanGroupApplication.id == app_row.id)
    )
    assert reloaded is not None
    return _to_application_read(reloaded)
