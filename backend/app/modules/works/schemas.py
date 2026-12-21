# Define y valida los datos de entrada y salida del módulo de obras.
from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.shared.validators import validate_http_url

WorkType = Literal["manga", "manhwa", "manhua", "webtoon", "novel"]
WorkStatus = Literal["ongoing", "completed", "hiatus", "cancelled"]
DemographicType = Literal["shonen", "shojo", "seinen", "josei", "kodomo", "none"]


# Define el esquema o componente GenreRead del módulo de obras.
class GenreRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    slug: str


# Define el esquema o componente WorkCreateRequest del módulo de obras.
class WorkCreateRequest(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    alternative_titles: list[str] = Field(default_factory=list)
    synopsis: str | None = None
    cover_url: str | None = Field(default=None, max_length=500)
    banner_url: str | None = Field(default=None, max_length=500)
    work_type: WorkType = "manhwa"
    status: WorkStatus = "ongoing"
    demographic: DemographicType | None = None
    author: str | None = Field(default=None, max_length=150)
    artist: str | None = Field(default=None, max_length=150)
    release_year: int | None = Field(default=None, ge=1900, le=2100)
    is_nsfw: bool = False
    is_published: bool = True
    genre_ids: list[int] = Field(default_factory=list)

    @field_validator("title", mode="before")
    @classmethod
    def strip_title(cls, value: str) -> str:
        return value.strip() if isinstance(value, str) else value

    @field_validator("cover_url", "banner_url")
    @classmethod
    def validate_work_urls(cls, value: str | None) -> str | None:
        return validate_http_url(value, field_label="La imagen")


# Define el esquema o componente WorkUpdateRequest del módulo de obras.
class WorkUpdateRequest(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=255)
    alternative_titles: list[str] | None = None
    synopsis: str | None = None
    cover_url: str | None = Field(default=None, max_length=500)
    banner_url: str | None = Field(default=None, max_length=500)
    work_type: WorkType | None = None
    status: WorkStatus | None = None
    demographic: DemographicType | None = None
    author: str | None = Field(default=None, max_length=150)
    artist: str | None = Field(default=None, max_length=150)
    release_year: int | None = Field(default=None, ge=1900, le=2100)
    is_nsfw: bool | None = None
    is_published: bool | None = None
    genre_ids: list[int] | None = None

    @field_validator("title", mode="before")
    @classmethod
    def strip_title(cls, value: str | None) -> str | None:
        return value.strip() if isinstance(value, str) else value

    @field_validator("cover_url", "banner_url")
    @classmethod
    def validate_work_urls(cls, value: str | None) -> str | None:
        return validate_http_url(value, field_label="La imagen")


# Define el esquema o componente WorkSummaryRead del módulo de obras.
class WorkSummaryRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    slug: str
    cover_url: str | None = None
    work_type: str
    status: str
    demographic: str | None = None
    release_year: int | None = None
    is_nsfw: bool
    views_count: int
    rating_avg: Decimal
    rating_count: int
    bookmarks_count: int
    latest_chapter_at: datetime | None = None
    latest_chapter_number: Decimal | None = None
    genres: list[GenreRead] = Field(default_factory=list)


# Define el esquema o componente WorkDetailRead del módulo de obras.
class WorkDetailRead(WorkSummaryRead):
    alternative_titles: list[str] = Field(default_factory=list)
    synopsis: str | None = None
    banner_url: str | None = None
    author: str | None = None
    artist: str | None = None
    is_published: bool
    created_by: int | None = None
    created_at: datetime
    updated_at: datetime


# Define el esquema o componente WorkStorageAssetRead del módulo de obras.
class WorkStorageAssetRead(BaseModel):
    key: str
    url: str
    size: int
    last_modified: datetime | None = None
