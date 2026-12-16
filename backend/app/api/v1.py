# Registra los routers de módulos bajo la ruta base de la API v1.
from fastapi import APIRouter

from app.modules.auth.router import router as auth_router
from app.modules.chapters.router import router as chapters_router
from app.modules.community.router import router as community_router
from app.modules.home.router import router as home_router
from app.modules.moderation.router import router as moderation_router
from app.modules.notifications.router import router as notifications_router
from app.modules.ranking.router import router as ranking_router
from app.modules.reading.router import router as reading_router
from app.modules.scans.router import router as scans_router
from app.modules.users.router import router as users_router
from app.modules.works.router import router as works_router

# Router principal con prefijo /api/v1 para toda la aplicación.
api_router = APIRouter(prefix="/api/v1")

# Autenticación, usuarios y catálogo de obras y capítulos.
api_router.include_router(auth_router, prefix="/auth", tags=["auth"])
api_router.include_router(users_router, prefix="/users", tags=["users"])
api_router.include_router(works_router, prefix="/works", tags=["works"])
api_router.include_router(chapters_router, prefix="/chapters", tags=["chapters"])

# Lectura, comunidad y grupos de scan.
api_router.include_router(reading_router, prefix="/reading", tags=["reading"])
api_router.include_router(community_router, prefix="/community", tags=["community"])
api_router.include_router(scans_router, prefix="/scans", tags=["scans"])

# Portada, rankings, moderación y notificaciones.
api_router.include_router(home_router, prefix="/home", tags=["home"])
api_router.include_router(ranking_router, prefix="/ranking", tags=["ranking"])
api_router.include_router(moderation_router, prefix="/moderation", tags=["moderation"])
api_router.include_router(notifications_router, prefix="/notifications", tags=["notifications"])
