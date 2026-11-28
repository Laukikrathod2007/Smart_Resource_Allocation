import hmac
import logging
import math
import os
import time
import uuid
from contextlib import asynccontextmanager
from typing import List

from fastapi import Depends, FastAPI, File, Header, HTTPException, Request, UploadFile, status
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, Response
from sqlalchemy import func, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

import models
import schemas
import schema_upgrade
import uploads
from config import DEFAULT_ADMIN_PASSWORD, settings
from database import SessionLocal, engine, get_db
from deps import ADMINS, ANY_ROLE, OPERATORS, get_optional_user
from ratelimit import rate_limited
from security import hash_password, verify_password, create_access_token, pseudonymize_phone
from services import dispatch, twilio_utils
from services.pipeline import create_incident

VERSION = "1.1.0"

logging.basicConfig(
    level=os.getenv("LOG_LEVEL", "INFO"),
    format="%(asctime)s %(levelname)s %(name)s %(message)s",
)
log = logging.getLogger("smartresource")

DEMO_VOLUNTEERS = [
    ("Aarav Sharma", "medical, triage", 19.0760, 72.8777, 0.92),
    ("Priya Nair", "water, logistics", 19.0800, 72.8800, 0.89),
    ("Rohan Patel", "shelter, construction", 19.0700, 72.8700, 0.91),
    ("Ananya Iyer", "food, distribution", 19.0715, 72.8795, 0.95),
    ("Vikram Singh", "rescue, transport", 19.0820, 72.8710, 0.90),
    ("Neha Kulkarni", "medical, shelter", 19.0660, 72.8610, 0.93),
    ("Kabir Mehta", "water, rescue", 19.0910, 72.8890, 0.88),
]


def seed_demo_volunteers(db: Session) -> int:
    """Idempotent: adds only names that are not already present."""
    existing = {name for (name,) in db.query(models.Volunteer.name).all()}
    added = 0
    for name, skills, lat, lon, rel in DEMO_VOLUNTEERS:
        if name not in existing:
            db.add(models.Volunteer(name=name, skills=skills, latitude=lat, longitude=lon, reliability_score=rel))
            added += 1
    db.commit()
    return added


def bootstrap(db: Session) -> None:
    email = settings.bootstrap_admin_email
    password = settings.bootstrap_admin_password
    if email and password:
        if password == DEFAULT_ADMIN_PASSWORD or len(password) < 10:
            raise RuntimeError("BOOTSTRAP_ADMIN_PASSWORD must be at least 10 characters and not the old demo default")
        if not db.query(models.User).filter(models.User.email == email).first():
            db.add(models.User(
                email=email, full_name=settings.bootstrap_admin_name,
                password_hash=hash_password(password), role=models.UserRole.ADMIN, is_active=True,
            ))
            db.commit()
            log.info("bootstrap admin created")
    if settings.seed_demo_data:
        added = seed_demo_volunteers(db)
        if added:
            log.info("seeded %s demo volunteers", added)


async def _offer_sweeper(interval: float) -> None:
    """Every `interval` seconds, pass unanswered WhatsApp offers on to the next volunteer."""
    import asyncio

    while True:
        await asyncio.sleep(interval)
        db = SessionLocal()
        try:
            expired = await run_in_threadpool(dispatch.expire_stale_offers, db)
            if expired:
                log.info("offer sweep: %s expired", expired)
        except Exception:  # noqa: BLE001 - one failed sweep must not stop the loop
            log.exception("offer sweep failed")
        finally:
            db.close()


@asynccontextmanager
async def lifespan(_: FastAPI):
    import asyncio

    models.Base.metadata.create_all(bind=engine)
    schema_upgrade.upgrade(engine)
    db = SessionLocal()
    try:
        bootstrap(db)
    finally:
        db.close()
    sweeper = None
    if settings.offer_sweep_seconds > 0:
        sweeper = asyncio.create_task(_offer_sweeper(settings.offer_sweep_seconds))
    yield
    if sweeper:
        sweeper.cancel()


app = FastAPI(title="Smart Resource Allocation API", version=VERSION, lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=False,  # auth uses a bearer header, not cookies
    allow_methods=["GET", "POST", "PATCH", "PUT"],
    allow_headers=["Authorization", "Content-Type", "X-Chatbot-Secret", "X-Request-ID"],
    expose_headers=["X-Request-ID"],
)


access_log = logging.getLogger("smartresource.access")


@app.middleware("http")
async def request_log(request: Request, call_next):
    """One line per request with an ID and latency, so p95 can be computed from logs.
    Logs method, path and status only: never bodies, headers or query strings."""
    incoming = request.headers.get("X-Request-ID", "")
    rid = incoming if incoming.isalnum() and len(incoming) <= 64 else uuid.uuid4().hex[:12]
    started = time.perf_counter()
    try:
        response = await call_next(request)
    except Exception:
        access_log.exception("rid=%s method=%s path=%s status=500", rid, request.method, request.url.path)
        raise
    ms = (time.perf_counter() - started) * 1000
    response.headers["X-Request-ID"] = rid
    access_log.info("rid=%s method=%s path=%s status=%s ms=%.1f",
                    rid, request.method, request.url.path, response.status_code, ms)
    return response


@app.get("/")
def read_root():
    return {"message": "Smart Resource Allocation API is running", "version": VERSION}


@app.get("/health", response_model=schemas.Health)
def health(response: Response):
    db_state = "ok"
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
    except Exception:  # noqa: BLE001 - any DB failure means unhealthy
        db_state = "down"
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    provider = os.getenv("AI_PROVIDER", "").strip() or "heuristic"
    if provider == "gemini" and not os.getenv("GEMINI_API_KEY"):
        provider = "heuristic (gemini key missing)"
    return {"status": "ok" if db_state == "ok" else "degraded", "database": db_state,
            "ai_provider": provider, "version": VERSION}


# --- Auth ---

@app.post("/auth/register", response_model=schemas.User, dependencies=[Depends(rate_limited("register"))])
def register_user(
    user_in: schemas.UserCreate,
    db: Session = Depends(get_db),
    creator: models.User | None = Depends(get_optional_user),
):
    creator_is_admin = creator is not None and creator.role == models.UserRole.ADMIN
    if not creator_is_admin:
        if not settings.allow_self_registration:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Self-registration is disabled; ask an admin")
        if user_in.role != models.UserRole.VIEWER:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only admin can create operator/admin users")

    if db.query(models.User).filter(models.User.email == user_in.email).first():
        raise HTTPException(status_code=400, detail="Email already registered")

    user = models.User(
        email=user_in.email, full_name=user_in.full_name,
        password_hash=hash_password(user_in.password), role=user_in.role, is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@app.post("/auth/login", response_model=schemas.TokenResponse, dependencies=[Depends(rate_limited("login"))])
def login_user(payload: schemas.LoginInput, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.email == payload.email.strip().lower()).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")
    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="User is inactive")
    token = create_access_token(subject=str(user.id), role=user.role.value)
    return {"access_token": token, "token_type": "bearer", "user": user}


@app.get("/auth/me", response_model=schemas.User)
def get_me(current_user: models.User = Depends(ANY_ROLE)):
    return current_user


# --- Intake ---

def _report_response(incident: models.Incident, ai: dict, assigned: int | None) -> dict:
    return {
        "incident_id": incident.id,
        "status": incident.status,
        "type": incident.type,
        "severity": incident.severity,
        "people_affected": incident.people_affected,
        "people_known": incident.people_known,
        "priority_score": incident.priority_score,
        "ai_source": ai.get("source", "heuristic"),
        "assigned_volunteer_id": assigned,
    }


@app.post("/report", response_model=schemas.ReportResponse)
async def report_incident(
    report: schemas.ReportInput,
    db: Session = Depends(get_db),
    user: models.User = Depends(OPERATORS),
):
    incident, ai, assigned = await run_in_threadpool(
        create_incident, db, report.text, report.latitude, report.longitude, report.phone_number, "web", user
    )
    return _report_response(incident, ai, assigned)


@app.post("/chatbot/report", response_model=schemas.ReportResponse, dependencies=[Depends(rate_limited("chatbot"))])
async def chatbot_report(
    report: schemas.ReportInput,
    db: Session = Depends(get_db),
    x_chatbot_secret: str | None = Header(default=None),
):
    """Server-to-server intake (e.g. a chatbot platform). Disabled unless CHATBOT_WEBHOOK_SECRET is set.
    The secret must never be shipped to a browser."""
    if not settings.chatbot_secret:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Chatbot intake is not configured")
    if not x_chatbot_secret or not hmac.compare_digest(x_chatbot_secret, settings.chatbot_secret):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid chatbot secret")
    incident, ai, assigned = await run_in_threadpool(
        create_incident, db, report.text, report.latitude, report.longitude, report.phone_number, "chatbot", None
    )
    return _report_response(incident, ai, assigned)


def _twiml(text_value: str) -> Response:
    return Response(content=twilio_utils.twiml_message(text_value), media_type="text/xml")


TWILIO_MEDIA_HOSTS = ("api.twilio.com", "mms.twiliocdn.com", "media.twiliocdn.com")


def _store_twilio_media(media_url: str) -> str:
    """Download a proof photo sent over WhatsApp and store it like a web upload.

    Only Twilio's own media hosts are fetched (prevents the webhook being used to make the server
    request arbitrary URLs). If the download fails, the Twilio URL is kept as the reference."""
    from urllib.parse import urlsplit
    import base64
    import urllib.request

    parts = urlsplit(media_url or "")
    if parts.scheme != "https" or parts.hostname not in TWILIO_MEDIA_HOSTS:
        return "whatsapp-media-unavailable"
    if settings.notify_mode != "twilio" or not settings.twilio_account_sid:
        return media_url
    auth = base64.b64encode(f"{settings.twilio_account_sid}:{settings.twilio_auth_token}".encode()).decode()
    try:
        req = urllib.request.Request(media_url, headers={"Authorization": f"Basic {auth}"})
        with urllib.request.urlopen(req, timeout=10) as resp:
            return f"/uploads/{uploads.save(resp.read(uploads.MAX_BYTES + 1))}"
    except Exception as exc:  # noqa: BLE001 - keep the Twilio reference rather than fail the volunteer
        log.warning("whatsapp media download failed: %s", type(exc).__name__)
        return media_url


@app.post("/whatsapp/webhook", dependencies=[Depends(rate_limited("whatsapp"))])
async def whatsapp_webhook(
    request: Request,
    x_twilio_signature: str | None = Header(default=None, alias="X-Twilio-Signature"),
    db: Session = Depends(get_db),
):
    form = await request.form()
    form_payload = {k: str(v) for k, v in form.items()}

    if settings.twilio_enforce_signature:
        urls = twilio_utils.url_variants(settings.twilio_webhook_url) + twilio_utils.url_variants(str(request.url))
        if not twilio_utils.verify_signature(settings.twilio_auth_token, urls, form_payload, x_twilio_signature):
            if not settings.twilio_allow_unverified:
                log.warning("rejected whatsapp webhook: bad signature")
                raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid Twilio signature")
            log.warning("accepting unverified whatsapp webhook (TWILIO_ALLOW_UNVERIFIED_ON_FAILURE=true, dev only)")

    body = (form_payload.get("Body") or "").strip()
    phone = twilio_utils.normalize_phone(form_payload.get("From") or form_payload.get("WaId") or "") or None
    lat = lon = None
    try:
        if "Latitude" in form_payload and "Longitude" in form_payload:
            lat, lon = float(form_payload["Latitude"]), float(form_payload["Longitude"])
            if not (-90 <= lat <= 90 and -180 <= lon <= 180):
                lat = lon = None
    except ValueError:
        lat = lon = None

    # 1. A registered volunteer replying YES / NO / DONE.
    volunteer = None
    if phone:
        volunteer = db.query(models.Volunteer).filter(
            models.Volunteer.phone_hash == pseudonymize_phone(phone)
        ).first()
    if volunteer is not None:
        has_media = int(form_payload.get("NumMedia") or 0) > 0
        reply = await run_in_threadpool(dispatch.handle_volunteer_reply, db, volunteer, body, has_media)
        if reply == "__DONE_WITH_MEDIA__":
            media_url = form_payload.get("MediaUrl0", "")
            photo = await run_in_threadpool(_store_twilio_media, media_url)
            done = await run_in_threadpool(dispatch.complete_task, db, volunteer, photo, body)
            reply = "Thank you! The request is closed." if done else "We couldn't find an accepted task to close."
        return _twiml(reply)

    # 2. A reporter sharing their location after an earlier report.
    if lat is not None and phone and len(body) < 5:
        reporter = db.query(models.Reporter).filter(models.Reporter.phone_number == pseudonymize_phone(phone)).first()
        incident = (
            await run_in_threadpool(dispatch.attach_location, db, reporter.id, lat, lon) if reporter else None
        )
        if incident:
            assigned = incident.status in (models.IncidentStatus.ASSIGNED, models.IncidentStatus.IN_PROGRESS)
            return _twiml(f"Location added to request #{incident.id}. "
                          + ("We're contacting the nearest volunteer." if assigned else "A coordinator will assign a volunteer."))
        return _twiml("Thanks for the location. Please also describe what help is needed.")

    # 3. A new report.
    if len(body) < 5:
        return _twiml("Please describe the need in a few words, e.g. 'food needed for 20 people near ward 5'.")

    incident, ai, assigned = await run_in_threadpool(
        create_incident, db, body[:2000], lat, lon, phone, "whatsapp", None
    )
    reply = f"Request #{incident.id} logged: {incident.type}, urgency {incident.severity}/10."
    if assigned:
        reply += " We're contacting the nearest volunteer."
    elif incident.location_approx:
        reply += " Share your location so we can send the nearest volunteer."
    else:
        reply += " A coordinator will assign a volunteer."
    # This is a volunteer coordination tool, not an emergency service. Urgent reports always get the pointer.
    if incident.severity >= 8:
        reply += f" {dispatch.EMERGENCY_NOTE}"
    return _twiml(reply)


# --- Read APIs ---

@app.get("/incidents", response_model=List[schemas.Incident], dependencies=[Depends(ANY_ROLE)])
def get_incidents(db: Session = Depends(get_db), limit: int = 500):
    limit = max(1, min(limit, 2000))
    return db.query(models.Incident).order_by(models.Incident.created_at.desc()).limit(limit).all()


@app.get("/volunteers", response_model=List[schemas.Volunteer], dependencies=[Depends(OPERATORS)])
def get_volunteers(db: Session = Depends(get_db)):
    # Volunteer locations are personal data: coordinators and admins only.
    return db.query(models.Volunteer).order_by(models.Volunteer.name).all()


@app.get("/tasks", response_model=List[schemas.Task], dependencies=[Depends(OPERATORS)])
def get_tasks(db: Session = Depends(get_db)):
    return db.query(models.Task).order_by(models.Task.assigned_at.desc()).all()


@app.get("/stats", dependencies=[Depends(ANY_ROLE)])
def get_stats(db: Session = Depends(get_db)):
    """Aggregate numbers computed from stored records only."""
    total = db.query(func.count(models.Incident.id)).scalar() or 0
    by_status = dict(db.query(models.Incident.status, func.count()).group_by(models.Incident.status).all())
    by_channel = dict(db.query(models.Incident.channel, func.count()).group_by(models.Incident.channel).all())
    resolved = by_status.get(models.IncidentStatus.RESOLVED, 0)

    durations = []
    for assigned_at, completed_at in db.query(models.Task.assigned_at, models.Task.completed_at).filter(
        models.Task.completed_at.isnot(None)
    ):
        if assigned_at and completed_at and completed_at >= assigned_at:
            durations.append((completed_at - assigned_at).total_seconds() / 3600)
    durations.sort()
    median = durations[len(durations) // 2] if durations else None

    people_reached = db.query(func.coalesce(func.sum(models.Incident.people_affected), 0)).filter(
        models.Incident.status == models.IncidentStatus.RESOLVED, models.Incident.people_known.is_(True)
    ).scalar()

    return {
        "total_incidents": total,
        "by_status": {k.value if hasattr(k, "value") else str(k): v for k, v in by_status.items()},
        "by_channel": {str(k or "web"): v for k, v in by_channel.items()},
        "resolution_rate_pct": round(100 * resolved / total, 1) if total else 0.0,
        "completed_tasks": len(durations),
        "median_resolution_hours": round(median, 2) if median is not None else None,
        "people_reached_reported": int(people_reached or 0),
    }


@app.get("/risk-zones", response_model=List[schemas.RiskZone], dependencies=[Depends(ANY_ROLE)])
def get_risk_zones(db: Session = Depends(get_db)):
    """Hotspots: incidents bucketed on a 0.05 degree grid (about 5 km). Descriptive, not a forecast.
    Reports without real coordinates are excluded."""
    bucket = 0.05
    zones: dict[tuple, dict] = {}
    for inc in db.query(models.Incident).filter(models.Incident.location_approx.isnot(True)).all():
        key = (math.floor(inc.latitude / bucket) * bucket, math.floor(inc.longitude / bucket) * bucket)
        z = zones.setdefault(key, {"count": 0, "open": 0, "sev": 0.0})
        z["count"] += 1
        z["sev"] += float(inc.severity or 0)
        if inc.status not in models.CLOSED_STATUSES:
            z["open"] += 1
    out = []
    for (lat, lon), z in zones.items():
        severity_index = z["sev"] / z["count"]
        out.append({
            "latitude": round(lat + bucket / 2, 4),
            "longitude": round(lon + bucket / 2, 4),
            "risk_score": round(z["open"] * 2.0 + z["count"] * 0.5 + severity_index * 2.0, 2),
            "incident_count": z["count"],
            "open_count": z["open"],
            "severity_index": round(severity_index, 2),
        })
    out.sort(key=lambda z: z["risk_score"], reverse=True)
    return out[:12]


# --- Task lifecycle ---

def _close_open_tasks(db: Session, incident_id: int, resolved: bool) -> None:
    for task in db.query(models.Task).filter(
        models.Task.incident_id == incident_id, models.Task.completed_at.is_(None)
    ):
        task.completed_at = models.utcnow()
        task.state = models.TaskState.DONE if resolved else models.TaskState.CANCELLED


@app.post("/tasks", response_model=schemas.Task, dependencies=[Depends(OPERATORS)])
def create_task(task: schemas.TaskCreate, db: Session = Depends(get_db)):
    incident = db.get(models.Incident, task.incident_id)
    if not incident:
        raise HTTPException(status_code=404, detail="Incident not found")
    if incident.status in models.CLOSED_STATUSES:
        raise HTTPException(status_code=409, detail="Incident is already closed")
    volunteer = db.get(models.Volunteer, task.volunteer_id)
    if not volunteer:
        raise HTTPException(status_code=404, detail="Volunteer not found")
    if not volunteer.is_available:
        raise HTTPException(status_code=409, detail="Volunteer is marked unavailable")

    # A coordinator picked this person directly, so it counts as accepted. If the volunteer has
    # WhatsApp they are told about it, and can still reply NO to hand it back.
    db_task = models.Task(incident_id=incident.id, volunteer_id=volunteer.id,
                          state=models.TaskState.ACCEPTED, accepted_at=None)
    incident.status = models.IncidentStatus.ASSIGNED
    db.add(db_task)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Incident or volunteer already has an open task")
    db.refresh(db_task)
    if volunteer.whatsapp:
        from services import notifier
        notifier.send_to_volunteer(
            volunteer,
            dispatch.offer_message(incident, db_task).split("\nReply YES")[0]
            + "\nA coordinator assigned this to you. Reply DONE with a photo when finished, or NO to hand it back.",
        )
    return db_task


@app.post("/tasks/{task_id}/proof", response_model=schemas.Task, dependencies=[Depends(OPERATORS)])
def submit_task_proof(task_id: int, payload: schemas.TaskProofInput, db: Session = Depends(get_db)):
    db_task = db.get(models.Task, task_id)
    if not db_task:
        raise HTTPException(status_code=404, detail="Task not found")
    if db_task.completed_at is not None:
        raise HTTPException(status_code=409, detail="Task is already completed")
    incident = db.get(models.Incident, db_task.incident_id)
    if not incident:
        raise HTTPException(status_code=404, detail="Incident not found")

    location = ""
    if payload.latitude is not None and payload.longitude is not None:
        location = f";lat={round(payload.latitude, 5)};lon={round(payload.longitude, 5)}"
    db_task.state = models.TaskState.DONE
    db_task.completed_at = models.utcnow()
    db_task.completion_proof_url = f"photo={payload.photo_url}{location};notes={payload.completion_notes[:180]}"
    incident.status = models.IncidentStatus.RESOLVED

    # A volunteer who closes a task with proof gains a little reliability; capped at 1.0.
    volunteer = db.get(models.Volunteer, db_task.volunteer_id)
    if volunteer:
        volunteer.reliability_score = round(min(1.0, float(volunteer.reliability_score or 0.8) + 0.01), 3)
    reporter = db.get(models.Reporter, incident.reporter_id)
    if reporter:
        reporter.reliability_score = round(min(1.0, float(reporter.reliability_score or 0.8) + 0.02), 3)

    db.commit()
    db.refresh(db_task)
    return db_task


@app.post("/uploads", dependencies=[Depends(OPERATORS)])
async def upload_proof_photo(file: UploadFile = File(...)):
    """Store a proof photo. Returns a URL to pass as `photo_url` to /tasks/{id}/proof."""
    data = await file.read(uploads.MAX_BYTES + 1)
    try:
        name = uploads.save(data)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    return {"name": name, "url": f"/uploads/{name}"}


@app.get("/uploads/{name}", dependencies=[Depends(OPERATORS)])
def get_proof_photo(name: str):
    found = uploads.resolve(name)
    if not found:
        raise HTTPException(status_code=404, detail="Not found")
    path, media_type = found
    # nosniff stops a browser from reinterpreting the bytes as HTML.
    return FileResponse(path, media_type=media_type, headers={"X-Content-Type-Options": "nosniff"})


@app.patch("/incidents/{incident_id}/status", response_model=schemas.Incident, dependencies=[Depends(OPERATORS)])
def update_incident_status(incident_id: int, payload: schemas.IncidentStatusUpdate, db: Session = Depends(get_db)):
    incident = db.get(models.Incident, incident_id)
    if not incident:
        raise HTTPException(status_code=404, detail="Incident not found")
    incident.status = payload.status
    if payload.status in models.CLOSED_STATUSES:
        _close_open_tasks(db, incident_id, resolved=payload.status == models.IncidentStatus.RESOLVED)
    elif payload.status == models.IncidentStatus.IN_PROGRESS:
        # A coordinator saying "in progress" means whoever holds the task has taken it.
        for task in db.query(models.Task).filter(models.Task.incident_id == incident_id,
                                                 models.Task.completed_at.is_(None),
                                                 models.Task.state == models.TaskState.OFFERED):
            task.state = models.TaskState.ACCEPTED
    db.commit()
    db.refresh(incident)
    return incident


@app.patch("/volunteers/{volunteer_id}/availability", response_model=schemas.Volunteer, dependencies=[Depends(OPERATORS)])
def set_volunteer_availability(volunteer_id: int, available: bool, db: Session = Depends(get_db)):
    volunteer = db.get(models.Volunteer, volunteer_id)
    if not volunteer:
        raise HTTPException(status_code=404, detail="Volunteer not found")
    volunteer.is_available = available
    db.commit()
    db.refresh(volunteer)
    return volunteer


@app.put("/volunteers/{volunteer_id}/whatsapp", response_model=schemas.Volunteer, dependencies=[Depends(OPERATORS)])
def set_volunteer_whatsapp(volunteer_id: int, payload: schemas.VolunteerContact, db: Session = Depends(get_db)):
    """Opt a volunteer in to WhatsApp offers (or out, with an empty number). The number is never returned."""
    volunteer = db.get(models.Volunteer, volunteer_id)
    if not volunteer:
        raise HTTPException(status_code=404, detail="Volunteer not found")
    if payload.whatsapp:
        digest = pseudonymize_phone(payload.whatsapp)
        clash = db.query(models.Volunteer).filter(models.Volunteer.phone_hash == digest,
                                                  models.Volunteer.id != volunteer_id).first()
        if clash:
            raise HTTPException(status_code=409, detail="That number belongs to another volunteer")
        volunteer.whatsapp, volunteer.phone_hash = payload.whatsapp, digest
    else:
        volunteer.whatsapp = volunteer.phone_hash = None
    db.commit()
    db.refresh(volunteer)
    return volunteer


@app.post("/tasks/expire-offers", dependencies=[Depends(OPERATORS)])
def expire_offers_now(db: Session = Depends(get_db)):
    """Run the unanswered-offer sweep immediately (it also runs in the background)."""
    return {"expired": dispatch.expire_stale_offers(db)}


@app.get("/dispatch/stats", dependencies=[Depends(OPERATORS)])
def dispatch_stats(db: Session = Depends(get_db)):
    """The volunteer funnel, counted from task records: how offers end and how fast volunteers answer."""
    TS = models.TaskState
    by_state = dict(db.query(models.Task.state, func.count()).group_by(models.Task.state).all())
    waits = sorted(
        (accepted - assigned).total_seconds() / 60
        for assigned, accepted in db.query(models.Task.assigned_at, models.Task.accepted_at).filter(
            models.Task.accepted_at.isnot(None))
        if assigned and accepted and accepted >= assigned
    )
    answered = by_state.get(TS.DECLINED, 0) + by_state.get(TS.EXPIRED, 0) + len(waits)
    return {
        "by_state": {str(k): v for k, v in by_state.items()},
        "offers_answered_or_expired": answered,
        "acceptance_rate_pct": round(100 * len(waits) / answered, 1) if answered else None,
        "median_minutes_to_accept": round(waits[len(waits) // 2], 1) if waits else None,
        "volunteers_on_whatsapp": db.query(func.count(models.Volunteer.id)).filter(
            models.Volunteer.whatsapp.isnot(None)).scalar(),
    }


@app.get("/metrics/summary", dependencies=[Depends(OPERATORS)])
def metrics_summary(db: Session = Depends(get_db)):
    """Pilot numbers: median minutes from report to offer, to acceptance and to resolution."""
    from services import metrics
    return metrics.summary(metrics.request_rows(db))


@app.get("/metrics/requests.csv", dependencies=[Depends(OPERATORS)])
def metrics_csv(db: Session = Depends(get_db)):
    """One row per request with step timings. No names, phone numbers or message text."""
    import csv
    import io

    from services import metrics
    buf = io.StringIO()
    writer = csv.DictWriter(buf, fieldnames=metrics.COLUMNS)
    writer.writeheader()
    writer.writerows(metrics.request_rows(db))
    return Response(content=buf.getvalue(), media_type="text/csv",
                    headers={"Content-Disposition": 'attachment; filename="requests.csv"'})


@app.post("/seed", dependencies=[Depends(ADMINS)])
def seed_data(db: Session = Depends(get_db)):
    added = seed_demo_volunteers(db)
    return {"message": f"Added {added} demo volunteers", "added": added}
