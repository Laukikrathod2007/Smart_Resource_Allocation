export const MAX_DISTANCE_KM = 50.0;

export const RELATED_SKILLS = {
  medical: new Set(['first aid', 'doctor', 'nurse', 'paramedic', 'triage']),
  food: new Set(['distribution', 'cooking', 'logistics']),
  water: new Set(['logistics', 'plumbing', 'distribution']),
  shelter: new Set(['construction', 'logistics']),
  rescue: new Set(['swimming', 'climbing', 'firefighting', 'transport']),
};

export function calculatePriority(severity, peopleAffected, peopleKnown = true, existingHelp = 0) {
  const sev = Math.max(1, Math.min(10, Math.trunc(Number(severity) || 5)));
  const severityPart = sev * 6.0;
  let scalePart = 10.0;
  if (peopleKnown) {
    const count = Math.max(1, Math.trunc(Number(peopleAffected) || 1));
    scalePart = Math.min(40.0, 10.0 * Math.log10(count));
  }
  const denom = 1 + Math.max(0, Math.trunc(Number(existingHelp) || 0));
  const score = (severityPart + scalePart) / denom;
  return Math.round(Math.max(1.0, Math.min(100.0, score)) * 100) / 100;
}

export function parseSkills(raw) {
  return new Set(
    String(raw || '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  );
}

export function skillScore(skills, incidentType) {
  const kind = String(incidentType || '').toLowerCase();
  if (skills.has(kind)) return 100.0;
  const related = RELATED_SKILLS[kind];
  if (related) {
    for (const s of skills) {
      if (related.has(s)) return 60.0;
    }
  }
  return 0.0;
}

export function distanceKm(incident, volunteer) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const lat1 = Number(incident.latitude);
  const lon1 = Number(incident.longitude);
  const lat2 = Number(volunteer.latitude);
  const lon2 = Number(volunteer.longitude);
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return 6371.0088 * c;
}

export function calculateMatchScore(volunteer, incident, distKm = null) {
  const dist = distKm === null ? distanceKm(incident, volunteer) : distKm;
  const distancePart = Math.max(0.0, 100.0 * (1 - dist / MAX_DISTANCE_KM));
  const reliabilityPart = Math.max(0.0, Math.min(1.0, Number(volunteer.reliability_score ?? 0))) * 100;
  const total =
    0.5 * skillScore(parseSkills(volunteer.skills), incident.type) +
    0.35 * distancePart +
    0.15 * reliabilityPart;
  return Math.round(total * 100) / 100;
}

export function findBestVolunteers(incident, volunteers, limit = 3) {
  const scored = [];
  for (const v of volunteers) {
    if (!v.is_available) continue;
    const dist = distanceKm(incident, v);
    if (dist > MAX_DISTANCE_KM) continue;
    scored.push({
      volunteer: v,
      score: calculateMatchScore(v, incident, dist),
      distance_km: Math.round(dist * 100) / 100,
    });
  }
  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.distance_km - b.distance_km;
  });
  return scored.slice(0, limit);
}
