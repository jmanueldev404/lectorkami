# Define y valida los datos de entrada y salida del módulo de comunidad.
from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


# Define el esquema o componente RatingUpsertRequest del módulo de comunidad.
class RatingUpsertRequest(BaseModel):
    work_id: int = Field(..., gt=0)
    score: Decimal = Field(..., ge=Decimal("1.0"), le=Decimal("10.0"), max_digits=3, decimal_places=1)


# Define el esquema o componente RatingRead del módulo de comunidad.
class RatingRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    user_id: int
    work_id: int
    score: Decimal
    created_at: datetime
    updated_at: datetime


# Define el esquema o componente CommentCreateRequest del módulo de comunidad.
class CommentCreateRequest(BaseModel):
    work_id: int = Field(..., gt=0)
    chapter_id: int | None = Field(default=None, gt=0)
    parent_id: int | None = Field(default=None, gt=0)
    content: str = Field(..., min_length=1, max_length=2000)
    is_spoiler: bool = False

    @field_validator("content", mode="before")
    @classmethod
    def strip_content(cls, value: str) -> str:
        if not isinstance(value, str):
            return value
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("El comentario no puede estar vacío")
        return cleaned


# Define el esquema o componente CommentUpdateRequest del módulo de comunidad.
class CommentUpdateRequest(BaseModel):
    content: str | None = Field(default=None, min_length=1, max_length=2000)
    is_spoiler: bool | None = None

    @field_validator("content", mode="before")
    @classmethod
    def strip_content(cls, value: str | None) -> str | None:
        if value is None or not isinstance(value, str):
            return value
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("El comentario no puede estar vacío")
        return cleaned


# Define el esquema o componente CommentAuthorRead del módulo de comunidad.
class CommentAuthorRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    avatar_url: str | None = None
    is_verified: bool


# Define el esquema o componente CommentRead del módulo de comunidad.
class CommentRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    work_id: int
    chapter_id: int | None = None
    parent_id: int | None = None
    content: str
    is_spoiler: bool
    likes_count: int
    dislikes_count: int
    is_deleted: bool
    created_at: datetime
    updated_at: datetime
    author: CommentAuthorRead | None = None


# Define el esquema o componente ReactionUpsertRequest del módulo de comunidad.
class ReactionUpsertRequest(BaseModel):
    reaction: Literal[1, -1]


# Define el esquema o componente ReactionRead del módulo de comunidad.
class ReactionRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    user_id: int
    comment_id: int
    reaction: int
    created_at: datetime
    updated_at: datetime


# Define el esquema o componente FollowSummaryRead del módulo de comunidad.
class FollowSummaryRead(BaseModel):
    user_id: int
    followers_count: int
    following_count: int
    is_following: bool = False
