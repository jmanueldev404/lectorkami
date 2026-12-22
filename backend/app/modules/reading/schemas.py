# Define y valida los datos de entrada y salida del módulo de lectura.
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.modules.works.schemas import WorkSummaryRead

LibraryStatus = Literal["reading", "plan_to_read", "completed", "on_hold", "dropped"]


class LibraryUpsertRequest(BaseModel):
    work_id: int = Field(..., gt=0)
    status: LibraryStatus = "reading"
    is_favorite: bool = False
    notify_new_chapters: bool = True


class LibraryEntryRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    user_id: int
    work_id: int
    status: str
    is_favorite: bool
    notify_new_chapters: bool
    created_at: datetime
    updated_at: datetime
    work: WorkSummaryRead | None = None


class ReadProgressUpsertRequest(BaseModel):
    chapter_id: int = Field(..., gt=0)
    last_page_read: int = Field(..., ge=1)
    is_completed: bool = False


class ReadProgressRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    user_id: int
    work_id: int
    chapter_id: int
    last_page_read: int
    is_completed: bool
    read_at: datetime
    updated_at: datetime
