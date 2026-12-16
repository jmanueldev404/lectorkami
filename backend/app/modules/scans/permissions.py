# Reglas de acceso y permisos para operaciones de equipos scan.
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import ForbiddenException, NotFoundException
from app.models.auth import User
from app.models.chapters import Chapter
from app.models.scans import ScanGroup, ScanMember, ScanRole
from app.models.works import Work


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
