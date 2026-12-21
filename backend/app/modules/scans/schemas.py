# Define y valida los datos de entrada y salida del módulo de grupos de traducción.
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.shared.validators import validate_http_url

ApplicationStatus = Literal["pending", "approved", "rejected"]


# Define el esquema o componente ScanRoleRead del módulo de grupos de traducción.
class ScanRoleRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    display_name: str


# Define el esquema o componente ScanMemberUserRead del módulo de grupos de traducción.
class ScanMemberUserRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    avatar_url: str | None = None
    is_verified: bool


# Define el esquema o componente ScanMemberRead del módulo de grupos de traducción.
class ScanMemberRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    scan_group_id: int
    user_id: int
    scan_role_id: int
    joined_at: datetime
    user: ScanMemberUserRead | None = None
    scan_role: ScanRoleRead | None = None


# Define el esquema o componente ScanGroupCreateRequest del módulo de grupos de traducción.
class ScanGroupCreateRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    description: str | None = None
    logo_url: str | None = Field(default=None, max_length=500)
    banner_url: str | None = Field(default=None, max_length=500)
    website_url: str | None = Field(default=None, max_length=500)
    discord_url: str | None = Field(default=None, max_length=500)
    donation_url: str | None = Field(default=None, max_length=500)

    @field_validator("name", mode="before")
    @classmethod
    def strip_name(cls, value: str) -> str:
        return value.strip() if isinstance(value, str) else value

    @field_validator("logo_url", "banner_url", "website_url", "discord_url", "donation_url")
    @classmethod
    def validate_urls(cls, value: str | None) -> str | None:
        return validate_http_url(value, field_label="La URL")


# Define el esquema o componente ScanGroupUpdateRequest del módulo de grupos de traducción.
class ScanGroupUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=100)
    description: str | None = None
    logo_url: str | None = Field(default=None, max_length=500)
    banner_url: str | None = Field(default=None, max_length=500)
    website_url: str | None = Field(default=None, max_length=500)
    discord_url: str | None = Field(default=None, max_length=500)
    donation_url: str | None = Field(default=None, max_length=500)
    is_active: bool | None = None

    @field_validator("name", mode="before")
    @classmethod
    def strip_name(cls, value: str | None) -> str | None:
        return value.strip() if isinstance(value, str) else value

    @field_validator("logo_url", "banner_url", "website_url", "discord_url", "donation_url")
    @classmethod
    def validate_urls(cls, value: str | None) -> str | None:
        return validate_http_url(value, field_label="La URL")


# Define el esquema o componente ScanGroupSummaryRead del módulo de grupos de traducción.
class ScanGroupSummaryRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    slug: str
    description: str | None = None
    logo_url: str | None = None
    owner_id: int
    is_verified: bool
    is_active: bool


# Define el esquema o componente ScanGroupDetailRead del módulo de grupos de traducción.
class ScanGroupDetailRead(ScanGroupSummaryRead):
    banner_url: str | None = None
    website_url: str | None = None
    discord_url: str | None = None
    donation_url: str | None = None
    created_at: datetime
    updated_at: datetime
    members: list[ScanMemberRead] = Field(default_factory=list)


# Define el esquema o componente ScanMemberUpsertRequest del módulo de grupos de traducción.
class ScanMemberUpsertRequest(BaseModel):
    user_id: int = Field(..., gt=0)
    scan_role_id: int = Field(..., gt=0)


# Define el esquema o componente ScanApplicationCreateRequest del módulo de grupos de traducción.
class ScanApplicationCreateRequest(BaseModel):
    message: str | None = Field(default=None, max_length=1000)


# Define el esquema o componente ScanApplicationReviewRequest del módulo de grupos de traducción.
class ScanApplicationReviewRequest(BaseModel):
    status: Literal["approved", "rejected"]
    scan_role_id: int | None = Field(default=None, gt=0)


# Define el esquema o componente ScanApplicationRead del módulo de grupos de traducción.
class ScanApplicationRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    scan_group_id: int
    user_id: int
    message: str | None = None
    status: str
    reviewed_by: int | None = None
    reviewed_at: datetime | None = None
    created_at: datetime
    applicant: ScanMemberUserRead | None = None
