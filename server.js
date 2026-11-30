import crypto from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import express from 'express';
import { cert, getApp as getFirebaseAdminApp, getApps as getFirebaseAdminApps, initializeApp as initFirebaseAdmin } from 'firebase-admin/app';
import { getAuth as getFirebaseAdminAuth } from 'firebase-admin/auth';
import jwt from 'jsonwebtoken';
import helmet from 'helmet';
import multer from 'multer';
import { settings } from './server/config.js';
import { attachLiveVoiceWss, fetchSituationBrief, findNearbyFacilities } from './server/gemini.js';
import {
  addTaskSafely,
  bootstrapStore,
  CLOSED_STATUSES,
  hashPassword,
  IncidentStatus,
  pseudonymizePhone,
  seedDemoVolunteers,
  serializeUser,
  serializeVolunteer,
  store,
  TaskState,
  UserRole,
  utcNowIso,
  verifyPassword,
} from './server/store.js';
import {
  attachLocation,
  completeTask,
  createIncident,
  EMERGENCY_NOTE,
  expireStaleOffers,
  handleVolunteerReply,
  normalizePhone,
  offerMessage,
  sendToVolunteer,
  twimlMessage,
  urlVariants,
  verifyTwilioSignature,
} from './server/dispatch.js';
import { metricsSummary, requestRows, rowsToCsv } from './server/metrics.js';
import {
  flushStore,
  initPersistence,
  isEnabled as persistenceEnabled,
  loadStore,
  loadUpload,
  saveUploadAsync,
  startFlushLoop,
  stopAndFlush,
} from './server/persistence.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const VERSION = '1.1.0';
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const PHONE_RE = /^\+?\d{8,15}$/;
const WHATSAPP_RE = /^\+\d{8,15}$/;

// Hosts without Google Application Default Credentials (for example Vercel) need a service account.
// Set FIREBASE_SERVICE_ACCOUNT to the key JSON, or to that JSON base64-encoded. Never commit the key.
function readServiceAccount() {
  const raw = (process.env.FIREBASE_SERVICE_ACCOUNT || '').trim();
  if (!raw) return null;
  try {
    const json = raw.startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8');
    const parsed = JSON.parse(json);
    if (!parsed.client_email || !parsed.private_key) throw new Error('missing client_email or private_key');
    return parsed;
  } catch (err) {
    console.error('[SmartResource] FATAL: FIREBASE_SERVICE_ACCOUNT is not valid:', err.message);
    process.exit(1);
    return null;
  }
}
const firebaseServiceAccount = readServiceAccount();

let firebaseAdminApp = null;
let firebaseConfig = null;
try {
  const fbConfigPath = path.join(__dirname, 'firebase-applet-config.json');
  if (fs.existsSync(fbConfigPath)) {
    const fbConfig = JSON.parse(fs.readFileSync(fbConfigPath, 'utf8'));
    firebaseConfig = fbConfig;
    if (fbConfig?.projectId && fbConfig.projectId !== 'remixed-project-id') {
      firebaseAdminApp = getFirebaseAdminApps().length
        ? getFirebaseAdminApp()
        : initFirebaseAdmin({
            projectId: fbConfig.projectId,
            ...(firebaseServiceAccount ? { credential: cert(firebaseServiceAccount) } : {}),
          });
    }
  }
} catch (err) {
  console.warn('[SmartResource] Firebase Admin token verifier skipped:', err.message);
}

const app = express();
app.disable('x-powered-by');
// Behind Cloud Run / Render / any load balancer, trust one proxy hop so req.ip is the real client.
app.set('trust proxy', Number.parseInt(process.env.TRUST_PROXY_HOPS || '1', 10));
app.use(
  helmet({
    // The SPA loads Maps, Firebase, Google Fonts and map tiles, so a strict CSP is set per deployment.
    // CSP_ENABLED=report-only logs violations in the browser console without blocking anything.
    // Use CSP_ENABLED=enforce once the console is clean on your domains.
    contentSecurityPolicy: ['true', 'enforce', 'report-only'].includes(process.env.CSP_ENABLED)
      ? {
          useDefaults: true,
          reportOnly: process.env.CSP_ENABLED === 'report-only',
          directives: {
            'script-src': ["'self'", "'unsafe-inline'", 'https://maps.googleapis.com', 'https://www.gstatic.com', 'https://apis.google.com'],
            'img-src': ["'self'", 'data:', 'blob:', 'https:'],
            'connect-src': ["'self'", 'wss:', 'https://*.googleapis.com', 'https://*.firebaseio.com', 'https://*.google.com'],
            'frame-src': ["'self'", 'https://*.firebaseapp.com', 'https://accounts.google.com'],
            'media-src': ["'self'", 'blob:', 'data:'],
          },
        }
      : false,
    crossOriginEmbedderPolicy: false,
    crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
  }),
);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false }));

// Request ID & CORS
app.use((req, res, next) => {
  const incoming = req.header('X-Request-ID') || '';
  const rid = /^[a-zA-Z0-9]{1,64}$/.test(incoming) ? incoming : crypto.randomBytes(6).toString('hex');
  res.setHeader('X-Request-ID', rid);

  const origin = req.header('Origin');
  if (origin && (settings.corsOrigins.includes('*') || settings.corsOrigins.includes(origin))) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, PUT, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type, X-Chatbot-Secret, X-Request-ID');
  res.setHeader('Access-Control-Expose-Headers', 'X-Request-ID');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  return next();
});

// Save to Firestore BEFORE answering any request that may change data. On scale-to-zero hosts the CPU
// is throttled once a response is sent, so a later background save could stall or be lost.
app.use((req, res, next) => {
  const mutating = req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'OPTIONS';
  if (!mutating || !persistenceEnabled()) return next();
  const originalEnd = res.end.bind(res);
  res.end = (...args) => {
    res.end = originalEnd;
    const cap = new Promise((resolve) => setTimeout(resolve, 5000));
    Promise.race([flushStore(), cap])
      .catch((err) => console.error('[SmartResource] flush error:', err.message))
      .finally(() => originalEnd(...args));
    return res;
  };
  return next();
});

// Rate limiter (per bucket + IP, 60s sliding window)
const rateBuckets = new Map();
function rateLimited(bucket) {
  return (req, res, next) => {
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const key = `${bucket}:${ip}`;
    const now = Date.now();
    const windowStart = now - 60_000;
    const hits = (rateBuckets.get(key) || []).filter((ts) => ts > windowStart);
    if (hits.length >= settings.rateLimitPerMinute) {
      return res.status(429).json({ detail: 'Too many requests' });
    }
    hits.push(now);
    rateBuckets.set(key, hits);
    return next();
  };
}

// Auth helpers
function decodeJwtUser(token) {
  if (!token) return null;
  try {
    const payload = jwt.verify(token, settings.jwtSecret, { algorithms: [settings.jwtAlgorithm] });
    const uid = Number.parseInt(payload.sub, 10);
    const user = store.users.find((u) => u.id === uid);
    if (!user || !user.is_active) return null;
    return user;
  } catch {
    return null;
  }
}

function decodeAuthUser(req) {
  const auth = req.header('Authorization') || '';
  if (!auth.startsWith('Bearer ')) return null;
  const token = auth.slice('Bearer '.length).trim();
  return decodeJwtUser(token);
}

function upsertFirebaseUser({ email, name }) {
  const normalized = String(email || '').trim().toLowerCase();
  const isRootAdmin = Boolean(settings.rootAdminEmail) && normalized === settings.rootAdminEmail;
  let user = store.users.find((u) => u.email === normalized);
  if (!user) {
    user = {
      id: store.nextId.users++,
      email: normalized,
      full_name: name ? String(name).slice(0, 120) : normalized.split('@')[0],
      password_hash: hashPassword(crypto.randomBytes(24).toString('hex')),
      role: isRootAdmin ? UserRole.ADMIN : settings.firebaseDefaultRole,
      is_active: true,
      created_at: utcNowIso(),
    };
    store.users.push(user);
  } else {
    if (name && !user.full_name) user.full_name = String(name).slice(0, 120);
    if (isRootAdmin && user.role !== UserRole.ADMIN) user.role = UserRole.ADMIN;
  }
  return user;
}

async function verifyWsToken(token) {
  const jwtUser = decodeJwtUser(token);
  if (jwtUser) return jwtUser;
  if (!firebaseAdminApp || !token) return null;
  try {
    const decoded = await getFirebaseAdminAuth(firebaseAdminApp).verifyIdToken(token);
    if (!decoded?.email || !decoded.email_verified) return null;
    return upsertFirebaseUser({ email: decoded.email, name: decoded.name });
  } catch {
    return null;
  }
}

function requireRoles(...roles) {
  return (req, res, next) => {
    const user = decodeAuthUser(req);
    if (!user) return res.status(401).json({ detail: 'Not authenticated' });
    if (!roles.includes(user.role)) return res.status(403).json({ detail: 'Insufficient permissions' });
    req.user = user;
    return next();
  };
}

const ANY_ROLE = requireRoles(UserRole.ADMIN, UserRole.OPERATOR, UserRole.VIEWER);
const OPERATORS = requireRoles(UserRole.ADMIN, UserRole.OPERATOR);
const ADMINS = requireRoles(UserRole.ADMIN);

// Image upload magic-byte detection
function detectImage(buf) {
  if (!buf || buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { ext: 'jpg', mediaType: 'image/jpeg' };
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { ext: 'png', mediaType: 'image/png' };
  }
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') {
    return { ext: 'webp', mediaType: 'image/webp' };
  }
  return null;
}

const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES + 1 },
});

function saveUploadBuffer(buf) {
  if (!buf || buf.length === 0) throw new Error('empty file');
  if (buf.length > MAX_UPLOAD_BYTES) throw new Error('file larger than 5 MB');
  const kind = detectImage(buf);
  if (!kind) throw new Error('only JPEG, PNG or WebP images are accepted');
  const name = `${crypto.randomBytes(16).toString('hex')}.${kind.ext}`;
  store.uploads.set(name, { buffer: buf, mediaType: kind.mediaType });
  saveUploadAsync(name, buf, kind.mediaType);
  return name;
}

function reportResponse(incident, ai, assigned) {
  return {
    incident_id: incident.id,
    status: incident.status,
    type: incident.type,
    severity: incident.severity,
    people_affected: incident.people_affected,
    people_known: incident.people_known,
    priority_score: incident.priority_score,
    ai_source: ai.source || 'heuristic',
    assigned_volunteer_id: assigned,
  };
}

function validateReportBody(body) {
  const text = String(body?.text || '').trim();
  if (text.length < 5 || text.length > 2000) {
    return { error: 'text must have between 5 and 2000 characters' };
  }
  let latitude = null;
  let longitude = null;
  if (body?.latitude !== undefined && body?.latitude !== null && body?.latitude !== '') {
    latitude = Number(body.latitude);
    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
      return { error: 'latitude must be between -90 and 90' };
    }
  }
  if (body?.longitude !== undefined && body?.longitude !== null && body?.longitude !== '') {
    longitude = Number(body.longitude);
    if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
      return { error: 'longitude must be between -180 and 180' };
    }
  }
  let phone = null;
  if (body?.phone_number !== undefined && body?.phone_number !== null && String(body.phone_number).trim() !== '') {
    const cleaned = String(body.phone_number).replace(/[\s\-()]/g, '');
    if (!PHONE_RE.test(cleaned)) {
      return { error: 'phone_number must be 8-15 digits, optional leading +' };
    }
    phone = cleaned;
  }
  return { text, latitude, longitude, phone };
}

// --- Routes ---

app.get('/health', (_req, res) => {
  let provider = (process.env.AI_PROVIDER || '').trim() || 'heuristic';
  if (provider === 'gemini' && !process.env.GEMINI_API_KEY) {
    provider = 'heuristic (gemini key missing)';
  }
  res.json({
    status: 'ok',
    database: persistenceEnabled() ? 'firestore' : 'in-memory (not persisted)',
    ai_provider: provider,
    version: VERSION,
  });
});

// Auth
app.post('/auth/register', rateLimited('register'), (req, res) => {
  const creator = decodeAuthUser(req);
  const creatorIsAdmin = creator && creator.role === UserRole.ADMIN;
  const role = Object.values(UserRole).includes(req.body?.role) ? req.body.role : UserRole.VIEWER;

  if (!creatorIsAdmin) {
    if (!settings.allowSelfRegistration) {
      return res.status(403).json({ detail: 'Self-registration is disabled; ask an admin' });
    }
    if (role !== UserRole.VIEWER) {
      return res.status(403).json({ detail: 'Only admin can create operator/admin users' });
    }
  }

  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const fullName = req.body?.full_name ? String(req.body.full_name).slice(0, 120) : null;
  if (!EMAIL_RE.test(email) || email.length > 254) {
    return res.status(422).json({ detail: 'invalid email' });
  }
  if (password.length < 10 || password.length > 128) {
    return res.status(422).json({ detail: 'password must be 10-128 characters' });
  }
  if (store.users.some((u) => u.email === email)) {
    return res.status(400).json({ detail: 'Email already registered' });
  }

  const user = {
    id: store.nextId.users++,
    email,
    full_name: fullName,
    password_hash: hashPassword(password),
    role,
    is_active: true,
    created_at: utcNowIso(),
  };
  store.users.push(user);
  return res.json(serializeUser(user));
});

app.post('/auth/login', rateLimited('login'), (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const user = store.users.find((u) => u.email === email);
  if (!user || !verifyPassword(password, user.password_hash)) {
    return res.status(401).json({ detail: 'Invalid email or password' });
  }
  if (!user.is_active) {
    return res.status(403).json({ detail: 'User is inactive' });
  }
  const token = jwt.sign(
    { sub: String(user.id), role: user.role },
    settings.jwtSecret,
    { algorithm: settings.jwtAlgorithm, expiresIn: `${settings.accessTokenMinutes}m` }
  );
  return res.json({
    access_token: token,
    token_type: 'bearer',
    user: serializeUser(user),
  });
});

app.post('/auth/firebase', rateLimited('login'), async (req, res) => {
  if (!firebaseAdminApp) {
    return res.status(503).json({ detail: 'Firebase authentication is not initialized on the server' });
  }
  const idToken = String(req.body?.id_token || '').trim();
  if (!idToken) {
    return res.status(422).json({ detail: 'id_token is required' });
  }
  try {
    const decoded = await getFirebaseAdminAuth(firebaseAdminApp).verifyIdToken(idToken);
    if (!decoded?.email || decoded.email_verified !== true) {
      return res.status(403).json({ detail: 'A verified Google email is required' });
    }
    const user = upsertFirebaseUser({ email: decoded.email, name: decoded.name });
    if (!user.is_active) {
      return res.status(403).json({ detail: 'User is inactive' });
    }
    // The root admin gets the Firestore admin claim so security rules can recognise them.
    if (user.role === UserRole.ADMIN && decoded.admin !== true) {
      try {
        await getFirebaseAdminAuth(firebaseAdminApp).setCustomUserClaims(decoded.uid, { admin: true });
      } catch (err) {
        console.warn('[SmartResource] could not set admin claim:', err.message);
      }
    }
    const token = jwt.sign(
      { sub: String(user.id), role: user.role, auth_provider: 'firebase' },
      settings.jwtSecret,
      { algorithm: settings.jwtAlgorithm, expiresIn: `${settings.accessTokenMinutes}m` }
    );
    return res.json({
      access_token: token,
      token_type: 'bearer',
      user: serializeUser(user),
    });
  } catch {
    return res.status(401).json({ detail: 'Invalid or expired Google sign-in token' });
  }
});

app.get('/auth/me', ANY_ROLE, (req, res) => {
  res.json(serializeUser(req.user));
});

app.get('/api/config/public', (_req, res) => {
  const mapsApiKey = (process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY || '').trim();
  res.json({ mapsApiKey });
});

app.post('/api/grounding/facilities', ANY_ROLE, rateLimited('grounding'), async (req, res) => {
  const query = String(req.body?.query || '').trim();
  if (query.length < 2 || query.length > 300) {
    return res.status(422).json({ detail: 'query must be between 2 and 300 characters' });
  }
  const lat = req.body?.latitude !== undefined && req.body?.latitude !== null ? Number(req.body.latitude) : null;
  const lon = req.body?.longitude !== undefined && req.body?.longitude !== null ? Number(req.body.longitude) : null;
  try {
    const data = await findNearbyFacilities({ query, latitude: lat, longitude: lon });
    return res.json(data);
  } catch (err) {
    return res.status(err.status || 502).json({ detail: err.message || 'Maps grounding unavailable' });
  }
});

app.post('/api/grounding/situation', ANY_ROLE, rateLimited('grounding'), async (req, res) => {
  const query = String(req.body?.query || '').trim();
  if (query.length < 2 || query.length > 300) {
    return res.status(422).json({ detail: 'query must be between 2 and 300 characters' });
  }
  const locationLabel = String(req.body?.locationLabel || 'Mumbai, India').trim().slice(0, 120);
  try {
    const data = await fetchSituationBrief({ query, locationLabel });
    return res.json(data);
  } catch (err) {
    return res.status(err.status || 502).json({ detail: err.message || 'Search grounding unavailable' });
  }
});

// Intake
app.post('/report', OPERATORS, async (req, res) => {
  const parsed = validateReportBody(req.body);
  if (parsed.error) return res.status(422).json({ detail: parsed.error });
  const { incident, ai, assigned } = await createIncident({
    text: parsed.text,
    latitude: parsed.latitude,
    longitude: parsed.longitude,
    phone: parsed.phone,
    channel: 'web',
    user: req.user,
  });
  return res.json(reportResponse(incident, ai, assigned));
});

app.post('/chatbot/report', rateLimited('chatbot'), async (req, res) => {
  const secret = req.header('X-Chatbot-Secret') || '';
  if (!settings.chatbotSecret) {
    return res.status(503).json({ detail: 'Chatbot intake is not configured' });
  }
  const a = Buffer.from(secret, 'utf8');
  const b = Buffer.from(settings.chatbotSecret, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return res.status(401).json({ detail: 'Invalid chatbot secret' });
  }
  const parsed = validateReportBody(req.body);
  if (parsed.error) return res.status(422).json({ detail: parsed.error });
  const { incident, ai, assigned } = await createIncident({
    text: parsed.text,
    latitude: parsed.latitude,
    longitude: parsed.longitude,
    phone: parsed.phone,
    channel: 'chatbot',
    user: null,
  });
  return res.json(reportResponse(incident, ai, assigned));
});

app.post('/whatsapp/webhook', rateLimited('whatsapp'), async (req, res) => {
  const formPayload = {};
  for (const [k, v] of Object.entries(req.body || {})) {
    formPayload[k] = String(v);
  }

  if (settings.twilioEnforceSignature) {
    const sig = req.header('X-Twilio-Signature') || '';
    const fullUrl = `${req.protocol}://${req.get('host')}${req.originalUrl}`;
    const urls = [...urlVariants(settings.twilioWebhookUrl), ...urlVariants(fullUrl)];
    if (!verifyTwilioSignature(settings.twilioAuthToken, urls, formPayload, sig)) {
      if (!settings.twilioAllowUnverified) {
        return res.status(401).json({ detail: 'Invalid Twilio signature' });
      }
    }
  }

  const body = (formPayload.Body || '').trim();
  const phone = normalizePhone(formPayload.From || formPayload.WaId || '') || null;
  let lat = null;
  let lon = null;
  if ('Latitude' in formPayload && 'Longitude' in formPayload) {
    const pLat = Number.parseFloat(formPayload.Latitude);
    const pLon = Number.parseFloat(formPayload.Longitude);
    if (Number.isFinite(pLat) && Number.isFinite(pLon) && pLat >= -90 && pLat <= 90 && pLon >= -180 && pLon <= 180) {
      lat = pLat;
      lon = pLon;
    }
  }

  const volunteer = phone
    ? store.volunteers.find((v) => v.phone_hash === pseudonymizePhone(phone))
    : null;
  if (volunteer) {
    const hasMedia = Number.parseInt(formPayload.NumMedia || '0', 10) > 0;
    let reply = handleVolunteerReply(volunteer, body, hasMedia);
    if (reply === '__DONE_WITH_MEDIA__') {
      const mediaUrl = formPayload.MediaUrl0 || 'whatsapp-media-unavailable';
      const done = completeTask(volunteer, mediaUrl, body);
      reply = done ? 'Thank you! The request is closed.' : "We couldn't find an accepted task to close.";
    }
    return res.type('text/xml').send(twimlMessage(reply));
  }

  if (lat !== null && phone && body.length < 5) {
    const reporter = store.reporters.find((r) => r.phone_number === pseudonymizePhone(phone));
    const incident = reporter ? attachLocation(reporter.id, lat, lon) : null;
    if (incident) {
      const assigned = incident.status === IncidentStatus.ASSIGNED || incident.status === IncidentStatus.IN_PROGRESS;
      const msg =
        `Location added to request #${incident.id}. ` +
        (assigned ? "We're contacting the nearest volunteer." : 'A coordinator will assign a volunteer.');
      return res.type('text/xml').send(twimlMessage(msg));
    }
    return res.type('text/xml').send(twimlMessage('Thanks for the location. Please also describe what help is needed.'));
  }

  if (body.length < 5) {
    return res
      .type('text/xml')
      .send(twimlMessage("Please describe the need in a few words, e.g. 'food needed for 20 people near ward 5'."));
  }

  const { incident, assigned } = await createIncident({
    text: body.slice(0, 2000),
    latitude: lat,
    longitude: lon,
    phone,
    channel: 'whatsapp',
    user: null,
  });
  let reply = `Request #${incident.id} logged: ${incident.type}, urgency ${incident.severity}/10.`;
  if (assigned) {
    reply += " We're contacting the nearest volunteer.";
  } else if (incident.location_approx) {
    reply += ' Share your location so we can send the nearest volunteer.';
  } else {
    reply += ' A coordinator will assign a volunteer.';
  }
  if (incident.severity >= 8) {
    reply += ` ${EMERGENCY_NOTE}`;
  }
  return res.type('text/xml').send(twimlMessage(reply));
});

// Read APIs
app.get('/incidents', ANY_ROLE, (req, res) => {
  const rawLimit = Number.parseInt(String(req.query.limit ?? '500'), 10);
  const limit = Math.max(1, Math.min(Number.isFinite(rawLimit) ? rawLimit : 500, 2000));
  const sorted = [...store.incidents]
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, limit);
  res.json(sorted);
});

app.get('/volunteers', OPERATORS, (_req, res) => {
  const sorted = [...store.volunteers]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(serializeVolunteer);
  res.json(sorted);
});

app.get('/tasks', OPERATORS, (_req, res) => {
  const sorted = [...store.tasks].sort(
    (a, b) => new Date(b.assigned_at).getTime() - new Date(a.assigned_at).getTime()
  );
  res.json(sorted);
});

app.get('/stats', ANY_ROLE, (_req, res) => {
  const total = store.incidents.length;
  const byStatus = {};
  const byChannel = {};
  for (const inc of store.incidents) {
    byStatus[inc.status] = (byStatus[inc.status] || 0) + 1;
    const ch = String(inc.channel || 'web');
    byChannel[ch] = (byChannel[ch] || 0) + 1;
  }
  const resolved = byStatus[IncidentStatus.RESOLVED] || 0;

  const durations = [];
  for (const t of store.tasks) {
    if (t.completed_at && t.assigned_at) {
      const diff = (new Date(t.completed_at).getTime() - new Date(t.assigned_at).getTime()) / 3600000;
      if (diff >= 0) durations.push(diff);
    }
  }
  durations.sort((a, b) => a - b);
  const medianHrs = durations.length ? durations[Math.floor(durations.length / 2)] : null;

  const peopleReached = store.incidents
    .filter((i) => i.status === IncidentStatus.RESOLVED && i.people_known)
    .reduce((sum, i) => sum + (Number(i.people_affected) || 0), 0);

  res.json({
    total_incidents: total,
    by_status: byStatus,
    by_channel: byChannel,
    resolution_rate_pct: total ? Math.round((100 * resolved) / total * 10) / 10 : 0.0,
    completed_tasks: durations.length,
    median_resolution_hours: medianHrs !== null ? Math.round(medianHrs * 100) / 100 : null,
    people_reached_reported: Math.trunc(peopleReached),
  });
});

app.get('/risk-zones', ANY_ROLE, (_req, res) => {
  const bucket = 0.05;
  const zones = new Map();
  for (const inc of store.incidents) {
    if (inc.location_approx) continue;
    const latKey = Math.floor(inc.latitude / bucket) * bucket;
    const lonKey = Math.floor(inc.longitude / bucket) * bucket;
    const key = `${latKey.toFixed(6)},${lonKey.toFixed(6)}`;
    let z = zones.get(key);
    if (!z) {
      z = { latKey, lonKey, count: 0, open: 0, sev: 0 };
      zones.set(key, z);
    }
    z.count += 1;
    z.sev += Number(inc.severity || 0);
    if (!CLOSED_STATUSES.has(inc.status)) z.open += 1;
  }

  const out = [];
  for (const z of zones.values()) {
    const severityIndex = z.sev / z.count;
    out.push({
      latitude: Math.round((z.latKey + bucket / 2) * 10000) / 10000,
      longitude: Math.round((z.lonKey + bucket / 2) * 10000) / 10000,
      risk_score: Math.round((z.open * 2.0 + z.count * 0.5 + severityIndex * 2.0) * 100) / 100,
      incident_count: z.count,
      open_count: z.open,
      severity_index: Math.round(severityIndex * 100) / 100,
    });
  }
  out.sort((a, b) => b.risk_score - a.risk_score);
  res.json(out.slice(0, 12));
});

// Task lifecycle
function closeOpenTasks(incidentId, resolved) {
  for (const task of store.tasks) {
    if (task.incident_id === incidentId && task.completed_at === null) {
      task.completed_at = utcNowIso();
      task.state = resolved ? TaskState.DONE : TaskState.CANCELLED;
    }
  }
}

app.post('/tasks', OPERATORS, (req, res) => {
  const incidentId = Number.parseInt(req.body?.incident_id, 10);
  const volunteerId = Number.parseInt(req.body?.volunteer_id, 10);
  const incident = store.incidents.find((i) => i.id === incidentId);
  if (!incident) return res.status(404).json({ detail: 'Incident not found' });
  if (CLOSED_STATUSES.has(incident.status)) return res.status(409).json({ detail: 'Incident is already closed' });
  const volunteer = store.volunteers.find((v) => v.id === volunteerId);
  if (!volunteer) return res.status(404).json({ detail: 'Volunteer not found' });
  if (!volunteer.is_available) return res.status(409).json({ detail: 'Volunteer is marked unavailable' });

  let dbTask;
  try {
    dbTask = addTaskSafely({
      incident_id: incident.id,
      volunteer_id: volunteer.id,
      state: TaskState.ACCEPTED,
      accepted_at: null,
    });
  } catch {
    return res.status(409).json({ detail: 'Incident or volunteer already has an open task' });
  }
  incident.status = IncidentStatus.ASSIGNED;
  if (volunteer.whatsapp) {
    sendToVolunteer(
      volunteer,
      offerMessage(incident).split('\nReply YES')[0] +
        '\nA coordinator assigned this to you. Reply DONE with a photo when finished, or NO to hand it back.'
    );
  }
  return res.json(dbTask);
});

app.post('/tasks/:taskId/proof', OPERATORS, (req, res) => {
  const taskId = Number.parseInt(req.params.taskId, 10);
  const dbTask = store.tasks.find((t) => t.id === taskId);
  if (!dbTask) return res.status(404).json({ detail: 'Task not found' });
  if (dbTask.completed_at !== null) return res.status(409).json({ detail: 'Task is already completed' });
  const incident = store.incidents.find((i) => i.id === dbTask.incident_id);
  if (!incident) return res.status(404).json({ detail: 'Incident not found' });

  const photoUrl = String(req.body?.photo_url || '');
  const notes = String(req.body?.completion_notes || '');
  if (photoUrl.length < 5 || photoUrl.length > 500 || !/^(https?:\/\/|\/uploads\/)/i.test(photoUrl)) {
    return res.status(422).json({ detail: 'photo_url must be an http(s) URL or an /uploads/ path' });
  }
  if (notes.length < 5 || notes.length > 1000) {
    return res.status(422).json({ detail: 'completion_notes must be 5-1000 characters' });
  }

  let location = '';
  const lat = req.body?.latitude;
  const lon = req.body?.longitude;
  if (typeof lat === 'number' && typeof lon === 'number' && lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180) {
    location = `;lat=${lat.toFixed(5)};lon=${lon.toFixed(5)}`;
  }

  dbTask.state = TaskState.DONE;
  dbTask.completed_at = utcNowIso();
  dbTask.completion_proof_url = `photo=${photoUrl}${location};notes=${notes.slice(0, 180)}`;
  incident.status = IncidentStatus.RESOLVED;

  const volunteer = store.volunteers.find((v) => v.id === dbTask.volunteer_id);
  if (volunteer) {
    volunteer.reliability_score = Math.round(Math.min(1.0, Number(volunteer.reliability_score || 0.8) + 0.01) * 1000) / 1000;
  }
  const reporter = store.reporters.find((r) => r.id === incident.reporter_id);
  if (reporter) {
    reporter.reliability_score = Math.round(Math.min(1.0, Number(reporter.reliability_score || 0.8) + 0.02) * 1000) / 1000;
  }
  return res.json(dbTask);
});

app.post('/uploads', OPERATORS, uploadMiddleware.single('file'), (req, res) => {
  try {
    const name = saveUploadBuffer(req.file?.buffer);
    return res.json({ name, url: `/uploads/${name}` });
  } catch (err) {
    return res.status(422).json({ detail: err.message });
  }
});

app.get('/uploads/:name', OPERATORS, async (req, res) => {
  const name = req.params.name;
  if (!/^[0-9a-f]{32}\.(jpg|png|webp)$/.test(name)) {
    return res.status(404).json({ detail: 'Not found' });
  }
  let found = store.uploads.get(name);
  if (!found) found = await loadUpload(name);
  if (!found) return res.status(404).json({ detail: 'Not found' });
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Type', found.mediaType);
  return res.send(found.buffer);
});

app.patch('/incidents/:incidentId/status', OPERATORS, (req, res) => {
  const incidentId = Number.parseInt(req.params.incidentId, 10);
  const incident = store.incidents.find((i) => i.id === incidentId);
  if (!incident) return res.status(404).json({ detail: 'Incident not found' });

  const nextStatus = req.body?.status;
  if (!Object.values(IncidentStatus).includes(nextStatus)) {
    return res.status(422).json({ detail: 'Invalid incident status' });
  }
  incident.status = nextStatus;
  if (CLOSED_STATUSES.has(nextStatus)) {
    closeOpenTasks(incidentId, nextStatus === IncidentStatus.RESOLVED);
  } else if (nextStatus === IncidentStatus.IN_PROGRESS) {
    for (const task of store.tasks) {
      if (task.incident_id === incidentId && task.completed_at === null && task.state === TaskState.OFFERED) {
        task.state = TaskState.ACCEPTED;
      }
    }
  }
  return res.json(incident);
});

app.patch('/volunteers/:volunteerId/availability', OPERATORS, (req, res) => {
  const volunteerId = Number.parseInt(req.params.volunteerId, 10);
  const volunteer = store.volunteers.find((v) => v.id === volunteerId);
  if (!volunteer) return res.status(404).json({ detail: 'Volunteer not found' });
  const raw = req.query.available ?? req.body?.available;
  volunteer.is_available = raw === true || String(raw).toLowerCase() === 'true';
  return res.json(serializeVolunteer(volunteer));
});

app.put('/volunteers/:volunteerId/whatsapp', OPERATORS, (req, res) => {
  const volunteerId = Number.parseInt(req.params.volunteerId, 10);
  const volunteer = store.volunteers.find((v) => v.id === volunteerId);
  if (!volunteer) return res.status(404).json({ detail: 'Volunteer not found' });

  const raw = req.body?.whatsapp;
  if (!raw || String(raw).trim() === '') {
    volunteer.whatsapp = null;
    volunteer.phone_hash = null;
    return res.json(serializeVolunteer(volunteer));
  }
  let cleaned = String(raw).replace(/[\s\-()]/g, '');
  if (cleaned.startsWith('whatsapp:')) cleaned = cleaned.slice('whatsapp:'.length);
  if (!WHATSAPP_RE.test(cleaned)) {
    return res.status(422).json({ detail: 'use international format, e.g. +919812345678' });
  }
  const digest = pseudonymizePhone(cleaned);
  const clash = store.volunteers.find((v) => v.phone_hash === digest && v.id !== volunteerId);
  if (clash) {
    return res.status(409).json({ detail: 'That number belongs to another volunteer' });
  }
  volunteer.whatsapp = cleaned;
  volunteer.phone_hash = digest;
  return res.json(serializeVolunteer(volunteer));
});

// Called by Cloud Scheduler (or any cron) when the app scales to zero and its own timer cannot run.
app.post('/internal/sweep', (req, res) => {
  const secret = settings.sweepSecret;
  const given = String(req.header('X-Sweep-Secret') || '');
  const a = Buffer.from(given);
  const b = Buffer.from(secret);
  if (!secret || a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return res.status(401).json({ detail: 'Not authorised' });
  }
  expireStaleOffers();
  return res.json({ ok: true });
});

app.post('/tasks/expire-offers', OPERATORS, (_req, res) => {
  res.json({ expired: expireStaleOffers() });
});

app.get('/dispatch/stats', OPERATORS, (_req, res) => {
  const byState = {};
  const waits = [];
  for (const t of store.tasks) {
    byState[t.state] = (byState[t.state] || 0) + 1;
    if (t.accepted_at && t.assigned_at) {
      const mins = (new Date(t.accepted_at).getTime() - new Date(t.assigned_at).getTime()) / 60000;
      if (mins >= 0) waits.push(mins);
    }
  }
  waits.sort((a, b) => a - b);
  const answered = (byState[TaskState.DECLINED] || 0) + (byState[TaskState.EXPIRED] || 0) + waits.length;
  const medianWait = waits.length ? waits[Math.floor(waits.length / 2)] : null;
  res.json({
    by_state: byState,
    offers_answered_or_expired: answered,
    acceptance_rate_pct: answered ? Math.round((100 * waits.length) / answered * 10) / 10 : null,
    median_minutes_to_accept: medianWait !== null ? Math.round(medianWait * 10) / 10 : null,
    volunteers_on_whatsapp: store.volunteers.filter((v) => Boolean(v.whatsapp)).length,
  });
});

app.get('/metrics/summary', OPERATORS, (_req, res) => {
  res.json(metricsSummary(requestRows()));
});

app.get('/metrics/requests.csv', OPERATORS, (_req, res) => {
  const csv = rowsToCsv(requestRows());
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="requests.csv"');
  res.send(csv);
});

app.post('/seed', ADMINS, (_req, res) => {
  const added = seedDemoVolunteers();
  res.json({ message: `Added ${added} demo volunteers`, added });
});

// Load persisted data, seed, and start the background sweeper. Runs before the server listens.
async function bootData() {
  const wanted = (process.env.PERSISTENCE || (settings.isProduction ? 'firestore' : 'off')).toLowerCase();
  if (wanted === 'firestore') {
    const ok = initPersistence({
      projectId: firebaseConfig?.projectId,
      databaseId: firebaseConfig?.firestoreDatabaseId,
      storageBucket: process.env.STORAGE_BUCKET || firebaseConfig?.storageBucket,
    });
    if (!ok) {
      console.error('[SmartResource] FATAL: persistence requested but no Firebase project id found.');
      process.exit(1);
    }
    try {
      const { loaded } = await loadStore();
      console.log(`[SmartResource] Loaded ${loaded} records from Firestore`);
    } catch (err) {
      // Starting empty would reuse ids and overwrite real data, so stop instead.
      console.error('[SmartResource] FATAL: could not load data from Firestore:', err.message);
      process.exit(1);
    }
  } else {
    console.warn('[SmartResource] Persistence is OFF: data is lost on restart.');
  }
  bootstrapStore();
  startFlushLoop();
  if (settings.offerSweepSeconds > 0) {
    setInterval(() => {
      try {
        expireStaleOffers();
      } catch (err) {
        console.error('[SmartResource] Offer sweep error:', err);
      }
    }, settings.offerSweepSeconds * 1000).unref();
  }
}

// Frontend serving (Vite middleware in dev, static dist in prod)
const PORT = Number.parseInt(process.env.PORT || '3000', 10);
const frontendRoot = path.resolve(__dirname, 'frontend');
const distDir = path.resolve(frontendRoot, 'dist');

async function startServer() {
  await bootData();
  if (/^https?:\/\/(127\.0\.0\.1|localhost):8000\/?$/i.test(process.env.VITE_API_BASE_URL || '')) {
    delete process.env.VITE_API_BASE_URL;
  }
  if (process.env.NODE_ENV !== 'production') {
    const reqFromFrontend = createRequire(path.join(frontendRoot, 'package.json'));
    const viteEntry = pathToFileURL(reqFromFrontend.resolve('vite')).href;
    const { createServer: createViteServer } = await import(viteEntry);
    const vite = await createViteServer({
      root: frontendRoot,
      configFile: path.resolve(frontendRoot, 'vite.config.js'),
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const httpServer = app.listen(PORT, '0.0.0.0', () => {
    console.log(`[SmartResource] Server running on http://0.0.0.0:${PORT}`);
  });
  attachLiveVoiceWss(httpServer, { verifyToken: verifyWsToken });

  // Graceful shutdown: stop accepting connections, let in-flight requests finish, then exit.
  let shuttingDown = false;
  const shutdown = (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[SmartResource] ${signal} received, shutting down`);
    httpServer.close(() => {
      stopAndFlush().finally(() => process.exit(0));
    });
    httpServer.closeIdleConnections?.();
    setTimeout(() => process.exit(1), 15_000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

startServer().catch((err) => {
  console.error('[SmartResource] Failed to start server:', err);
  process.exit(1);
});
