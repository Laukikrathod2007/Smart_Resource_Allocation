from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, Enum, Boolean
from sqlalchemy.orm import relationship
import datetime
import enum
from database import Base

class IncidentStatus(enum.Enum):
    REPORTED = "reported"
    ASSIGNED = "assigned"
    IN_PROGRESS = "in-progress"
    RESOLVED = "resolved"
    CANCELLED = "cancelled"


class UserRole(enum.Enum):
    ADMIN = "admin"
    OPERATOR = "operator"
    VIEWER = "viewer"

class Incident(Base):
    __tablename__ = "incidents"

    id = Column(Integer, primary_key=True, index=True)
    type = Column(String)  # food, water, medical, shelter, etc.
    description = Column(String)
    latitude = Column(Float)
    longitude = Column(Float)
    severity = Column(Integer)  # 1-10
    people_affected = Column(Integer)
    priority_score = Column(Float, default=0.0)
    status = Column(Enum(IncidentStatus), default=IncidentStatus.REPORTED)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    image_url = Column(String, nullable=True)
    
    reporter_id = Column(Integer, ForeignKey("reporters.id"))
    reporter = relationship("Reporter", back_populates="reports")
    tasks = relationship("Task", back_populates="incident")

class Volunteer(Base):
    __tablename__ = "volunteers"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String)
    skills = Column(String)  # Comma-separated list
    latitude = Column(Float)
    longitude = Column(Float)
    reliability_score = Column(Float, default=1.0)
    is_available = Column(Boolean, default=True)
    
    tasks = relationship("Task", back_populates="volunteer")

class Reporter(Base):
    __tablename__ = "reporters"

    id = Column(Integer, primary_key=True, index=True)
    phone_number = Column(String, unique=True)
    name = Column(String, nullable=True)
    reliability_score = Column(Float, default=1.0)
    
    reports = relationship("Incident", back_populates="reporter")

class Task(Base):
    __tablename__ = "tasks"

    id = Column(Integer, primary_key=True, index=True)
    incident_id = Column(Integer, ForeignKey("incidents.id"))
    volunteer_id = Column(Integer, ForeignKey("volunteers.id"))
    assigned_at = Column(DateTime, default=datetime.datetime.utcnow)
    completed_at = Column(DateTime, nullable=True)
    completion_proof_url = Column(String, nullable=True)
    
    incident = relationship("Incident", back_populates="tasks")
    volunteer = relationship("Volunteer", back_populates="tasks")


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    full_name = Column(String, nullable=True)
    password_hash = Column(String, nullable=False)
    role = Column(Enum(UserRole), default=UserRole.VIEWER, nullable=False)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
