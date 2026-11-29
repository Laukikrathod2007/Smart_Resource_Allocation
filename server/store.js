import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { DEFAULT_ADMIN_PASSWORD, settings } from './config.js';

export const IncidentStatus = Object.freeze({
  REPORTED: 'reported',
  ASSIGNED: 'assigned',
  IN_PROGRESS: 'in-progress',
  RESOLVED: 'resolved',
  CANCELLED: 'cancelled',
});

export const CLOSED_STATUSES = new Set([IncidentStatus.RESOLVED, IncidentStatus.CANCELLED]);

export const UserRole = Object.freeze({
  ADMIN: 'admin',
  OPERATOR: 'operator',
  VIEWER: 'viewer',
});

export const TaskState = Object.freeze({
  OFFERED: 'offered',
  ACCEPTED: 'accepted',
  DONE: 'done',
  DECLINED: 'declined',
  EXPIRED: 'expired',
  CANCELLED: 'cancelled',
});

export const DEMO_VOLUNTEERS = [
  ['Aarav Sharma', 'medical, triage', 19.0760, 72.8777, 0.92],
  ['Priya Nair', 'water, logistics', 19.0800, 72.8800, 0.89],
  ['Rohan Patel', 'shelter, construction', 19.0700, 72.8700, 0.91],
  ['Ananya Iyer', 'food, distribution', 19.0715, 72.8795, 0.95],
  ['Vikram Singh', 'rescue, transport', 19.0820, 72.8710, 0.90],
  ['Neha Kulkarni', 'medical, shelter', 19.0660, 72.8610, 0.93],
  ['Kabir Mehta', 'water, rescue', 19.0910, 72.8890, 0.88],
];

// In-memory data store (persists for lifetime of container)
export const store = {
  users: [],
  volunteers: [],
  reporters: [],
  incidents: [],
  tasks: [],
  uploads: new Map(),
  outbox: [],
  nextId: {
    users: 1,
    volunteers: 1,
    reporters: 1,
    incidents: 1,
    tasks: 1,
  },
};

export function utcNowIso() {
  return new Date().toISOString();
}

export function hashPassword(password) {
  return bcrypt.hashSync(password, 10);
}

export function verifyPassword(plain, hash) {
  return bcrypt.compareSync(plain, hash);
}

export function pseudonymizePhone(normalizedPhone) {
  const digest = crypto
    .createHmac('sha256', settings.phoneHashSecret)
    .update(normalizedPhone, 'utf8')
    .digest('hex');
  return `h:${digest.slice(0, 32)}`;
}

export function serializeUser(user) {
  return {
    id: user.id,
    email: user.email,
    full_name: user.full_name ?? null,
    role: user.role,
    is_active: Boolean(user.is_active),
    created_at: user.created_at,
  };
}

export function serializeVolunteer(v) {
  return {
    id: v.id,
    name: v.name,
    skills: v.skills,
    latitude: v.latitude,
    longitude: v.longitude,
    is_available: Boolean(v.is_available),
    reliability_score: v.reliability_score,
    has_whatsapp: Boolean(v.whatsapp),
  };
}

export function seedDemoVolunteers() {
  const existing = new Set(store.volunteers.map((v) => v.name));
  let added = 0;
  for (const [name, skills, latitude, longitude, reliability_score] of DEMO_VOLUNTEERS) {
    if (!existing.has(name)) {
      store.volunteers.push({
        id: store.nextId.volunteers++,
        name,
        skills,
        latitude,
        longitude,
        reliability_score,
        is_available: true,
        whatsapp: null,
        phone_hash: null,
      });
      added += 1;
    }
  }
  return added;
}

export function bootstrapStore() {
  const email = settings.bootstrapAdminEmail;
  const password = settings.bootstrapAdminPassword;
  if (email && password) {
    if (password !== DEFAULT_ADMIN_PASSWORD && password.length >= 10) {
      const exists = store.users.find((u) => u.email === email);
      if (!exists) {
        store.users.push({
          id: store.nextId.users++,
          email,
          full_name: settings.bootstrapAdminName,
          password_hash: hashPassword(password),
          role: UserRole.ADMIN,
          is_active: true,
          created_at: utcNowIso(),
        });
        console.log(`[SmartResource] Bootstrap admin ready: ${email}`);
      }
    }
  }
  if (settings.seedDemoData) {
    const added = seedDemoVolunteers();
    if (added > 0) {
      console.log(`[SmartResource] Seeded ${added} demo volunteers`);
    }
  }
}

export function addTaskSafely({ incident_id, volunteer_id, state = TaskState.OFFERED, accepted_at = null }) {
  const openVolTask = store.tasks.find((t) => t.volunteer_id === volunteer_id && t.completed_at === null);
  if (openVolTask) {
    const err = new Error('Volunteer already has an open task');
    err.code = 'INTEGRITY_ERROR';
    throw err;
  }
  const openIncTask = store.tasks.find((t) => t.incident_id === incident_id && t.completed_at === null);
  if (openIncTask) {
    const err = new Error('Incident already has an open task');
    err.code = 'INTEGRITY_ERROR';
    throw err;
  }
  const task = {
    id: store.nextId.tasks++,
    incident_id,
    volunteer_id,
    assigned_at: utcNowIso(),
    completed_at: null,
    completion_proof_url: null,
    state,
    accepted_at,
  };
  store.tasks.push(task);
  return task;
}
