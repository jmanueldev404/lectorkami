# Define las rutas HTTP del módulo de inicio.
from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.modules.home.schemas import HomeFeedResponse
from app.modules.home.service import get_home_feed

router = APIRouter()


# Gestiona la operación correspondiente del módulo de inicio.
@router.get("/feed", response_model=HomeFeedResponse)
async def home_feed(
    db: Annotated[AsyncSession, Depends(get_db)],
    include_nsfw: bool = Query(default=False),
    limit: int = Query(default=16, ge=1, le=30),
):
    return await get_home_feed(db, include_nsfw=include_nsfw, limit=limit)
