# Define y valida los datos de entrada y salida del módulo de moderación.
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

ReportTargetType = Literal["work", "chapter", "comment", "user", "scan_group"]
ReportStatus = Literal["pending", "reviewing", "resolved", "dismissed"]


# Define el esquema o componente ReportCreateRequest del módulo de moderación.
class ReportCreateRequest(BaseModel):
    target_type: ReportTargetType
    target_id: int = Field(..., gt=0)
    reason: str = Field(..., min_length=2, max_length=50)
    details: str | None = Field(default=None, max_length=2000)

    @field_validator("reason", mode="before")
    @classmethod
    def strip_reason(cls, value: str) -> str:
        if not isinstance(value, str):
            return value
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("El motivo del reporte no puede estar vacío")
        return cleaned

    @field_validator("details", mode="before")
    @classmethod
    def strip_details(cls, value: str | None) -> str | None:
        if value is None or not isinstance(value, str):
            return value
        cleaned = value.strip()
        return cleaned or None


# Define el esquema o componente ReportReviewRequest del módulo de moderación.
class ReportReviewRequest(BaseModel):
    status: Literal["reviewing", "resolved", "dismissed"]


# Define el esquema o componente ReportRead del módulo de moderación.
class ReportRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    reporter_id: int
    target_type: str
    target_id: int
    reason: str
    details: str | None = None
    status: str
    resolved_by: int | None = None
    resolved_at: datetime | None = None
    created_at: datetime
