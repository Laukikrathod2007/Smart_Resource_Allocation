"""Report -> structured incident -> priority -> auto-assignment."""
import logging

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

import models
from config import settings
from logic.scoring import calculate_priority
from security import pseudonymize_phone
from services import dispatch
from services.ai_service import extract_incident_data

log = logging.getLogger("smartresource.pipeline")


def reporter_key(phone: str | None, user: models.User | None) -> str:
    if phone:
        return pseudonymize_phone(phone)
    if user is not None:
        return f"user:{user.id}"
    return "anonymous"


def get_or_create_reporter(db: Session, key: str) -> models.Reporter:
    reporter = db.query(models.Reporter).filter(models.Reporter.phone_number == key).first()
    if reporter:
        return reporter
    reporter = models.Reporter(phone_number=key)
    db.add(reporter)
    try:
        db.commit()
    except IntegrityError:
        # Another request created it first.
        db.rollback()
        reporter = db.query(models.Reporter).filter(models.Reporter.phone_number == key).one()
    db.refresh(reporter)
    return reporter


def try_auto_assign(db: Session, incident: models.Incident) -> int | None:
    """Offer the incident to the best free volunteer (see services/dispatch.py)."""
    task = dispatch.assign_next(db, incident)
    return task.volunteer_id if task else None


def create_incident(
    db: Session,
    text: str,
    latitude: float | None,
    longitude: float | None,
    phone: str | None,
    channel: str,
    user: models.User | None = None,
) -> tuple[models.Incident, dict, int | None]:
    reporter = get_or_create_reporter(db, reporter_key(phone, user))
    ai = extract_incident_data(text)

    approx = latitude is None or longitude is None
    lat = settings.default_latitude if approx else latitude
    lon = settings.default_longitude if approx else longitude

    incident = models.Incident(
        type=ai["type"],
        description=ai["description"],
        latitude=lat,
        longitude=lon,
        location_approx=approx,
        severity=ai["severity"],
        people_affected=ai["people_affected"],
        people_known=ai["people_known"],
        priority_score=calculate_priority(ai["severity"], ai["people_affected"], ai["people_known"]),
        channel=channel,
        ai_source=ai["source"],
        reporter_id=reporter.id,
    )
    db.add(incident)
    db.commit()
    db.refresh(incident)

    # Volunteers can't be routed to an unknown location, so approximate reports wait for a coordinator.
    assigned = None if approx else try_auto_assign(db, incident)
    log.info(
        "incident created id=%s channel=%s type=%s severity=%s ai_source=%s extract_ms=%s assigned=%s",
        incident.id, channel, incident.type, incident.severity, ai["source"], ai.get("extract_ms"), assigned,
    )
    return incident, ai, assigned
