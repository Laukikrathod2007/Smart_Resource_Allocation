import models
from services.twilio_utils import compute_signature

from conftest import login

REPORT = {"text": "urgent medical help for 10 people", "latitude": 19.076, "longitude": 72.8777}


# --- health ---

def test_health_ok(client):
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["database"] == "ok"


# --- auth and roles ---

def test_login_wrong_password(client):
    res = client.post("/auth/login", json={"email": "admin@test.local", "password": "wrong-password"})
    assert res.status_code == 401


def test_self_registration_disabled(client):
    res = client.post("/auth/register", json={"email": "a@b.co", "password": "Long-enough-1"})
    assert res.status_code == 403


def test_viewer_cannot_report(client, make_user):
    viewer = make_user("viewer")
    assert client.post("/report", headers=viewer, json=REPORT).status_code == 403


def test_viewer_cannot_see_volunteer_locations(client, make_user):
    viewer = make_user("viewer")
    assert client.get("/volunteers", headers=viewer).status_code == 403
    assert client.get("/incidents", headers=viewer).status_code == 200


def test_operator_cannot_create_admin(client, make_user):
    op = make_user("operator")
    res = client.post("/auth/register", headers=op,
                      json={"email": "x@y.co", "password": "Long-enough-1", "role": "admin"})
    assert res.status_code == 403


def test_garbage_token_rejected(client):
    assert client.get("/incidents", headers={"Authorization": "Bearer nope"}).status_code == 401


# --- intake pipeline ---

def test_report_creates_and_assigns(client, admin_headers):
    res = client.post("/report", headers=admin_headers, json=REPORT)
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["type"] == "medical"
    assert body["people_affected"] == 10 and body["people_known"] is True
    assert body["assigned_volunteer_id"] is not None
    assert body["status"] == "assigned"


def test_report_without_location_is_not_auto_assigned(client, admin_headers):
    res = client.post("/report", headers=admin_headers, json={"text": "food needed near the school"})
    assert res.status_code == 200
    assert res.json()["assigned_volunteer_id"] is None
    inc = client.get("/incidents", headers=admin_headers).json()[0]
    assert inc["location_approx"] is True


def test_phone_is_not_stored_in_plaintext(client, admin_headers):
    client.post("/report", headers=admin_headers, json={**REPORT, "phone_number": "+919812345678"})
    db = client.session_factory()
    try:
        stored = [r.phone_number for r in db.query(models.Reporter).all()]
    finally:
        db.close()
    assert all("9812345678" not in s for s in stored)
    assert any(s.startswith("h:") for s in stored)


def test_report_validation(client, admin_headers):
    assert client.post("/report", headers=admin_headers, json={"text": "   "}).status_code == 422
    assert client.post("/report", headers=admin_headers, json={**REPORT, "latitude": 200}).status_code == 422


def test_volunteer_never_double_booked(client, admin_headers):
    # 7 demo volunteers, all near Mumbai. Send 9 reports: at most 7 can be assigned.
    assigned = []
    for _ in range(9):
        r = client.post("/report", headers=admin_headers, json=REPORT).json()
        if r["assigned_volunteer_id"]:
            assigned.append(r["assigned_volunteer_id"])
    assert len(assigned) == len(set(assigned)) == 7


def test_manual_task_conflict(client, admin_headers):
    inc = client.post("/report", headers=admin_headers, json=REPORT).json()
    tasks = client.get("/tasks", headers=admin_headers).json()
    busy = tasks[0]["volunteer_id"]
    other = client.post("/report", headers=admin_headers, json={"text": "shelter needed for family"}).json()
    res = client.post("/tasks", headers=admin_headers,
                      json={"incident_id": other["incident_id"], "volunteer_id": busy})
    assert res.status_code == 409
    assert inc["incident_id"] != other["incident_id"]


def test_proof_closes_once(client, admin_headers):
    client.post("/report", headers=admin_headers, json=REPORT)
    task_id = client.get("/tasks", headers=admin_headers).json()[0]["id"]
    proof = {"photo_url": "https://img.test/p.jpg", "completion_notes": "delivered kit"}
    assert client.post(f"/tasks/{task_id}/proof", headers=admin_headers, json=proof).status_code == 200
    assert client.post(f"/tasks/{task_id}/proof", headers=admin_headers, json=proof).status_code == 409


def test_proof_rejects_non_http_url(client, admin_headers):
    client.post("/report", headers=admin_headers, json=REPORT)
    task_id = client.get("/tasks", headers=admin_headers).json()[0]["id"]
    res = client.post(f"/tasks/{task_id}/proof", headers=admin_headers,
                      json={"photo_url": "javascript:alert(1)", "completion_notes": "done done"})
    assert res.status_code == 422


def test_seed_is_idempotent(client, admin_headers):
    assert client.post("/seed", headers=admin_headers).json()["added"] == 0
    assert len(client.get("/volunteers", headers=admin_headers).json()) == 7


def test_stats_from_real_records(client, admin_headers):
    client.post("/report", headers=admin_headers, json=REPORT)
    stats = client.get("/stats", headers=admin_headers).json()
    assert stats["total_incidents"] == 1
    assert stats["by_channel"] == {"web": 1}


# --- chatbot secret ---

def test_chatbot_requires_secret(client):
    assert client.post("/chatbot/report", json=REPORT).status_code == 401
    ok = client.post("/chatbot/report", json=REPORT, headers={"X-Chatbot-Secret": "chatbot-test-secret"})
    assert ok.status_code == 200


# --- Twilio webhook ---

URL = "https://example.test/whatsapp/webhook"


def test_whatsapp_rejects_bad_signature(client):
    res = client.post("/whatsapp/webhook", data={"Body": "food for 20 people", "From": "whatsapp:+919800000000"},
                      headers={"X-Twilio-Signature": "forged"})
    assert res.status_code == 401


def test_whatsapp_accepts_valid_signature(client):
    form = {"Body": "food for 20 people", "From": "whatsapp:+919800000000"}
    sig = compute_signature("twilio-test-token", URL, form)
    res = client.post("/whatsapp/webhook", data=form, headers={"X-Twilio-Signature": sig})
    assert res.status_code == 200
    assert "Request #" in res.text and "Share your location" in res.text
    assert "112" not in res.text  # not urgent, so no emergency pointer


def test_urgent_whatsapp_report_points_to_emergency_number(client):
    form = {"Body": "urgent, man not breathing near gate 2", "From": "whatsapp:+919800000001"}
    sig = compute_signature("twilio-test-token", URL, form)
    res = client.post("/whatsapp/webhook", data=form, headers={"X-Twilio-Signature": sig})
    assert "call 112" in res.text


# --- rate limit ---

def test_login_rate_limited(client, monkeypatch):
    from ratelimit import limiter
    monkeypatch.setattr(limiter, "limit", 3)
    codes = [client.post("/auth/login", json={"email": "z@z.co", "password": "x"}).status_code for _ in range(5)]
    assert codes[:3] == [401, 401, 401] and codes[3:] == [429, 429]


# --- AI failure drill ---

def test_ai_provider_down_falls_back(client, admin_headers, monkeypatch):
    import urllib.request
    monkeypatch.setenv("AI_PROVIDER", "gemini")
    monkeypatch.setenv("GEMINI_API_KEY", "fake")

    def boom(*a, **k):
        raise TimeoutError("simulated outage")

    monkeypatch.setattr(urllib.request, "urlopen", boom)
    res = client.post("/report", headers=admin_headers, json=REPORT)
    assert res.status_code == 200
    assert res.json()["ai_source"] == "heuristic"


def test_ai_returns_junk_falls_back(monkeypatch):
    import io
    import json
    import urllib.request
    from services import ai_service

    monkeypatch.setenv("AI_PROVIDER", "gemini")
    monkeypatch.setenv("GEMINI_API_KEY", "fake")
    junk = json.dumps({"candidates": [{"content": {"parts": [{"text": "sorry, I cannot"}]}}]}).encode()

    class Resp(io.BytesIO):
        def __enter__(self):
            return self

        def __exit__(self, *a):
            return False

    monkeypatch.setattr(urllib.request, "urlopen", lambda *a, **k: Resp(junk))
    assert ai_service.extract_incident_data("water needed")["source"] == "heuristic"


def test_ai_out_of_range_values_clamped(monkeypatch):
    from services import ai_service
    out = ai_service._normalize_llm({"type": "alien", "severity": 99, "people_affected": -5}, "x", "gemini")
    assert out["type"] == "general" and out["severity"] == 10 and out["people_known"] is False


def test_quota_error_trips_breaker(monkeypatch):
    """After a 429 the provider is skipped, so later requests don't each wait on a failing API."""
    import urllib.error
    import urllib.request
    from services import ai_service

    ai_service.breaker.reset()
    monkeypatch.setenv("AI_PROVIDER", "gemini")
    monkeypatch.setenv("GEMINI_API_KEY", "fake")
    calls = []

    def quota(*a, **k):
        calls.append(1)
        raise urllib.error.HTTPError("u", 429, "Too Many Requests", {}, None)

    monkeypatch.setattr(urllib.request, "urlopen", quota)
    first = ai_service.extract_incident_data("water needed")
    second = ai_service.extract_incident_data("food needed")
    assert first["source"] == second["source"] == "heuristic"
    assert len(calls) == 1  # second request skipped Gemini entirely
    ai_service.breaker.reset()


def test_bad_json_does_not_trip_breaker(monkeypatch):
    import io
    import json
    import urllib.request
    from services import ai_service

    ai_service.breaker.reset()
    monkeypatch.setenv("AI_PROVIDER", "gemini")
    monkeypatch.setenv("GEMINI_API_KEY", "fake")
    body = json.dumps({"candidates": [{"content": {"parts": [{"text": "not json"}]}}]}).encode()

    class Resp(io.BytesIO):
        def __enter__(self):
            return self

        def __exit__(self, *a):
            return False

    monkeypatch.setattr(urllib.request, "urlopen", lambda *a, **k: Resp(body))
    ai_service.extract_incident_data("water needed")
    assert not ai_service.breaker.is_open("gemini")


def test_request_id_returned_and_sanitized(client):
    assert len(client.get("/health").headers["X-Request-ID"]) == 12
    assert client.get("/health", headers={"X-Request-ID": "abc123"}).headers["X-Request-ID"] == "abc123"
    # Header injection attempt is replaced, not echoed.
    assert client.get("/health", headers={"X-Request-ID": "bad id;drop"}).headers["X-Request-ID"] != "bad id;drop"


# --- proof photo upload ---

PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 64


def _upload(client, headers, data, name="p.png", ctype="image/png"):
    return client.post("/uploads", headers=headers, files={"file": (name, data, ctype)})


def test_upload_and_use_as_proof(client, admin_headers, tmp_path, monkeypatch):
    import uploads
    monkeypatch.setattr(uploads, "UPLOAD_DIR", tmp_path / "up")
    res = _upload(client, admin_headers, PNG)
    assert res.status_code == 200, res.text
    url = res.json()["url"]
    got = client.get(url, headers=admin_headers)
    assert got.status_code == 200 and got.content == PNG
    assert got.headers["x-content-type-options"] == "nosniff"

    client.post("/report", headers=admin_headers, json=REPORT)
    task_id = client.get("/tasks", headers=admin_headers).json()[0]["id"]
    proof = client.post(f"/tasks/{task_id}/proof", headers=admin_headers,
                        json={"photo_url": url, "completion_notes": "kits delivered"})
    assert proof.status_code == 200


def test_upload_rejects_html_disguised_as_png(client, admin_headers, tmp_path, monkeypatch):
    import uploads
    monkeypatch.setattr(uploads, "UPLOAD_DIR", tmp_path / "up")
    res = _upload(client, admin_headers, b"<html><script>alert(1)</script></html>")
    assert res.status_code == 422
    assert not (tmp_path / "up").exists() or list((tmp_path / "up").iterdir()) == []


def test_upload_size_limit(client, admin_headers, tmp_path, monkeypatch):
    import uploads
    monkeypatch.setattr(uploads, "UPLOAD_DIR", tmp_path / "up")
    monkeypatch.setattr(uploads, "MAX_BYTES", 100)
    assert _upload(client, admin_headers, PNG + b"\x00" * 200).status_code == 422


def test_upload_requires_operator(client, make_user):
    assert _upload(client, make_user("viewer"), PNG).status_code == 403


def test_upload_path_traversal_blocked(client, admin_headers):
    for name in ["..%2F..%2Fmain.py", "main.py", "a" * 32 + ".html"]:
        assert client.get(f"/uploads/{name}", headers=admin_headers).status_code == 404
