# Define y valida los datos de entrada y salida del módulo de inicio.
from typing import Literal

from pydantic import BaseModel

from app.modules.works.schemas import WorkSummaryRead

FeaturedWorkCategory = Literal["new", "popular", "top_rated"]


# Define el esquema o componente FeaturedWorkRead del módulo de inicio.
class FeaturedWorkRead(WorkSummaryRead):
    category: FeaturedWorkCategory
    synopsis: str | None = None
    banner_url: str | None = None
    author: str | None = None
    artist: str | None = None


# Define el esquema o componente HomeFeedResponse del módulo de inicio.
class HomeFeedResponse(BaseModel):
    featured_works: list[FeaturedWorkRead]
    latest_works: list[WorkSummaryRead]
    popular_works: list[WorkSummaryRead]
