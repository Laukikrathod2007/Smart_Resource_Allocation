import crypto from 'node:crypto';
import 'dotenv/config';

const INSECURE_DEFAULTS = new Set([
  '',
  'change-this-in-production',
  'change-this-secret-before-production',
  'your_jwt_secret',
]);

export const DEFAULT_ADMIN_PASSWORD = 'Admin@12345';

function readBool(name, fallback) {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  return ['1', 'true', 'yes'].includes(raw.trim().toLowerCase());
}

function readInt(name, fallback) {
  const parsed = Number.parseInt(process.env[name] ?? '', 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function readFloat(name, fallback) {
  const parsed = Number.parseFloat(process.env[name] ?? '');
  return Number.isFinite(parsed) ? parsed : fallback;
}

const isProduction = process.env.NODE_ENV === 'production';

let jwtSecret = (process.env.JWT_SECRET || '').trim();
if (INSECURE_DEFAULTS.has(jwtSecret) || jwtSecret.length < 32) {
  if (isProduction) {
    console.error('[SmartResource] FATAL: JWT_SECRET must be set to a random value of 32+ characters in production.');
    process.exit(1);
  }
  jwtSecret = crypto.randomBytes(48).toString('hex');
  console.warn('[SmartResource] JWT_SECRET not configured; generated ephemeral runtime secret (dev only).');
}

const phoneHashSecret = (process.env.PHONE_HASH_SECRET || '').trim();
if (isProduction && phoneHashSecret.length < 32) {
  console.error('[SmartResource] FATAL: PHONE_HASH_SECRET must be set to 32+ characters in production.');
  process.exit(1);
}

const VALID_ROLES = new Set(['admin', 'operator', 'viewer']);
const configuredRole = (process.env.FIREBASE_DEFAULT_ROLE || '').trim().toLowerCase();
const firebaseDefaultRole = VALID_ROLES.has(configuredRole) && configuredRole !== 'admin'
  ? configuredRole
  : (isProduction ? 'viewer' : 'operator');

const rawCors = process.env.CORS_ORIGINS || 'http://localhost:3000,http://127.0.0.1:3000';

export const settings = {
  jwtSecret,
  jwtAlgorithm: (process.env.JWT_ALGORITHM || 'HS256').trim() || 'HS256',
  accessTokenMinutes: readInt('ACCESS_TOKEN_EXPIRE_MINUTES', 30),
  isProduction,
  phoneHashSecret: phoneHashSecret || jwtSecret,
  sweepSecret: (process.env.SWEEP_SECRET || '').trim(),
  rootAdminEmail: (process.env.ROOT_ADMIN_EMAIL || '').trim().toLowerCase(),
  firebaseDefaultRole,
  corsOrigins: rawCors.split(',').map((o) => o.trim()).filter(Boolean),
  allowSelfRegistration: readBool('ALLOW_SELF_REGISTRATION', false),
  seedDemoData: readBool('SEED_DEMO_DATA', !isProduction),
  // No built-in admin account: both values must be provided by the operator.
  bootstrapAdminEmail: (process.env.BOOTSTRAP_ADMIN_EMAIL || '').trim().toLowerCase(),
  bootstrapAdminPassword: process.env.BOOTSTRAP_ADMIN_PASSWORD || '',
  bootstrapAdminName: process.env.BOOTSTRAP_ADMIN_NAME || 'Platform Admin',
  chatbotSecret: (process.env.CHATBOT_WEBHOOK_SECRET || '').trim(),
  twilioAuthToken: (process.env.TWILIO_AUTH_TOKEN || '').trim(),
  twilioEnforceSignature: readBool('TWILIO_ENFORCE_SIGNATURE', true),
  twilioAllowUnverified: readBool('TWILIO_ALLOW_UNVERIFIED_ON_FAILURE', false),
  twilioWebhookUrl: (process.env.TWILIO_WEBHOOK_URL || '').trim(),
  notifyMode: (process.env.NOTIFY_MODE || 'log').trim().toLowerCase(),
  twilioAccountSid: (process.env.TWILIO_ACCOUNT_SID || '').trim(),
  twilioWhatsappFrom: (process.env.TWILIO_WHATSAPP_FROM || '').trim(),
  offerTimeoutMinutes: readInt('OFFER_TIMEOUT_MINUTES', 15),
  offerSweepSeconds: readInt('OFFER_SWEEP_SECONDS', 60),
  rateLimitPerMinute: readInt('RATE_LIMIT_PER_MINUTE', 20),
  defaultLatitude: readFloat('DEFAULT_LATITUDE', 19.076),
  defaultLongitude: readFloat('DEFAULT_LONGITUDE', 72.8777),
};
