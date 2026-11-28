"""The volunteer loop: offer a task, handle YES / NO / DONE, move on when nobody answers.

Volunteer states for a task:
  offered  -> volunteer has a WhatsApp number and was messaged; waiting for a reply.
  accepted -> volunteer replied YES, or a coordinator assigned someone without WhatsApp.
  done / declined / expired / cancelled -> closed (completed_at set).

When an offer is declined or expires, the next best free volunteer who has not already been
asked for this incident gets it. The unique partial index on open tasks keeps this race-safe.
"""
import logging
import re
from datetime import timedelta

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

import models
from config import settings
from logic.matching import find_best_volunteers
from services import notifier

log = logging.getLogger("smartresource.dispatch")
TS = models.TaskState

YES_WORDS = {"yes", "y", "haan", "ha", "han", "ho", "accept", "ok", "okay", "हाँ", "हां", "हो"}
NO_WORDS = {"no", "n", "nahi", "nahin", "nai", "naahi", "decline", "busy", "नहीं", "नाही"}
DONE_WORDS = {"done", "completed", "complete", "ho gaya", "hogaya", "zala", "jhala", "पूर्ण", "हो गया", "झाले"}


def parse_reply(text: str) -> str | None:
    """Map a volunteer's reply to yes / no / done. Only the first word (or two) counts, so a
    volunteer writing a normal message isn't misread. Returns None if it isn't a command."""
    t = re.sub(r"[^\w\s\u0900-\u097f]", " ", (text or "").lower()).split()
    if not t:
        return None
    first, first_two = t[0], " ".join(t[:2])
    if first_two in DONE_WORDS or first in DONE_WORDS:
        return "done"
    if first in YES_WORDS:
        return "yes"
    if first in NO_WORDS:
        return "no"
    return None


EMERGENCY_NOTE = "For life-threatening emergencies call 112."


def offer_message(incident: models.Incident, task: models.Task) -> str:
    people = f"{incident.people_affected} people" if incident.people_known else "people count not stated"
    maps = f"https://maps.google.com/?q={incident.latitude:.5f},{incident.longitude:.5f}"
    return (
        f"New request #{incident.id} near you: {incident.type}, urgency {incident.severity}/10, {people}.\n"
        f"\"{(incident.description or '')[:200]}\"\n"
        f"Location: {maps}\n"
        f"Reply YES to accept or NO to pass. If there's no reply in {settings.offer_timeout_minutes} min, "
        f"it goes to the next volunteer."
    )


def _already_asked(db: Session, incident_id: int) -> set[int]:
    return {vid for (vid,) in db.query(models.Task.volunteer_id).filter(models.Task.incident_id == incident_id)}


def _free_volunteers(db: Session, exclude: set[int]) -> list[models.Volunteer]:
    busy = db.query(models.Task.volunteer_id).filter(models.Task.completed_at.is_(None))
    q = db.query(models.Volunteer).filter(models.Volunteer.is_available.is_(True), ~models.Volunteer.id.in_(busy))
    if exclude:
        q = q.filter(~models.Volunteer.id.in_(exclude))
    return q.all()


def assign_next(db: Session, incident: models.Incident) -> models.Task | None:
    """Give the incident to the best free volunteer not yet asked for it. Returns the task or None."""
    if incident.status in models.CLOSED_STATUSES or incident.location_approx:
        return None
    exclude = _already_asked(db, incident.id)
    for match in find_best_volunteers(incident, _free_volunteers(db, exclude), limit=5):
        volunteer = match["volunteer"]
        state = TS.OFFERED if volunteer.whatsapp else TS.ACCEPTED
        task = models.Task(incident_id=incident.id, volunteer_id=volunteer.id, state=state)
        db.add(task)
        incident.status = models.IncidentStatus.ASSIGNED
        try:
            db.commit()
        except IntegrityError:
            db.rollback()
            db.refresh(incident)
            log.info("volunteer %s taken concurrently; trying next", volunteer.id)
            continue
        db.refresh(task)
        if state == TS.OFFERED:
            notifier.send_to_volunteer(volunteer, offer_message(incident, task))
        log.info("task offered id=%s incident=%s volunteer=%s state=%s", task.id, incident.id, volunteer.id, state)
        return task
    # Nobody left: back to the coordinator queue.
    if incident.status == models.IncidentStatus.ASSIGNED and not _open_task(db, incident.id):
        incident.status = models.IncidentStatus.REPORTED
        db.commit()
    return None


def _open_task(db: Session, incident_id: int) -> models.Task | None:
    return db.query(models.Task).filter(models.Task.incident_id == incident_id, models.Task.completed_at.is_(None)).first()


def _close(task: models.Task, state: str) -> None:
    task.state = state
    task.completed_at = models.utcnow()


def _adjust_reliability(volunteer: models.Volunteer, delta: float) -> None:
    volunteer.reliability_score = round(max(0.0, min(1.0, float(volunteer.reliability_score or 0.8) + delta)), 3)


def handle_volunteer_reply(db: Session, volunteer: models.Volunteer, text: str, has_media: bool) -> str:
    """Process an inbound WhatsApp message from a registered volunteer. Returns the reply text."""
    command = parse_reply(text)
    task = (
        db.query(models.Task)
        .filter(models.Task.volunteer_id == volunteer.id, models.Task.completed_at.is_(None))
        .first()
    )
    if task is None:
        return "You have no open task right now. Thank you for volunteering."
    incident = db.get(models.Incident, task.incident_id)

    if task.state == TS.OFFERED:
        if command == "yes":
            task.state = TS.ACCEPTED
            task.accepted_at = models.utcnow()
            incident.status = models.IncidentStatus.IN_PROGRESS
            db.commit()
            log.info("task accepted id=%s volunteer=%s", task.id, volunteer.id)
            return (f"Thanks, request #{incident.id} is yours. Location: "
                    f"https://maps.google.com/?q={incident.latitude:.5f},{incident.longitude:.5f}\n"
                    f"When finished, reply DONE with a photo.")
        if command == "no":
            _close(task, TS.DECLINED)
            db.commit()
            log.info("task declined id=%s volunteer=%s", task.id, volunteer.id)
            nxt = assign_next(db, incident)
            return "No problem, we've passed it on." + ("" if nxt else " A coordinator will take it from here.")
        return f"You have a pending request #{incident.id}. Reply YES to accept or NO to pass."

    # accepted
    if command == "done":
        if not has_media:
            return "Please reply DONE with a photo of the completed work so we can close the request."
        return "__DONE_WITH_MEDIA__"  # main.py stores the photo then calls complete_task
    if command == "no":
        _close(task, TS.DECLINED)
        incident.status = models.IncidentStatus.REPORTED
        _adjust_reliability(volunteer, -0.02)
        db.commit()
        assign_next(db, incident)
        return "Okay, we've released the request and are finding someone else."
    return f"You're on request #{incident.id}. Reply DONE with a photo when finished, or NO to hand it back."


def complete_task(db: Session, volunteer: models.Volunteer, photo_url: str, notes: str) -> models.Task | None:
    task = (
        db.query(models.Task)
        .filter(models.Task.volunteer_id == volunteer.id, models.Task.completed_at.is_(None),
                models.Task.state == TS.ACCEPTED)
        .first()
    )
    if task is None:
        return None
    incident = db.get(models.Incident, task.incident_id)
    _close(task, TS.DONE)
    task.completion_proof_url = f"photo={photo_url};notes={notes[:180]};via=whatsapp"
    incident.status = models.IncidentStatus.RESOLVED
    _adjust_reliability(volunteer, +0.01)
    db.commit()
    log.info("task done id=%s volunteer=%s via whatsapp", task.id, volunteer.id)
    return task


def expire_stale_offers(db: Session, now=None) -> int:
    """Close offers nobody answered in time and pass each incident on. Returns how many expired."""
    now = now or models.utcnow()
    cutoff = now - timedelta(minutes=settings.offer_timeout_minutes)
    stale = (
        db.query(models.Task)
        .filter(models.Task.state == TS.OFFERED, models.Task.completed_at.is_(None), models.Task.assigned_at < cutoff)
        .all()
    )
    for task in stale:
        _close(task, TS.EXPIRED)
        volunteer = db.get(models.Volunteer, task.volunteer_id)
        if volunteer:
            _adjust_reliability(volunteer, -0.01)
        db.commit()
        log.info("offer expired id=%s volunteer=%s", task.id, task.volunteer_id)
        incident = db.get(models.Incident, task.incident_id)
        if incident:
            assign_next(db, incident)
    return len(stale)


def attach_location(db: Session, reporter_id: int, lat: float, lon: float) -> models.Incident | None:
    """A reporter shared their location after the report: fix the newest open approximate incident and assign."""
    incident = (
        db.query(models.Incident)
        .filter(models.Incident.reporter_id == reporter_id, models.Incident.location_approx.is_(True),
                models.Incident.status.notin_(models.CLOSED_STATUSES))
        .order_by(models.Incident.created_at.desc())
        .first()
    )
    if incident is None:
        return None
    incident.latitude, incident.longitude, incident.location_approx = lat, lon, False
    db.commit()
    assign_next(db, incident)
    db.refresh(incident)
    return incident
