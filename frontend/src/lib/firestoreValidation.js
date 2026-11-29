export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const INCIDENT_TYPES = ['food', 'water', 'medical', 'shelter', 'rescue', 'general'];
export const INCIDENT_STATUSES = ['reported', 'assigned', 'in-progress', 'resolved', 'cancelled'];
export const INCIDENT_CHANNELS = ['web', 'whatsapp', 'chatbot', 'voice'];
export const TASK_STATES = ['offered', 'accepted', 'done', 'declined', 'expired', 'cancelled'];
export const USER_ROLES = ['viewer', 'operator', 'admin'];
export const BRIEF_KINDS = ['facilities', 'situation'];

export function clampString(value, maxLength, fallback = '') {
  const cleaned = String(value ?? fallback).trim();
  if (!cleaned) return fallback;
  return cleaned.slice(0, maxLength);
}

export function clampCoord(value, min, max, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export function isValidDocId(id) {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && ID_PATTERN.test(id);
}

export function sanitizeIncidentPayload(incident, ownerUid) {
  if (!isValidDocId(ownerUid)) {
    throw new Error('Invalid ownerUid for Firestore incident document');
  }
  const type = INCIDENT_TYPES.includes(incident?.type) ? incident.type : 'general';
  const status = INCIDENT_STATUSES.includes(incident?.status) ? incident.status : 'reported';
  const channel = INCIDENT_CHANNELS.includes(incident?.channel) ? incident.channel : 'web';
  const rawDesc = clampString(incident?.description, 2000, 'Community support request');
  const description = rawDesc.length >= 5 ? rawDesc : `${rawDesc} (field report)`.slice(0, 2000);

  return {
    incidentId: Math.max(1, Math.trunc(Number(incident?.id || incident?.incidentId || 1))),
    ownerUid,
    type,
    severity: Math.max(1, Math.min(10, Math.round(Number(incident?.severity || 5)))),
    peopleAffected: Math.max(1, Math.min(100000, Math.trunc(Number(incident?.people_affected ?? incident?.peopleAffected ?? 1)))),
    peopleKnown: Boolean(incident?.people_known ?? incident?.peopleKnown),
    priorityScore: Math.max(1, Math.min(100, Math.round(Number(incident?.priority_score ?? incident?.priorityScore ?? 50) * 100) / 100)),
    description,
    status,
    channel,
    latitude: clampCoord(incident?.latitude, -90, 90, 19.076),
    longitude: clampCoord(incident?.longitude, -180, 180, 72.8777),
    locationApprox: Boolean(incident?.location_approx ?? incident?.locationApprox),
    aiSource: clampString(incident?.ai_source ?? incident?.aiSource ?? 'heuristic', 64, 'heuristic'),
  };
}

export function sanitizeFieldBriefPayload(brief, ownerUid) {
  if (!isValidDocId(ownerUid)) {
    throw new Error('Invalid ownerUid for Firestore field brief');
  }
  const kind = BRIEF_KINDS.includes(brief?.kind) ? brief.kind : 'facilities';
  const rawQuery = clampString(brief?.query, 300, 'Ward brief');
  const query = rawQuery.length >= 2 ? rawQuery : 'Ward brief';
  const summaryText = clampString(brief?.summaryText, 6000, 'No summary generated.');

  const sourceTitles = Array.isArray(brief?.sourceTitles)
    ? brief.sourceTitles.slice(0, 25).map((t) => clampString(t, 200, 'Verified source'))
    : [];
  const sourceUrls = Array.isArray(brief?.sourceUrls)
    ? brief.sourceUrls.slice(0, 25).map((u) => clampString(u, 500, 'https://maps.google.com'))
    : [];

  return {
    ownerUid,
    kind,
    query,
    summaryText,
    sourceTitles,
    sourceUrls,
    latitude: clampCoord(brief?.latitude, -90, 90, 19.076),
    longitude: clampCoord(brief?.longitude, -180, 180, 72.8777),
  };
}
