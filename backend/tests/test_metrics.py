from datetime import timedelta

import models
from services import metrics

REPORT = {"text": "urgent medical help for 10 people", "latitude": 19.076, "longitude": 72.8777}


def test_metrics_timings_from_records(client, admin_headers):
    rep = client.post("/report", headers=admin_headers, json=REPORT).json()
    db = client.session_factory()
    try:
        inc = db.get(models.Incident, rep["incident_id"])
        task = db.query(models.Task).filter(models.Task.incident_id == inc.id).one()
        # Make the timeline explicit: offer at +2 min, accept at +5, done at +65.
        task.assigned_at = inc.created_at + timedelta(minutes=2)
        task.accepted_at = inc.created_at + timedelta(minutes=5)
        task.completed_at = inc.created_at + timedelta(minutes=65)
        task.state = models.TaskState.DONE
        inc.status = models.IncidentStatus.RESOLVED
        db.commit()
        row = metrics.request_rows(db)[0]
    finally:
        db.close()
    assert (row["first_offer_min"], row["accepted_min"], row["resolved_min"]) == (2.0, 5.0, 65.0)
    s = client.get("/metrics/summary", headers=admin_headers).json()
    assert s["median_minutes_to_accept"] == 5.0 and s["resolution_rate_pct"] == 100.0


def test_metrics_csv_has_no_personal_data(client, admin_headers):
    client.post("/report", headers=admin_headers, json={**REPORT, "phone_number": "+919812345678"})
    res = client.get("/metrics/requests.csv", headers=admin_headers)
    assert res.status_code == 200 and res.headers["content-type"].startswith("text/csv")
    header = res.text.splitlines()[0].split(",")
    assert header == metrics.COLUMNS
    assert "9812345678" not in res.text and "medical help" not in res.text


def test_metrics_require_operator(client, make_user):
    viewer = make_user("viewer")
    assert client.get("/metrics/summary", headers=viewer).status_code == 403
    assert client.get("/metrics/requests.csv", headers=viewer).status_code == 403
