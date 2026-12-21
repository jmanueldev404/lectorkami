# Define y valida los datos de entrada y salida del módulo de clasificación.
from datetime import date
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict

from app.modules.works.schemas import WorkSummaryRead

RankingMetric = Literal["views", "rating", "bookmarks", "trending"]
RankingPeriod = Literal["day", "week", "month", "all"]


# Define el esquema o componente RankingEntryRead del módulo de clasificación.
class RankingEntryRead(BaseModel):
    rank: int
    period_views: int | None = None
    period_bookmarks: int | None = None
    period_rating: Decimal | None = None
    work: WorkSummaryRead


# Define el esquema o componente DailyStatRead del módulo de clasificación.
class DailyStatRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    work_id: int
    stat_date: date
    views_count: int
    bookmarks_gained: int
