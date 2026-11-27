import os
import sys
from pathlib import Path

import pytest

# Settings are read at import time, so the test environment must be set first.
BACKEND = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND))
os.environ.update({
    "DATABASE_URL": "sqlite://",  # replaced per test below
    "JWT_SECRET": "test-secret-" + "x" * 40,
    "BOOTSTRAP_ADMIN_EMAIL": "admin@test.local",
    "BOOTSTRAP_ADMIN_PASSWORD": "Str0ng-Admin-Pass",
    "SEED_DEMO_DATA": "true",
    "ALLOW_SELF_REGISTRATION": "false",
    "CHATBOT_WEBHOOK_SECRET": "chatbot-test-secret",
    "TWILIO_AUTH_TOKEN": "twilio-test-token",
    "TWILIO_ENFORCE_SIGNATURE": "true",
    "TWILIO_ALLOW_UNVERIFIED_ON_FAILURE": "false",
    "TWILIO_WEBHOOK_URL": "https://example.test/whatsapp/webhook",
    "AI_PROVIDER": "",
    "GEMINI_API_KEY": "",
    "AI_API_KEY": "",
    "RATE_LIMIT_PER_MINUTE": "1000",
    "CORS_ORIGINS": "http://localhost:5173",
    "NOTIFY_MODE": "log",          # never send real WhatsApp messages from tests
    "OFFER_SWEEP_SECONDS": "0",    # tests call the sweep directly
    "OFFER_TIMEOUT_MINUTES": "15",
})
# load_dotenv() never overrides variables that are already set, so the empty AI keys
# above stop real keys in backend/.env from leaking into tests.


@pytest.fixture()
def client(tmp_path, monkeypatch):
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker
    from fastapi.testclient import TestClient

    import database
    import main
    from ratelimit import limiter

    # Default: a fresh SQLite file per test. Set TEST_DATABASE_URL to run the same suite on PostgreSQL;
    # tables are dropped and recreated per test.
    pg_url = os.getenv("TEST_DATABASE_URL")
    if pg_url:
        test_engine = create_engine(pg_url)
        from database import Base
        import models  # noqa: F401 - registers tables
        Base.metadata.drop_all(bind=test_engine)
    else:
        test_engine = create_engine(f"sqlite:///{tmp_path / 'test.db'}", connect_args={"check_same_thread": False})
    TestSession = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)
    monkeypatch.setattr(database, "engine", test_engine)
    monkeypatch.setattr(database, "SessionLocal", TestSession)
    monkeypatch.setattr(main, "engine", test_engine)
    monkeypatch.setattr(main, "SessionLocal", TestSession)

    def override_db():
        db = TestSession()
        try:
            yield db
        finally:
            db.close()

    main.app.dependency_overrides[database.get_db] = override_db
    limiter.reset()
    from services.ai_service import breaker
    breaker.reset()
    with TestClient(main.app) as c:
        c.session_factory = TestSession
        yield c
    main.app.dependency_overrides.clear()
    test_engine.dispose()


def login(client, email="admin@test.local", password="Str0ng-Admin-Pass") -> dict:
    res = client.post("/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, res.text
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


@pytest.fixture()
def admin_headers(client):
    return login(client)


@pytest.fixture()
def make_user(client, admin_headers):
    def _make(role: str, email: str | None = None) -> dict:
        email = email or f"{role}@test.local"
        res = client.post("/auth/register", headers=admin_headers,
                          json={"email": email, "password": "Another-Pass-123", "role": role})
        assert res.status_code == 200, res.text
        return login(client, email, "Another-Pass-123")
    return _make
