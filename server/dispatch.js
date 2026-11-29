import crypto from 'node:crypto';
import { settings } from './config.js';
import {
  addTaskSafely,
  CLOSED_STATUSES,
  IncidentStatus,
  pseudonymizePhone,
  store,
  TaskState,
  utcNowIso,
} from './store.js';
import { calculatePriority, findBestVolunteers } from './logic.js';
import { extractIncidentData } from './ai.js';

export const EMERGENCY_NOTE = 'For life-threatening emergencies call 112.';

const YES_WORDS = new Set(['yes', 'y', 'haan', 'ha', 'han', 'ho', 'accept', 'ok', 'okay', 'हाँ', 'हां', 'हो']);
const NO_WORDS = new Set(['no', 'n', 'nahi', 'nahin', 'nai', 'naahi', 'decline', 'busy', 'नहीं', 'नाही']);
const DONE_WORDS = new Set(['done', 'completed', 'complete', 'ho gaya', 'hogaya', 'zala', 'jhala', 'पूर्ण', 'हो गया', 'झाले']);

// Twilio helpers
export function urlVariants(rawUrl) {
  const normalized = (rawUrl || '').trim();
  if (!normalized) return [];
  const variants = [
    normalized,
    normalized.endsWith('/') ? normalized.slice(0, -1) : `${normalized}/`,
  ];
  try {
    const parsed = new URL(normalized);
    if (parsed.search) {
      const noQuery = `${parsed.origin}${parsed.pathname}`;
      variants.push(noQuery, noQuery.endsWith('/') ? noQuery.slice(0, -1) : `${noQuery}/`);
    }
  } catch {
    // ignore malformed URL
  }
  return Array.from(new Set(variants));
}

export function computeTwilioSignature(authToken, url, form) {
  const keys = Object.keys(form).sort();
  const data = url + keys.map((k) => `${k}${form[k]}`).join('');
  return crypto.createHmac('sha1', authToken).update(data, 'utf8').digest('base64');
}

export function verifyTwilioSignature(authToken, urls, form, signature) {
  if (!authToken || !signature) return false;
  const sigBuf = Buffer.from(signature, 'utf8');
  return urls.some((u) => {
    const expected = Buffer.from(computeTwilioSignature(authToken, u, form), 'utf8');
    return expected.length === sigBuf.length && crypto.timingSafeEqual(expected, sigBuf);
  });
}

export function normalizePhone(raw) {
  let value = String(raw || '').trim();
  if (value.startsWith('whatsapp:')) {
    value = value.slice('whatsapp:'.length);
  }
  const digits = value.replace(/\D/g, '');
  return digits ? `+${digits}` : '';
}

export function twimlMessage(text) {
  const safe = String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;');
  return `<?xml version="1.0" encoding="UTF-8"?><Response><Message>${safe}</Message></Response>`;
}

// Notifier
export function sendToVolunteer(volunteer, body) {
  if (!volunteer?.whatsapp) return false;
  if (settings.notifyMode === 'twilio') {
    const { twilioAccountSid: sid, twilioAuthToken: token, twilioWhatsappFrom: sender } = settings;
    if (!sid || !token || !sender) {
      console.warn('[SmartResource] NOTIFY_MODE=twilio but Twilio credentials missing');
      return false;
    }
    const auth = Buffer.from(`${sid}:${token}`).toString('base64');
    const form = new URLSearchParams({
      From: sender,
      To: `whatsapp:${volunteer.whatsapp}`,
      Body: body,
    });
    fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: form.toString(),
    }).catch((err) => {
      console.warn(`[SmartResource] Twilio send failed: ${err.message}`);
    });
    return true;
  }

  store.outbox.push({
    volunteer_id: volunteer.id,
    body,
    at: utcNowIso(),
  });
  if (store.outbox.length > 200) {
    store.outbox.shift();
  }
  return true;
}

export function parseReply(text) {
  const cleaned = String(text || '')
    .toLowerCase()
    .replace(/[^\w\s\u0900-\u097f]/g, ' ')
    .trim();
  const tokens = cleaned ? cleaned.split(/\s+/) : [];
  if (!tokens.length) return null;
  const first = tokens[0];
  const firstTwo = tokens.slice(0, 2).join(' ');
  if (DONE_WORDS.has(firstTwo) || DONE_WORDS.has(first)) return 'done';
  if (YES_WORDS.has(first)) return 'yes';
  if (NO_WORDS.has(first)) return 'no';
  return null;
}

export function offerMessage(incident) {
  const people = incident.people_known
    ? `${incident.people_affected} people`
    : 'people count not stated';
  const maps = `https://maps.google.com/?q=${Number(incident.latitude).toFixed(5)},${Number(incident.longitude).toFixed(5)}`;
  return (
    `New request #${incident.id} near you: ${incident.type}, urgency ${incident.severity}/10, ${people}.\n` +
    `"${String(incident.description || '').slice(0, 200)}"\n` +
    `Location: ${maps}\n` +
    `Reply YES to accept or NO to pass. If there's no reply in ${settings.offerTimeoutMinutes} min, ` +
    `it goes to the next volunteer.`
  );
}

function alreadyAsked(incidentId) {
  return new Set(store.tasks.filter((t) => t.incident_id === incidentId).map((t) => t.volunteer_id));
}

function freeVolunteers(excludeSet) {
  const busy = new Set(store.tasks.filter((t) => t.completed_at === null).map((t) => t.volunteer_id));
  return store.volunteers.filter((v) => v.is_available && !busy.has(v.id) && !excludeSet.has(v.id));
}

function openTaskForIncident(incidentId) {
  return store.tasks.find((t) => t.incident_id === incidentId && t.completed_at === null) || null;
}

function adjustReliability(volunteer, delta) {
  const current = Number(volunteer.reliability_score ?? 0.8);
  volunteer.reliability_score = Math.round(Math.max(0, Math.min(1, current + delta)) * 1000) / 1000;
}

export function assignNext(incident) {
  if (CLOSED_STATUSES.has(incident.status) || incident.location_approx) {
    return null;
  }
  const exclude = alreadyAsked(incident.id);
  const candidates = findBestVolunteers(incident, freeVolunteers(exclude), 5);
  for (const match of candidates) {
    const volunteer = match.volunteer;
    const state = volunteer.whatsapp ? TaskState.OFFERED : TaskState.ACCEPTED;
    let task;
    try {
      task = addTaskSafely({ incident_id: incident.id, volunteer_id: volunteer.id, state });
    } catch {
      continue;
    }
    incident.status = IncidentStatus.ASSIGNED;
    if (state === TaskState.OFFERED) {
      sendToVolunteer(volunteer, offerMessage(incident));
    }
    return task;
  }
  if (incident.status === IncidentStatus.ASSIGNED && !openTaskForIncident(incident.id)) {
    incident.status = IncidentStatus.REPORTED;
  }
  return null;
}

export function handleVolunteerReply(volunteer, text, hasMedia) {
  const command = parseReply(text);
  const task = store.tasks.find((t) => t.volunteer_id === volunteer.id && t.completed_at === null);
  if (!task) {
    return 'You have no open task right now. Thank you for volunteering.';
  }
  const incident = store.incidents.find((i) => i.id === task.incident_id);
  if (!incident) {
    return 'You have no open task right now. Thank you for volunteering.';
  }

  if (task.state === TaskState.OFFERED) {
    if (command === 'yes') {
      task.state = TaskState.ACCEPTED;
      task.accepted_at = utcNowIso();
      incident.status = IncidentStatus.IN_PROGRESS;
      return (
        `Thanks, request #${incident.id} is yours. Location: ` +
        `https://maps.google.com/?q=${Number(incident.latitude).toFixed(5)},${Number(incident.longitude).toFixed(5)}\n` +
        `When finished, reply DONE with a photo.`
      );
    }
    if (command === 'no') {
      task.state = TaskState.DECLINED;
      task.completed_at = utcNowIso();
      const nxt = assignNext(incident);
      return "No problem, we've passed it on." + (nxt ? '' : ' A coordinator will take it from here.');
    }
    return `You have a pending request #${incident.id}. Reply YES to accept or NO to pass.`;
  }

  if (command === 'done') {
    if (!hasMedia) {
      return 'Please reply DONE with a photo of the completed work so we can close the request.';
    }
    return '__DONE_WITH_MEDIA__';
  }
  if (command === 'no') {
    task.state = TaskState.DECLINED;
    task.completed_at = utcNowIso();
    incident.status = IncidentStatus.REPORTED;
    adjustReliability(volunteer, -0.02);
    assignNext(incident);
    return "Okay, we've released the request and are finding someone else.";
  }
  return `You're on request #${incident.id}. Reply DONE with a photo when finished, or NO to hand it back.`;
}

export function completeTask(volunteer, photoUrl, notes) {
  const task = store.tasks.find(
    (t) => t.volunteer_id === volunteer.id && t.completed_at === null && t.state === TaskState.ACCEPTED
  );
  if (!task) return null;
  const incident = store.incidents.find((i) => i.id === task.incident_id);
  task.state = TaskState.DONE;
  task.completed_at = utcNowIso();
  task.completion_proof_url = `photo=${photoUrl};notes=${String(notes || '').slice(0, 180)};via=whatsapp`;
  if (incident) {
    incident.status = IncidentStatus.RESOLVED;
  }
  adjustReliability(volunteer, 0.01);
  return task;
}

export function expireStaleOffers(now = new Date()) {
  const cutoffMs = now.getTime() - settings.offerTimeoutMinutes * 60 * 1000;
  const stale = store.tasks.filter(
    (t) =>
      t.state === TaskState.OFFERED &&
      t.completed_at === null &&
      new Date(t.assigned_at).getTime() < cutoffMs
  );
  for (const task of stale) {
    task.state = TaskState.EXPIRED;
    task.completed_at = utcNowIso();
    const volunteer = store.volunteers.find((v) => v.id === task.volunteer_id);
    if (volunteer) adjustReliability(volunteer, -0.01);
    const incident = store.incidents.find((i) => i.id === task.incident_id);
    if (incident) assignNext(incident);
  }
  return stale.length;
}

export function attachLocation(reporterId, lat, lon) {
  const candidates = store.incidents
    .filter((i) => i.reporter_id === reporterId && i.location_approx && !CLOSED_STATUSES.has(i.status))
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  const incident = candidates[0] || null;
  if (!incident) return null;
  incident.latitude = lat;
  incident.longitude = lon;
  incident.location_approx = false;
  assignNext(incident);
  return incident;
}

function getOrCreateReporter(key) {
  let reporter = store.reporters.find((r) => r.phone_number === key);
  if (!reporter) {
    reporter = {
      id: store.nextId.reporters++,
      phone_number: key,
      name: null,
      reliability_score: 1.0,
    };
    store.reporters.push(reporter);
  }
  return reporter;
}

function reporterKey(phone, user) {
  if (phone) return pseudonymizePhone(phone);
  if (user) return `user:${user.id}`;
  return 'anonymous';
}

export async function createIncident({ text, latitude, longitude, phone, channel, user = null }) {
  const reporter = getOrCreateReporter(reporterKey(phone, user));
  const ai = await extractIncidentData(text);
  const approx = latitude === null || latitude === undefined || longitude === null || longitude === undefined;
  const lat = approx ? settings.defaultLatitude : latitude;
  const lon = approx ? settings.defaultLongitude : longitude;

  const incident = {
    id: store.nextId.incidents++,
    type: ai.type,
    description: ai.description,
    latitude: lat,
    longitude: lon,
    location_approx: approx,
    severity: ai.severity,
    people_affected: ai.people_affected,
    people_known: ai.people_known,
    priority_score: calculatePriority(ai.severity, ai.people_affected, ai.people_known),
    status: IncidentStatus.REPORTED,
    channel,
    ai_source: ai.source,
    created_at: utcNowIso(),
    image_url: null,
    reporter_id: reporter.id,
  };
  store.incidents.push(incident);

  const task = approx ? null : assignNext(incident);
  const assigned = task ? task.volunteer_id : null;
  return { incident, ai, assigned };
}
