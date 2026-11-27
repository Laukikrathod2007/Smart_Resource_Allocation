import datetime
import enum

from sqlalchemy import Boolean, Column, DateTime, Enum, Float, ForeignKey, Index, Integer, String, text
from sqlalchemy.orm import relationship

from database import Base


def utcnow() -> datetime.datetime:
    """Naive UTC timestamp. SQLite has no timezone type, so we store naive UTC everywhere."""
    return datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None)


class IncidentStatus(enum.Enum):
    REPORTED = "reported"
    ASSIGNED = "assigned"
    IN_PROGRESS = "in-progress"
    RESOLVED = "resolved"
    CANCELLED = "cancelled"


CLOSED_STATUSES = (IncidentStatus.RESOLVED, IncidentStatus.CANCELLED)


class UserRole(enum.Enum):
    ADMIN = "admin"
    OPERATOR = "operator"
    VIEWER = "viewer"


class Incident(Base):
    __tablename__ = "incidents"

    id = Column(Integer, primary_key=True, index=True)
    type = Column(String)  # food, water, medical, shelter, rescue, general
    description = Column(String)
    latitude = Column(Float)
    longitude = Column(Float)
    location_approx = Column(Boolean, default=False)  # True when no coordinates were supplied
    severity = Column(Integer)  # 1-10
    people_affected = Column(Integer)
    people_known = Column(Boolean, default=True)  # False when the message gave no count
    priority_score = Column(Float, default=0.0)
    status = Column(Enum(IncidentStatus), default=IncidentStatus.REPORTED)
    channel = Column(String, default="web")  # web, chatbot, whatsapp
    ai_source = Column(String, nullable=True)  # gemini, llm, heuristic
    created_at = Column(DateTime, default=utcnow)
    image_url = Column(String, nullable=True)

    reporter_id = Column(Integer, ForeignKey("reporters.id"))
    reporter = relationship("Reporter", back_populates="reports")
    tasks = relationship("Task", back_populates="incident")


class Volunteer(Base):
    __tablename__ = "volunteers"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String)
    skills = Column(String)  # comma-separated
    latitude = Column(Float)
    longitude = Column(Float)
    reliability_score = Column(Float, default=1.0)
    is_available = Column(Boolean, default=True)
    # Volunteers opt in to WhatsApp offers. The number is stored because we must send to it;
    # it is never returned by the API. phone_hash identifies inbound replies without a lookup on the raw number.
    whatsapp = Column(String, nullable=True)
    phone_hash = Column(String, nullable=True, unique=True, index=True)

    tasks = relationship("Task", back_populates="volunteer")

    @property
    def has_whatsapp(self) -> bool:
        return bool(self.whatsapp)


class Reporter(Base):
    __tablename__ = "reporters"

    id = Column(Integer, primary_key=True, index=True)
    # Holds a keyed hash ("h:<hex>") or an internal key ("user:<id>"), never a raw phone number.
    phone_number = Column(String, unique=True)
    name = Column(String, nullable=True)
    reliability_score = Column(Float, default=1.0)

    reports = relationship("Incident", back_populates="reporter")


class TaskState:
    """offered: waiting for the volunteer's WhatsApp reply. accepted: volunteer (or coordinator) took it.
    The rest are closed states and always have completed_at set."""
    OFFERED = "offered"
    ACCEPTED = "accepted"
    DONE = "done"
    DECLINED = "declined"
    EXPIRED = "expired"
    CANCELLED = "cancelled"


class Task(Base):
    __tablename__ = "tasks"

    id = Column(Integer, primary_key=True, index=True)
    incident_id = Column(Integer, ForeignKey("incidents.id"))
    volunteer_id = Column(Integer, ForeignKey("volunteers.id"))
    assigned_at = Column(DateTime, default=utcnow)
    completed_at = Column(DateTime, nullable=True)
    completion_proof_url = Column(String, nullable=True)
    state = Column(String, default=TaskState.OFFERED)
    accepted_at = Column(DateTime, nullable=True)  # set only when a volunteer accepts an offer

    incident = relationship("Incident", back_populates="tasks")
    volunteer = relationship("Volunteer", back_populates="tasks")

    # The database, not application code, guarantees one open task per volunteer and per incident.
    # This closes the race where two concurrent reports pick the same free volunteer.
    __table_args__ = (
        Index(
            "uq_task_open_volunteer", "volunteer_id", unique=True,
            sqlite_where=text("completed_at IS NULL"), postgresql_where=text("completed_at IS NULL"),
        ),
        Index(
            "uq_task_open_incident", "incident_id", unique=True,
            sqlite_where=text("completed_at IS NULL"), postgresql_where=text("completed_at IS NULL"),
        ),
    )


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    full_name = Column(String, nullable=True)
    password_hash = Column(String, nullable=False)
    role = Column(Enum(UserRole), default=UserRole.VIEWER, nullable=False)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=utcnow)
