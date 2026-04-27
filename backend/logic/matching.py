from geopy.distance import geodesic
from typing import List
from models import Volunteer, Incident

def calculate_match_score(volunteer: Volunteer, incident: Incident) -> float:
    """
    Match Score = (Skill Score * 0.4) + (Distance Score * 0.3) + (Reliability * 0.2) + (Consistency * 0.1)
    All components normalized to 0-100.
    """
    # 1. Skill Match (40% weight) - Top Notch accuracy
    # Check if multiple skills match or specific keywords
    v_skills = [s.strip().lower() for s in volunteer.skills.split(',')]
    i_type = incident.type.lower()
    
    # Exact match is 100, partial might be lower
    skill_score = 0
    if i_type in v_skills:
        skill_score = 100
    else:
        # Check for related skills
        related_skills = {
            "medical": ["first aid", "doctor", "nurse", "paramedic"],
            "food": ["distribution", "cooking", "logistics"],
            "rescue": ["swimming", "climbing", "firefighting"]
        }
        for category, keywords in related_skills.items():
            if i_type == category and any(k in v_skills for k in keywords):
                skill_score = 75
                break

    # 2. Distance Score (30% weight) - Precision mapping
    dist = geodesic((incident.latitude, incident.longitude), (volunteer.latitude, volunteer.longitude)).km
    # Using an exponential decay for distance to prioritize very close volunteers
    # Score 100 at 0km, Score 0 at 50km
    distance_score = max(0, 100 * (1 - (dist / 50)))
    
    # 3. Reliability (20% weight)
    reliability_base = volunteer.reliability_score * 100
    
    # 4. Consistency/Availability (10% weight)
    availability_score = 100 if volunteer.is_available else 0
    
    # Weighted Average
    total_score = (
        (skill_score * 0.4) + 
        (distance_score * 0.3) + 
        (reliability_base * 0.2) + 
        (availability_score * 0.1)
    )
    
    return round(total_score, 2)

def find_best_volunteers(incident: Incident, volunteers: List[Volunteer], limit: int = 3) -> List[dict]:
    scored_volunteers = []
    for v in volunteers:
        # Strict Validation: Only consider available volunteers within a 50km radius
        dist = geodesic((incident.latitude, incident.longitude), (v.latitude, v.longitude)).km
        if v.is_available and dist <= 50:
            score = calculate_match_score(v, incident)
            scored_volunteers.append({
                "volunteer": v,
                "score": score,
                "distance_km": round(dist, 2)
            })
    
    # Sort by highest score
    scored_volunteers.sort(key=lambda x: x["score"], reverse=True)
    return scored_volunteers[:limit]
