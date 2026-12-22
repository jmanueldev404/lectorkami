# Define y valida los datos de entrada y salida del módulo de capítulos.
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, field_validator


class ChapterPageRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    chapter_id: int
    page_number: int
    image_url: str
    width: int | None = None
    height: int | None = None


class ChapterSummaryRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    work_id: int
    scan_group_id: int | None = None
    uploaded_by: int | None = None
    chapter_number: Decimal
    volume_number: int | None = None
    title: str | None = None
    views_count: int
    page_count: int = 0
    is_published: bool
    published_at: datetime | None = None


class ChapterDetailRead(ChapterSummaryRead):
    pages: list[ChapterPageRead] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime


class ChapterCreateRequest(BaseModel):
    work_id: int = Field(..., gt=0)
    scan_group_id: int | None = Field(default=None, gt=0)
    chapter_number: Decimal = Field(..., gt=0, max_digits=8, decimal_places=2)
    volume_number: int | None = Field(default=None, ge=1)
    title: str | None = Field(default=None, max_length=255)
    is_published: bool = True

    @field_validator("title", mode="before")
    @classmethod
    def strip_title(cls, value: str | None) -> str | None:
        return value.strip() if value is not None else None


class ChapterUpdateRequest(BaseModel):
    scan_group_id: int | None = Field(default=None, gt=0)
    chapter_number: Decimal | None = Field(default=None, gt=0, max_digits=8, decimal_places=2)
    volume_number: int | None = Field(default=None, ge=1)
    title: str | None = Field(default=None, max_length=255)
    is_published: bool | None = None

    @field_validator("title", mode="before")
    @classmethod
    def strip_title(cls, value: str | None) -> str | None:
        return value.strip() if value is not None else None
