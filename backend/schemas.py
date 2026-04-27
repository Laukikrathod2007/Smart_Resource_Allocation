from pydantic import BaseModel, Field, validator
import re

from typing import List, Optional
from datetime import datetime
from models import IncidentStatus, UserRole

class ReporterBase(BaseModel):
    phone_number: str
    name: Optional[str] = None

class Reporter(ReporterBase):
    id: int
    reliability_score: float

    class Config:
        from_attributes = True

class IncidentBase(BaseModel):
    type: str = Field(..., min_length=2, max_length=50)
    description: str = Field(..., min_length=5)
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    severity: int = Field(..., ge=1, le=10)
    people_affected: int = Field(..., ge=0)

class IncidentCreate(IncidentBase):
    phone_number: str  # To link to/create reporter

class Incident(IncidentBase):
    id: int
    priority_score: float
    status: IncidentStatus
    created_at: datetime
    image_url: Optional[str] = None
    reporter_id: int

    class Config:
        from_attributes = True

class VolunteerBase(BaseModel):
    name: str
    skills: str
    latitude: float
    longitude: float
    is_available: bool = True

class Volunteer(VolunteerBase):
    id: int
    reliability_score: float

    class Config:
        from_attributes = True

class Task(BaseModel):
    id: int
    incident_id: int
    volunteer_id: int
    assigned_at: datetime
    completed_at: Optional[datetime] = None
    completion_proof_url: Optional[str] = None

    class Config:
        from_attributes = True

class TaskCreate(BaseModel):
    incident_id: int
    volunteer_id: int

class TaskProofInput(BaseModel):
    photo_url: str = Field(..., min_length=5)
    completion_notes: str = Field(..., min_length=5, max_length=1000)
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)

class IncidentStatusUpdate(BaseModel):
    status: IncidentStatus


class UserBase(BaseModel):
    email: str
    full_name: Optional[str] = None


class UserCreate(UserBase):
    password: str = Field(..., min_length=8)
    role: UserRole = UserRole.VIEWER


class User(UserBase):
    id: int
    role: UserRole
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True


class LoginInput(BaseModel):
    email: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: User
        
class ReportInput(BaseModel):
    text: str = Field(..., min_length=2)
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    phone_number: str

    @validator('phone_number')
    def validate_phone(cls, v):
        if not re.match(r'^\+?1?\d{9,15}$', v):
            raise ValueError('Invalid phone number format')
        return v
    
    image_base64: Optional[str] = None


class ChatbotReportInput(ReportInput):
    channel: Optional[str] = "web"


class ChatbotReportResponse(BaseModel):
    incident_id: int
    status: IncidentStatus
    type: str
    severity: int
    people_affected: int
    priority_score: float
    ai_source: str


class RiskZone(BaseModel):
    latitude: float
    longitude: float
    risk_score: float
    incident_count: int
    severity_index: float
