"""Volunteer ranking for an incident.

score = 0.5 * skill + 0.35 * distance + 0.15 * reliability, each on 0-100.
Only volunteers within MAX_DISTANCE_KM are considered. The caller passes only
volunteers that are available and have no open task.
"""
from typing import List

from geopy.distance import geodesic

MAX_DISTANCE_KM = 50.0

RELATED_SKILLS = {
    "medical": {"first aid", "doctor", "nurse", "paramedic", "triage"},
    "food": {"distribution", "cooking", "logistics"},
    "water": {"logistics", "plumbing", "distribution"},
    "shelter": {"construction", "logistics"},
    "rescue": {"swimming", "climbing", "firefighting", "transport"},
}


def parse_skills(raw: str) -> set[str]:
    return {s.strip().lower() for s in (raw or "").split(",") if s.strip()}


def skill_score(skills: set[str], incident_type: str) -> float:
    kind = (incident_type or "").lower()
    if kind in skills:
        return 100.0
    if skills & RELATED_SKILLS.get(kind, set()):
        return 60.0
    return 0.0


def distance_km(incident, volunteer) -> float:
    return geodesic((incident.latitude, incident.longitude), (volunteer.latitude, volunteer.longitude)).km


def calculate_match_score(volunteer, incident, dist_km: float | None = None) -> float:
    dist = distance_km(incident, volunteer) if dist_km is None else dist_km
    distance_part = max(0.0, 100.0 * (1 - dist / MAX_DISTANCE_KM))
    reliability_part = max(0.0, min(1.0, float(volunteer.reliability_score or 0))) * 100
    total = 0.5 * skill_score(parse_skills(volunteer.skills), incident.type) + 0.35 * distance_part + 0.15 * reliability_part
    return round(total, 2)


def find_best_volunteers(incident, volunteers: List, limit: int = 3) -> List[dict]:
    scored = []
    for v in volunteers:
        if not v.is_available:
            continue
        dist = distance_km(incident, v)
        if dist > MAX_DISTANCE_KM:
            continue
        scored.append({"volunteer": v, "score": calculate_match_score(v, incident, dist), "distance_km": round(dist, 2)})
    scored.sort(key=lambda x: (x["score"], -x["distance_km"]), reverse=True)
    return scored[:limit]
