import os
import datetime
import hmac
import base64
import hashlib
import math
import html
from urllib.parse import urlsplit, urlunsplit
from typing import List
from dotenv import load_dotenv

import jwt
from fastapi import FastAPI, Depends, HTTPException, status, Header, Form, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from fastapi.responses import Response
from sqlalchemy.orm import Session

import models, schemas, database
from database import engine, get_db
from logic.scoring import calculate_priority
from logic.matching import find_best_volunteers
from services.ai_service import extract_incident_data
from security import hash_password, verify_password, create_access_token, decode_access_token

load_dotenv()

# Create tables
models.Base.metadata.create_all(bind=engine)

app = FastAPI(title="Smart Resource Allocation API")
security_scheme = HTTPBearer()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def read_root():
    return {"message": "Smart Resource Allocation API is running"}


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security_scheme),
    db: Session = Depends(get_db),
):
    token = credentials.credentials
    try:
        payload = decode_access_token(token)
        user_id = int(payload.get("sub"))
        token_role = payload.get("role")
    except (jwt.InvalidTokenError, ValueError):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid authentication token")

    db_user = db.query(models.User).filter(models.User.id == user_id, models.User.is_active == True).first()
    if not db_user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found or inactive")
    if token_role and token_role != db_user.role.value:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication token role mismatch")
    return db_user


def require_roles(*roles: models.UserRole):
    def checker(current_user: models.User = Depends(get_current_user)):
        if current_user.role not in roles:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Insufficient permissions")
        return current_user
    return checker


def create_incident_pipeline(report: schemas.ReportInput, db: Session):
    db_reporter = db.query(models.Reporter).filter(models.Reporter.phone_number == report.phone_number).first()
    if not db_reporter:
        db_reporter = models.Reporter(phone_number=report.phone_number)
        db.add(db_reporter)
        db.commit()
        db.refresh(db_reporter)

    ai_data = extract_incident_data(report.text)
    severity = int(ai_data.get("severity", 5) or 5)
    people_affected = int(ai_data.get("people_affected", 1) or 1)
    severity = max(1, min(10, severity))
    people_affected = max(1, min(250, people_affected))

    priority = calculate_priority(
        severity=severity,
        people_affected=people_affected,
        vulnerability_weight=db_reporter.reliability_score
    )

    db_incident = models.Incident(
        type=ai_data.get("type", "general"),
        description=ai_data.get("description", report.text),
        latitude=report.latitude,
        longitude=report.longitude,
        severity=severity,
        people_affected=people_affected,
        priority_score=priority,
        reporter_id=db_reporter.id
    )
    db.add(db_incident)
    db.commit()
    db.refresh(db_incident)

    all_volunteers = db.query(models.Volunteer).filter(models.Volunteer.is_available == True).all()
    available_and_free = []
    for v in all_volunteers:
        active_tasks = db.query(models.Task).filter(
            models.Task.volunteer_id == v.id,
            models.Task.completed_at == None
        ).count()
        if active_tasks == 0:
            available_and_free.append(v)

    best_matches = find_best_volunteers(db_incident, available_and_free)
    if best_matches:
        top_v = best_matches[0]["volunteer"]
        db_task = models.Task(incident_id=db_incident.id, volunteer_id=top_v.id)
        db_incident.status = models.IncidentStatus.ASSIGNED
        db.add(db_task)
        db.commit()

    return db_incident, ai_data


def _twilio_request_url(request: Request) -> str:
    """
    Twilio signature verification requires the exact webhook URL Twilio requested.
    When running behind a tunnel/proxy (ngrok), FastAPI may see a different host/scheme.
    Allow pinning the public URL via env to keep verification reliable.
    """
    override = os.getenv("TWILIO_WEBHOOK_URL", "").strip()
    if override:
        return override
    return str(request.url)

def _url_variants(url: str) -> list[str]:
    variants = []
    normalized = (url or "").strip()
    if not normalized:
        return variants
    variants.append(normalized)
    if normalized.endswith("/"):
        variants.append(normalized[:-1])
    else:
        variants.append(normalized + "/")
    try:
        parsed = urlsplit(normalized)
        if parsed.query:
            no_query = urlunsplit((parsed.scheme, parsed.netloc, parsed.path, "", ""))
            variants.append(no_query)
            variants.append(no_query[:-1] if no_query.endswith("/") else no_query + "/")
    except Exception:
        pass
    seen = set()
    deduped = []
    for item in variants:
        if item and item not in seen:
            seen.add(item)
            deduped.append(item)
    return deduped


def verify_twilio_signature(request_url: str, form_data: dict, signature: str | None) -> bool:
    auth_token = os.getenv("TWILIO_AUTH_TOKEN", "").strip()
    if not auth_token:
        return False
    if not signature:
        return False

    data = request_url
    for key in sorted(form_data.keys()):
        value = form_data.get(key, "")
        data += f"{key}{value}"

    digest = hmac.new(auth_token.encode("utf-8"), data.encode("utf-8"), hashlib.sha1).digest()
    expected = base64.b64encode(digest).decode("utf-8")
    return hmac.compare_digest(expected, signature)


def normalize_phone(raw: str) -> str:
    value = (raw or "").strip()
    if value.startswith("whatsapp:"):
        value = value.split("whatsapp:", 1)[1]
    # Keep leading + if provided and strip non-digits from remaining content.
    if value.startswith("+"):
        return "+" + "".join(ch for ch in value[1:] if ch.isdigit())
    return "".join(ch for ch in value if ch.isdigit())

def twiml_message(text: str) -> str:
    safe = html.escape(text or "", quote=True)
    return f'<?xml version="1.0" encoding="UTF-8"?><Response><Message>{safe}</Message></Response>'


@app.post("/auth/register", response_model=schemas.User)
def register_user(
    user_in: schemas.UserCreate,
    db: Session = Depends(get_db),
    authorization: str | None = Header(default=None),
):
    # Access criteria:
    # - self-registration allowed only for viewer role
    # - operator/admin creation requires admin token
    requested_role = user_in.role
    creator_user = None
    if authorization and authorization.lower().startswith("bearer "):
        token = authorization.split(" ", 1)[1].strip()
        try:
            payload = decode_access_token(token)
            creator_id = int(payload.get("sub"))
            creator_user = db.query(models.User).filter(models.User.id == creator_id, models.User.is_active == True).first()
        except Exception:
            creator_user = None

    if requested_role in (models.UserRole.ADMIN, models.UserRole.OPERATOR):
        if not creator_user or creator_user.role != models.UserRole.ADMIN:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only admin can create operator/admin users")

    existing = db.query(models.User).filter(models.User.email == user_in.email.lower()).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")

    db_user = models.User(
        email=user_in.email.lower(),
        full_name=user_in.full_name,
        password_hash=hash_password(user_in.password),
        role=user_in.role,
        is_active=True,
    )
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return db_user


@app.post("/auth/login", response_model=schemas.TokenResponse)
def login_user(payload: schemas.LoginInput, db: Session = Depends(get_db)):
    db_user = db.query(models.User).filter(models.User.email == payload.email.lower()).first()
    if not db_user or not verify_password(payload.password, db_user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")
    if not db_user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="User is inactive")

    token = create_access_token(subject=str(db_user.id), role=db_user.role.value)
    return {"access_token": token, "token_type": "bearer", "user": db_user}


@app.get("/auth/me", response_model=schemas.User)
def get_me(current_user: models.User = Depends(get_current_user)):
    return current_user

# --- Reporting Module ---

@app.post("/report", response_model=schemas.Incident)
def report_incident(
    report: schemas.ReportInput,
    db: Session = Depends(get_db),
    _: models.User = Depends(require_roles(models.UserRole.ADMIN, models.UserRole.OPERATOR)),
):
    db_incident, _ = create_incident_pipeline(report, db)
    return db_incident


@app.post("/chatbot/report", response_model=schemas.ChatbotReportResponse)
def chatbot_report(
    report: schemas.ChatbotReportInput,
    db: Session = Depends(get_db),
    x_chatbot_secret: str | None = Header(default=None),
):
    configured_secret = os.getenv("CHATBOT_WEBHOOK_SECRET", "").strip()
    if configured_secret and x_chatbot_secret != configured_secret:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid chatbot secret")

    db_incident, ai_data = create_incident_pipeline(report, db)
    return {
        "incident_id": db_incident.id,
        "status": db_incident.status,
        "type": db_incident.type,
        "severity": db_incident.severity,
        "people_affected": db_incident.people_affected,
        "priority_score": db_incident.priority_score,
        "ai_source": ai_data.get("source", "heuristic"),
    }


@app.post("/whatsapp/webhook")
async def whatsapp_webhook(
    request: Request,
    X_Twilio_Signature: str | None = Header(default=None, alias="X-Twilio-Signature"),
    db: Session = Depends(get_db),
):
    form = await request.form()
    form_payload = {k: str(v) for k, v in form.items()}

    body = form_payload.get("Body", "") or "incident report"
    # Twilio may send both From=whatsapp:+1415... and WaId=1415...
    from_number = normalize_phone(form_payload.get("From", "") or form_payload.get("WaId", "+00000000000"))
    # Twilio WhatsApp usually doesn't include geo fields; keep optional support.
    try:
        latitude = float(form_payload.get("Latitude", 19.0760))
    except ValueError:
        latitude = 19.0760
    try:
        longitude = float(form_payload.get("Longitude", 72.8777))
    except ValueError:
        longitude = 72.8777

    enforce_sig = os.getenv("TWILIO_ENFORCE_SIGNATURE", "true").lower() == "true"
    allow_unverified = os.getenv("TWILIO_ALLOW_UNVERIFIED_ON_FAILURE", "true").lower() == "true"
    if enforce_sig:
        candidate_urls = _url_variants(_twilio_request_url(request)) + _url_variants(str(request.url))
        is_valid = any(verify_twilio_signature(candidate, form_payload, X_Twilio_Signature) for candidate in candidate_urls)
        if not is_valid:
            if not allow_unverified:
                raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid Twilio signature")
            # Soft-fallback for local tunnels where host/scheme rewriting may break signature checks.
            print("Warning: Twilio signature mismatch, accepting webhook due to TWILIO_ALLOW_UNVERIFIED_ON_FAILURE=true")

    try:
        report = schemas.ChatbotReportInput(
            text=body,
            latitude=latitude,
            longitude=longitude,
            phone_number=from_number,
            channel="whatsapp",
        )
    except Exception:
        # Return TwiML reply even on validation failure so sender gets a useful response.
        failure = twiml_message(
            "Unable to process incident payload. Please include a valid contact number and clear incident description."
        )
        return Response(content=failure, media_type="text/xml")
    db_incident, ai_data = create_incident_pipeline(report, db)
    message = (
        f"Incident logged successfully. ID #{db_incident.id}, "
        f"type {db_incident.type}, severity {db_incident.severity}, "
        f"AI source {ai_data.get('source', 'heuristic')}."
    )
    twiml = twiml_message(message)
    return Response(content=twiml, media_type="text/xml")

# --- Geo Visualization & Dashboard ---

@app.get("/incidents", response_model=List[schemas.Incident])
def get_incidents(
    db: Session = Depends(get_db),
    _: models.User = Depends(require_roles(models.UserRole.ADMIN, models.UserRole.OPERATOR, models.UserRole.VIEWER)),
):
    incidents = db.query(models.Incident).all()
    updated = False
    for inc in incidents:
        # Heal legacy/outlier rows so response validation never breaks dashboard fetch.
        score = float(inc.priority_score or 0)
        bounded = min(100.0, max(1.0, score))
        if bounded != score:
            inc.priority_score = round(bounded, 2)
            updated = True

        sev = int(inc.severity or 1)
        bounded_sev = min(10, max(1, sev))
        if bounded_sev != sev:
            inc.severity = bounded_sev
            updated = True

        ppl = int(inc.people_affected or 1)
        bounded_ppl = min(5000, max(1, ppl))
        if bounded_ppl != ppl:
            inc.people_affected = bounded_ppl
            updated = True

        if not inc.type or len(str(inc.type).strip()) < 2:
            inc.type = "general"
            updated = True
        if not inc.description or len(str(inc.description).strip()) < 5:
            inc.description = "Incident auto-normalized from legacy record."
            updated = True
    if updated:
        db.commit()
    return incidents

@app.get("/volunteers", response_model=List[schemas.Volunteer])
def get_volunteers(
    db: Session = Depends(get_db),
    _: models.User = Depends(require_roles(models.UserRole.ADMIN, models.UserRole.OPERATOR, models.UserRole.VIEWER)),
):
    return db.query(models.Volunteer).all()

@app.get("/tasks", response_model=List[schemas.Task])
def get_tasks(
    db: Session = Depends(get_db),
    _: models.User = Depends(require_roles(models.UserRole.ADMIN, models.UserRole.OPERATOR, models.UserRole.VIEWER)),
):
    return db.query(models.Task).all()


@app.get("/risk-zones", response_model=List[schemas.RiskZone])
def get_risk_zones(
    db: Session = Depends(get_db),
    _: models.User = Depends(require_roles(models.UserRole.ADMIN, models.UserRole.OPERATOR, models.UserRole.VIEWER)),
):
    incidents = db.query(models.Incident).all()
    if not incidents:
        return []

    # Simple grid clustering to estimate hotspots from historical + active incidents.
    bucket_size = 0.05  # ~5-6 km
    buckets = {}
    for inc in incidents:
        lat_key = math.floor((inc.latitude or 0) / bucket_size) * bucket_size
        lon_key = math.floor((inc.longitude or 0) / bucket_size) * bucket_size
        key = (round(lat_key, 3), round(lon_key, 3))
        if key not in buckets:
            buckets[key] = {"count": 0, "severity_sum": 0.0}
        buckets[key]["count"] += 1
        buckets[key]["severity_sum"] += float(inc.severity or 0)

    zones = []
    for (lat, lon), data in buckets.items():
        count = data["count"]
        severity_index = data["severity_sum"] / max(1, count)
        # risk score balances frequency and severity.
        risk_score = round(count * 1.5 + severity_index * 2.0, 2)
        zones.append(
            {
                "latitude": round(lat + bucket_size / 2, 4),
                "longitude": round(lon + bucket_size / 2, 4),
                "risk_score": risk_score,
                "incident_count": count,
                "severity_index": round(severity_index, 2),
            }
        )

    zones.sort(key=lambda z: z["risk_score"], reverse=True)
    return zones[:12]

@app.post("/tasks", response_model=schemas.Task)
def create_task(
    task: schemas.TaskCreate,
    db: Session = Depends(get_db),
    _: models.User = Depends(require_roles(models.UserRole.ADMIN, models.UserRole.OPERATOR)),
):
    db_incident = db.query(models.Incident).filter(models.Incident.id == task.incident_id).first()
    if not db_incident:
        raise HTTPException(status_code=404, detail="Incident not found")

    db_volunteer = db.query(models.Volunteer).filter(models.Volunteer.id == task.volunteer_id).first()
    if not db_volunteer:
        raise HTTPException(status_code=404, detail="Volunteer not found")

    existing_active = db.query(models.Task).filter(
        models.Task.incident_id == task.incident_id,
        models.Task.completed_at == None
    ).first()
    if existing_active:
        raise HTTPException(status_code=400, detail="Incident already has an active task")

    db_task = models.Task(incident_id=task.incident_id, volunteer_id=task.volunteer_id)
    db_incident.status = models.IncidentStatus.ASSIGNED
    db.add(db_task)
    db.commit()
    db.refresh(db_task)
    return db_task

@app.post("/tasks/{task_id}/proof", response_model=schemas.Task)
def submit_task_proof(
    task_id: int,
    payload: schemas.TaskProofInput,
    db: Session = Depends(get_db),
    _: models.User = Depends(require_roles(models.UserRole.ADMIN, models.UserRole.OPERATOR)),
):
    db_task = db.query(models.Task).filter(models.Task.id == task_id).first()
    if not db_task:
        raise HTTPException(status_code=404, detail="Task not found")

    db_incident = db.query(models.Incident).filter(models.Incident.id == db_task.incident_id).first()
    if not db_incident:
        raise HTTPException(status_code=404, detail="Incident not found")

    db_task.completed_at = datetime.datetime.utcnow()
    # Keep compact proof summary in existing field for backward compatibility.
    db_task.completion_proof_url = (
        f"photo={payload.photo_url};"
        f"lat={round(payload.latitude, 5)};lon={round(payload.longitude, 5)};"
        f"notes={payload.completion_notes[:180]}"
    )
    db_incident.status = models.IncidentStatus.RESOLVED

    reporter = db.query(models.Reporter).filter(models.Reporter.id == db_incident.reporter_id).first()
    if reporter:
        reporter.reliability_score = min(1.0, float(reporter.reliability_score or 0.8) + 0.02)

    db.commit()
    db.refresh(db_task)
    return db_task

@app.patch("/incidents/{incident_id}/status", response_model=schemas.Incident)
def update_incident_status(
    incident_id: int,
    payload: schemas.IncidentStatusUpdate,
    db: Session = Depends(get_db),
    _: models.User = Depends(require_roles(models.UserRole.ADMIN, models.UserRole.OPERATOR)),
):
    db_incident = db.query(models.Incident).filter(models.Incident.id == incident_id).first()
    if not db_incident:
        raise HTTPException(status_code=404, detail="Incident not found")

    db_incident.status = payload.status

    if payload.status == models.IncidentStatus.RESOLVED:
        active_tasks = db.query(models.Task).filter(
            models.Task.incident_id == incident_id,
            models.Task.completed_at == None
        ).all()
        for task in active_tasks:
            task.completed_at = datetime.datetime.utcnow()

    db.commit()
    db.refresh(db_incident)
    return db_incident

# --- Seed Data (Common for demos) ---

@app.post("/seed")
def seed_data(
    db: Session = Depends(get_db),
    _: models.User = Depends(require_roles(models.UserRole.ADMIN)),
):
    # Add some mock volunteers
    volunteers = [
        models.Volunteer(name="Aarav Sharma", skills="medical, triage", latitude=19.0760, longitude=72.8777, reliability_score=0.92),
        models.Volunteer(name="Priya Nair", skills="water, logistics", latitude=19.0800, longitude=72.8800, reliability_score=0.89),
        models.Volunteer(name="Rohan Patel", skills="shelter, construction", latitude=19.0700, longitude=72.8700, reliability_score=0.91),
        models.Volunteer(name="Ananya Iyer", skills="food, distribution", latitude=19.0715, longitude=72.8795, reliability_score=0.95),
        models.Volunteer(name="Vikram Singh", skills="rescue, transport", latitude=19.0820, longitude=72.8710, reliability_score=0.9),
    ]
    db.add_all(volunteers)
    db.commit()
    return {"message": "Seed data added"}


@app.on_event("startup")
def ensure_bootstrap_admin():
    admin_email = os.getenv("BOOTSTRAP_ADMIN_EMAIL", "admin@smartresource.local").lower()
    admin_password = os.getenv("BOOTSTRAP_ADMIN_PASSWORD", "Admin@12345")
    admin_name = os.getenv("BOOTSTRAP_ADMIN_NAME", "Platform Admin")

    db = database.SessionLocal()
    try:
        existing = db.query(models.User).filter(models.User.email == admin_email).first()
        if not existing:
            db_user = models.User(
                email=admin_email,
                full_name=admin_name,
                password_hash=hash_password(admin_password),
                role=models.UserRole.ADMIN,
                is_active=True,
            )
            db.add(db_user)
            db.commit()
        volunteer_count = db.query(models.Volunteer).count()
        if volunteer_count == 0:
            starter_volunteers = [
                models.Volunteer(name="Aarav Sharma", skills="medical, triage", latitude=19.0760, longitude=72.8777, reliability_score=0.92),
                models.Volunteer(name="Priya Nair", skills="water, logistics", latitude=19.0800, longitude=72.8800, reliability_score=0.89),
                models.Volunteer(name="Rohan Patel", skills="shelter, construction", latitude=19.0700, longitude=72.8700, reliability_score=0.91),
                models.Volunteer(name="Ananya Iyer", skills="food, distribution", latitude=19.0715, longitude=72.8795, reliability_score=0.95),
                models.Volunteer(name="Vikram Singh", skills="rescue, transport", latitude=19.0820, longitude=72.8710, reliability_score=0.9),
                models.Volunteer(name="Neha Kulkarni", skills="medical, shelter", latitude=19.0660, longitude=72.8610, reliability_score=0.93),
                models.Volunteer(name="Kabir Mehta", skills="water, rescue", latitude=19.0910, longitude=72.8890, reliability_score=0.88),
            ]
            db.add_all(starter_volunteers)
            db.commit()
        else:
            # Upgrade legacy demo names to production-like Indian names.
            rename_map = {
                "John Doe": "Aarav Sharma",
                "Jane Smith": "Priya Nair",
                "Alice Help": "Rohan Patel",
            }
            for old_name, new_name in rename_map.items():
                record = db.query(models.Volunteer).filter(models.Volunteer.name == old_name).first()
                if record:
                    record.name = new_name
            # Ensure richer roster for demo experience.
            desired = [
                ("Ananya Iyer", "food, distribution", 19.0715, 72.8795, 0.95),
                ("Vikram Singh", "rescue, transport", 19.0820, 72.8710, 0.9),
                ("Neha Kulkarni", "medical, shelter", 19.0660, 72.8610, 0.93),
                ("Kabir Mehta", "water, rescue", 19.0910, 72.8890, 0.88),
            ]
            for name, skills, lat, lon, rel in desired:
                exists = db.query(models.Volunteer).filter(models.Volunteer.name == name).first()
                if not exists:
                    db.add(models.Volunteer(name=name, skills=skills, latitude=lat, longitude=lon, reliability_score=rel))
            db.commit()
    finally:
        db.close()
