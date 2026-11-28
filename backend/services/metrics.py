"""Per-request timings for pilots: how long each step took, counted from stored records.

No personal data: no phone numbers, names or message text, only ids, categories and times.
"""
from collections import defaultdict
from statistics import median

from sqlalchemy.orm import Session

import models

TS = models.TaskState
COLUMNS = [
    "incident_id", "created_at", "channel", "type", "severity", "status", "location_approx",
    "first_offer_min", "accepted_min", "resolved_min", "volunteers_asked", "handovers",
]


def _minutes(start, end):
    if start is None or end is None or end < start:
        return None
    return round((end - start).total_seconds() / 60, 1)


def request_rows(db: Session) -> list[dict]:
    tasks_by_incident = defaultdict(list)
    for task in db.query(models.Task).order_by(models.Task.assigned_at):
        tasks_by_incident[task.incident_id].append(task)

    rows = []
    for inc in db.query(models.Incident).order_by(models.Incident.created_at):
        tasks = tasks_by_incident.get(inc.id, [])
        first_offer = tasks[0].assigned_at if tasks else None
        accepted = next((t.accepted_at for t in tasks if t.accepted_at), None)
        done = next((t.completed_at for t in tasks if t.state == TS.DONE), None)
        rows.append({
            "incident_id": inc.id,
            "created_at": inc.created_at.isoformat(timespec="seconds") if inc.created_at else "",
            "channel": inc.channel or "web",
            "type": inc.type,
            "severity": inc.severity,
            "status": inc.status.value if inc.status else "",
            "location_approx": bool(inc.location_approx),
            "first_offer_min": _minutes(inc.created_at, first_offer),
            "accepted_min": _minutes(inc.created_at, accepted),
            "resolved_min": _minutes(inc.created_at, done),
            "volunteers_asked": len({t.volunteer_id for t in tasks}),
            "handovers": sum(t.state in (TS.DECLINED, TS.EXPIRED) for t in tasks),
        })
    return rows


def _med(values):
    vals = [v for v in values if v is not None]
    return round(median(vals), 1) if vals else None


def summary(rows: list[dict]) -> dict:
    n = len(rows)
    resolved = [r for r in rows if r["resolved_min"] is not None]
    return {
        "requests": n,
        "resolved": len(resolved),
        "resolution_rate_pct": round(100 * len(resolved) / n, 1) if n else None,
        "median_minutes_to_first_offer": _med(r["first_offer_min"] for r in rows),
        "median_minutes_to_accept": _med(r["accepted_min"] for r in rows),
        "median_minutes_to_resolve": _med(r["resolved_min"] for r in rows),
        "requests_needing_handover": sum(r["handovers"] > 0 for r in rows),
        "requests_missing_location": sum(r["location_approx"] for r in rows),
        "by_channel": {c: sum(r["channel"] == c for r in rows) for c in sorted({r["channel"] for r in rows})},
    }
