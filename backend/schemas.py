import re
from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator

from models import IncidentStatus, UserRole

PHONE_RE = re.compile(r"^\+?\d{8,15}$")
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class Incident(ORMModel):
    id: int
    type: str
    description: str
    latitude: float
    longitude: float
    location_approx: bool = False
    severity: int
    people_affected: int
    people_known: bool = True
    priority_score: float
    status: IncidentStatus
    channel: Optional[str] = None
    ai_source: Optional[str] = None
    created_at: datetime
    reporter_id: int


class Volunteer(ORMModel):
    id: int
    name: str
    skills: str
    latitude: float
    longitude: float
    is_available: bool
    reliability_score: float
    has_whatsapp: bool = False  # the number itself is never returned


class VolunteerContact(BaseModel):
    whatsapp: Optional[str] = None

    @field_validator("whatsapp")
    @classmethod
    def valid_whatsapp(cls, v: Optional[str]) -> Optional[str]:
        if v is None or v.strip() == "":
            return None
        cleaned = re.sub(r"[\s\-()]", "", v)
        if cleaned.startswith("whatsapp:"):
            cleaned = cleaned[len("whatsapp:"):]
        if not re.fullmatch(r"\+\d{8,15}", cleaned):
            raise ValueError("use international format, e.g. +919812345678")
        return cleaned


class Task(ORMModel):
    id: int
    incident_id: int
    volunteer_id: int
    assigned_at: datetime
    completed_at: Optional[datetime] = None
    completion_proof_url: Optional[str] = None
    state: Optional[str] = None
    accepted_at: Optional[datetime] = None


class TaskCreate(BaseModel):
    incident_id: int = Field(..., ge=1)
    volunteer_id: int = Field(..., ge=1)


class TaskProofInput(BaseModel):
    photo_url: str = Field(..., min_length=5, max_length=500)
    completion_notes: str = Field(..., min_length=5, max_length=1000)
    latitude: Optional[float] = Field(default=None, ge=-90, le=90)
    longitude: Optional[float] = Field(default=None, ge=-180, le=180)

    @field_validator("photo_url")
    @classmethod
    def must_be_http_or_upload(cls, v: str) -> str:
        # Either an external http(s) link or a file returned by POST /uploads.
        if not v.lower().startswith(("http://", "https://", "/uploads/")):
            raise ValueError("photo_url must be an http(s) URL or an /uploads/ path")
        return v


class IncidentStatusUpdate(BaseModel):
    status: IncidentStatus


class UserCreate(BaseModel):
    email: str = Field(..., max_length=254)
    full_name: Optional[str] = Field(default=None, max_length=120)
    password: str = Field(..., min_length=10, max_length=128)
    role: UserRole = UserRole.VIEWER

    @field_validator("email")
    @classmethod
    def valid_email(cls, v: str) -> str:
        v = v.strip().lower()
        if not EMAIL_RE.match(v):
            raise ValueError("invalid email")
        return v


class User(ORMModel):
    id: int
    email: str
    full_name: Optional[str] = None
    role: UserRole
    is_active: bool
    created_at: datetime


class LoginInput(BaseModel):
    email: str = Field(..., max_length=254)
    password: str = Field(..., max_length=128)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: User


class ReportInput(BaseModel):
    """A community need. Location and phone are optional; the server never invents them."""

    text: str = Field(..., min_length=5, max_length=2000)
    latitude: Optional[float] = Field(default=None, ge=-90, le=90)
    longitude: Optional[float] = Field(default=None, ge=-180, le=180)
    phone_number: Optional[str] = None

    @field_validator("text")
    @classmethod
    def strip_text(cls, v: str) -> str:
        v = v.strip()
        if len(v) < 5:
            raise ValueError("text must have at least 5 non-space characters")
        return v

    @field_validator("phone_number")
    @classmethod
    def validate_phone(cls, v: Optional[str]) -> Optional[str]:
        if v is None or v.strip() == "":
            return None
        cleaned = re.sub(r"[\s\-()]", "", v)
        if not PHONE_RE.match(cleaned):
            raise ValueError("phone_number must be 8-15 digits, optional leading +")
        return cleaned


class ReportResponse(BaseModel):
    incident_id: int
    status: IncidentStatus
    type: str
    severity: int
    people_affected: int
    people_known: bool
    priority_score: float
    ai_source: str
    assigned_volunteer_id: Optional[int] = None


class RiskZone(BaseModel):
    latitude: float
    longitude: float
    risk_score: float
    incident_count: int
    open_count: int
    severity_index: float


class Health(BaseModel):
    status: str
    database: str
    ai_provider: str
    version: str
