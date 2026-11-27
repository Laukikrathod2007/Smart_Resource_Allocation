"""The volunteer WhatsApp loop: offer -> YES/NO/timeout -> DONE with photo."""
from datetime import timedelta

import models
from services import dispatch
from services.notifier import outbox
from services.twilio_utils import compute_signature

URL = "https://example.test/whatsapp/webhook"
TOKEN = "twilio-test-token"
REPORT = {"text": "urgent medical help for 10 people", "latitude": 19.076, "longitude": 72.8777}


def wa(client, sender, body="", **extra):
    form = {"Body": body, "From": f"whatsapp:{sender}", **{k: str(v) for k, v in extra.items()}}
    sig = compute_signature(TOKEN, URL, form)
    return client.post("/whatsapp/webhook", data=form, headers={"X-Twilio-Signature": sig})


def put_all_on_whatsapp(client, headers):
    """Give every demo volunteer a distinct WhatsApp number; returns {volunteer_id: number}."""
    numbers = {}
    for i, v in enumerate(client.get("/volunteers", headers=headers).json()):
        num = f"+9190000000{i:02d}"
        assert client.put(f"/volunteers/{v['id']}/whatsapp", headers=headers, json={"whatsapp": num}).status_code == 200
        numbers[v["id"]] = num
    return numbers


def open_task(client, headers, incident_id):
    return next(t for t in client.get("/tasks", headers=headers).json()
                if t["incident_id"] == incident_id and t["completed_at"] is None)


# --- reply parsing ---

def test_parse_reply():
    assert dispatch.parse_reply("YES") == "yes"
    assert dispatch.parse_reply("haan bhai aa raha hu") == "yes"
    assert dispatch.parse_reply("No, busy today") == "no"
    assert dispatch.parse_reply("नहीं") == "no"
    assert dispatch.parse_reply("done!") == "done"
    assert dispatch.parse_reply("ho gaya") == "done"
    # A normal sentence that merely contains "no" later must not count as a decline.
    assert dispatch.parse_reply("I have no idea where this is") is None
    assert dispatch.parse_reply("") is None


# --- number handling ---

def test_whatsapp_number_never_returned(client, admin_headers):
    vid = client.get("/volunteers", headers=admin_headers).json()[0]["id"]
    res = client.put(f"/volunteers/{vid}/whatsapp", headers=admin_headers, json={"whatsapp": "+91 98123 45678"})
    assert res.status_code == 200
    body = res.json()
    assert body["has_whatsapp"] is True and "whatsapp" not in body and "9812345678" not in res.text
    assert "9812345678" not in client.get("/volunteers", headers=admin_headers).text


def test_whatsapp_number_validation_and_clash(client, admin_headers):
    vols = client.get("/volunteers", headers=admin_headers).json()
    assert client.put(f"/volunteers/{vols[0]['id']}/whatsapp", headers=admin_headers,
                      json={"whatsapp": "98123"}).status_code == 422
    client.put(f"/volunteers/{vols[0]['id']}/whatsapp", headers=admin_headers, json={"whatsapp": "+919812345678"})
    clash = client.put(f"/volunteers/{vols[1]['id']}/whatsapp", headers=admin_headers, json={"whatsapp": "+919812345678"})
    assert clash.status_code == 409


# --- the loop ---

def test_offer_sent_and_yes_accepts(client, admin_headers):
    outbox.clear()
    numbers = put_all_on_whatsapp(client, admin_headers)
    rep = client.post("/report", headers=admin_headers, json=REPORT).json()
    vid = rep["assigned_volunteer_id"]
    task = open_task(client, admin_headers, rep["incident_id"])
    assert task["state"] == "offered"
    msgs = outbox.for_volunteer(vid)
    assert len(msgs) == 1 and f"#{rep['incident_id']}" in msgs[0] and "Reply YES" in msgs[0]

    res = wa(client, numbers[vid], "yes")
    assert res.status_code == 200 and "is yours" in res.text
    task = open_task(client, admin_headers, rep["incident_id"])
    assert task["state"] == "accepted" and task["accepted_at"]
    inc = next(i for i in client.get("/incidents", headers=admin_headers).json() if i["id"] == rep["incident_id"])
    assert inc["status"] == "in-progress"


def test_no_passes_to_next_volunteer(client, admin_headers):
    outbox.clear()
    numbers = put_all_on_whatsapp(client, admin_headers)
    rep = client.post("/report", headers=admin_headers, json=REPORT).json()
    first = rep["assigned_volunteer_id"]
    res = wa(client, numbers[first], "no")
    assert "passed it on" in res.text
    task = open_task(client, admin_headers, rep["incident_id"])
    assert task["volunteer_id"] != first and task["state"] == "offered"
    assert outbox.for_volunteer(task["volunteer_id"])


def test_declined_volunteer_is_not_asked_again(client, admin_headers):
    numbers = put_all_on_whatsapp(client, admin_headers)
    rep = client.post("/report", headers=admin_headers, json=REPORT).json()
    asked = set()
    # Everyone declines in turn; each volunteer is asked at most once, then it falls back to a coordinator.
    for _ in range(len(numbers) + 1):
        tasks = [t for t in client.get("/tasks", headers=admin_headers).json()
                 if t["incident_id"] == rep["incident_id"] and t["completed_at"] is None]
        if not tasks:
            break
        vid = tasks[0]["volunteer_id"]
        assert vid not in asked
        asked.add(vid)
        wa(client, numbers[vid], "no")
    assert len(asked) == len(numbers)
    inc = next(i for i in client.get("/incidents", headers=admin_headers).json() if i["id"] == rep["incident_id"])
    assert inc["status"] == "reported"


def test_unanswered_offer_expires_and_moves_on(client, admin_headers):
    put_all_on_whatsapp(client, admin_headers)
    rep = client.post("/report", headers=admin_headers, json=REPORT).json()
    first = rep["assigned_volunteer_id"]

    db = client.session_factory()
    try:
        assert dispatch.expire_stale_offers(db) == 0  # not stale yet
        later = models.utcnow() + timedelta(minutes=16)
        assert dispatch.expire_stale_offers(db, now=later) == 1
        expired = db.query(models.Task).filter(models.Task.volunteer_id == first,
                                               models.Task.incident_id == rep["incident_id"]).one()
        assert expired.state == "expired"
        assert db.get(models.Volunteer, first).reliability_score < 0.92 + 1e-9
    finally:
        db.close()
    task = open_task(client, admin_headers, rep["incident_id"])
    assert task["volunteer_id"] != first


def test_done_requires_photo_then_closes(client, admin_headers):
    numbers = put_all_on_whatsapp(client, admin_headers)
    rep = client.post("/report", headers=admin_headers, json=REPORT).json()
    vid = rep["assigned_volunteer_id"]
    wa(client, numbers[vid], "yes")

    assert "with a photo" in wa(client, numbers[vid], "done").text
    res = wa(client, numbers[vid], "done, kit delivered", NumMedia=1,
             MediaUrl0="https://api.twilio.com/2010-04-01/Accounts/AC1/Messages/MM1/Media/ME1")
    assert "request is closed" in res.text
    inc = next(i for i in client.get("/incidents", headers=admin_headers).json() if i["id"] == rep["incident_id"])
    assert inc["status"] == "resolved"
    task = next(t for t in client.get("/tasks", headers=admin_headers).json() if t["incident_id"] == rep["incident_id"])
    assert task["state"] == "done" and "via=whatsapp" in task["completion_proof_url"]


def test_media_from_other_hosts_is_not_fetched(client, admin_headers):
    numbers = put_all_on_whatsapp(client, admin_headers)
    rep = client.post("/report", headers=admin_headers, json=REPORT).json()
    vid = rep["assigned_volunteer_id"]
    wa(client, numbers[vid], "yes")
    wa(client, numbers[vid], "done", NumMedia=1, MediaUrl0="https://evil.example/steal")
    task = next(t for t in client.get("/tasks", headers=admin_headers).json() if t["incident_id"] == rep["incident_id"])
    assert "evil.example" not in task["completion_proof_url"]


def test_volunteer_without_whatsapp_is_accepted_directly(client, admin_headers):
    outbox.clear()
    rep = client.post("/report", headers=admin_headers, json=REPORT).json()
    task = open_task(client, admin_headers, rep["incident_id"])
    assert task["state"] == "accepted"  # coordinator-managed, nothing to wait for
    assert outbox.for_volunteer(rep["assigned_volunteer_id"]) == []


def test_reporter_shares_location_later(client, admin_headers):
    reporter_phone = "+919811112222"
    first = wa(client, reporter_phone, "food needed for 20 people near the school")
    assert "Share your location" in first.text
    second = wa(client, reporter_phone, "", Latitude="19.0761", Longitude="72.8778")
    assert "Location added to request" in second.text and "contacting the nearest volunteer" in second.text
    inc = client.get("/incidents", headers=admin_headers).json()[0]
    assert inc["location_approx"] is False and inc["status"] == "assigned"


def test_coordinator_assignment_notifies_volunteer(client, admin_headers):
    outbox.clear()
    numbers = put_all_on_whatsapp(client, admin_headers)
    rep = client.post("/report", headers=admin_headers, json={"text": "food needed near the school"}).json()
    vid = next(iter(numbers))
    res = client.post("/tasks", headers=admin_headers, json={"incident_id": rep["incident_id"], "volunteer_id": vid})
    assert res.status_code == 200 and res.json()["state"] == "accepted"
    assert "coordinator assigned this to you" in outbox.for_volunteer(vid)[-1]


def test_dispatch_stats(client, admin_headers):
    numbers = put_all_on_whatsapp(client, admin_headers)
    a = client.post("/report", headers=admin_headers, json=REPORT).json()
    wa(client, numbers[a["assigned_volunteer_id"]], "yes")
    b = client.post("/report", headers=admin_headers, json=REPORT).json()
    wa(client, numbers[b["assigned_volunteer_id"]], "no")
    stats = client.get("/dispatch/stats", headers=admin_headers).json()
    assert stats["by_state"]["accepted"] == 1 and stats["by_state"]["declined"] == 1
    assert stats["acceptance_rate_pct"] == 50.0 and stats["volunteers_on_whatsapp"] == 7


def test_unknown_sender_reply_is_treated_as_report(client):
    # "yes" from a number that isn't a volunteer must not touch any task.
    res = wa(client, "+919899999999", "yes")
    assert "describe the need" in res.text
