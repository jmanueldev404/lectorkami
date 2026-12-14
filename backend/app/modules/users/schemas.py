# Define y valida los datos de entrada y salida del módulo de usuarios.
from datetime import datetime
import uuid

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.shared.validators import validate_http_url


# Define el esquema o componente PublicUserProfileRead del módulo de usuarios.
class PublicUserProfileRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    uuid: uuid.UUID
    username: str
    avatar_url: str | None = None
    banner_url: str | None = None
    bio: str | None = None
    is_verified: bool
    created_at: datetime


# Define el esquema o componente UserProfileUpdateRequest del módulo de usuarios.
class UserProfileUpdateRequest(BaseModel):
    bio: str | None = Field(default=None, max_length=1000)
    avatar_url: str | None = Field(default=None, max_length=500)
    banner_url: str | None = Field(default=None, max_length=500)

    @field_validator("avatar_url", "banner_url")
    @classmethod
    def validate_profile_urls(cls, value: str | None) -> str | None:
        return validate_http_url(value, field_label="La imagen")
