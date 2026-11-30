import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { after, before, test } from 'node:test';

const PORT = 3990 + Math.floor(Math.random() * 8);
const BASE = `http://127.0.0.1:${PORT}`;
let child;

async function waitForHealth() {
  for (let i = 0; i < 40; i += 1) {
    try {
      const res = await fetch(`${BASE}/health`);
      if (res.ok) return;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('server did not start');
}

before(async () => {
  child = spawn(process.execPath, ['server.js'], {
    env: {
      ...process.env,
      NODE_ENV: 'production',
      PERSISTENCE: 'off',
      PORT: String(PORT),
      JWT_SECRET: 'j'.repeat(48),
      PHONE_HASH_SECRET: 'p'.repeat(48),
      BOOTSTRAP_ADMIN_EMAIL: '',
      BOOTSTRAP_ADMIN_PASSWORD: '',
      CHATBOT_WEBHOOK_SECRET: '',
      RATE_LIMIT_PER_MINUTE: '5',
      SWEEP_SECRET: 's'.repeat(32),
    },
    stdio: 'ignore',
  });
  await waitForHealth();
});

after(() => child?.kill());

const post = (path, body, headers = {}) =>
  fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });

test('health reports ok and sends security headers', async () => {
  const res = await fetch(`${BASE}/health`);
  assert.equal(res.status, 200);
  assert.equal((await res.json()).status, 'ok');
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.ok(res.headers.get('strict-transport-security'));
  assert.equal(res.headers.get('x-powered-by'), null);
});

test('no built-in admin account exists', async () => {
  const res = await post('/auth/login', { email: 'coordinator@demo.local', password: 'Demo-Pass-123' });
  assert.ok([401, 422].includes(res.status));
});

test('protected routes require a token', async () => {
  for (const path of ['/incidents', '/volunteers', '/tasks', '/stats', '/metrics/summary']) {
    const res = await fetch(`${BASE}${path}`);
    assert.equal(res.status, 401, path);
  }
});

test('a forged token is rejected', async () => {
  const res = await fetch(`${BASE}/volunteers`, { headers: { Authorization: 'Bearer not.a.token' } });
  assert.equal(res.status, 401);
});

test('uploads require authentication', async () => {
  const res = await fetch(`${BASE}/uploads`, { method: 'POST' });
  assert.equal(res.status, 401);
});

test('upload path traversal is not served', async () => {
  const res = await fetch(`${BASE}/uploads/..%2f..%2fserver.js`);
  assert.ok([401, 404].includes(res.status));
});

test('chatbot endpoint is disabled without a secret', async () => {
  const res = await post('/chatbot/report', { text: 'need water at the school' });
  assert.ok([401, 403, 503].includes(res.status));
});

test('whatsapp webhook rejects an unsigned request', async () => {
  const res = await fetch(`${BASE}/whatsapp/webhook`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'From=whatsapp%3A%2B911234567890&Body=help',
  });
  assert.ok([401, 403].includes(res.status));
});

test('self registration is closed by default', async () => {
  const res = await post('/auth/register', { email: 'x@example.org', password: 'Str0ng-Password-1' });
  assert.ok([401, 403].includes(res.status));
});

test('login is rate limited', async () => {
  let limited = false;
  for (let i = 0; i < 12; i += 1) {
    const res = await post('/auth/login', { email: 'a@example.org', password: 'wrong-password' });
    if (res.status === 429) limited = true;
  }
  assert.ok(limited);
});

test('internal sweep endpoint needs the shared secret', async () => {
  const none = await post('/internal/sweep', {});
  assert.equal(none.status, 401);
  const wrong = await post('/internal/sweep', {}, { 'X-Sweep-Secret': 'x'.repeat(32) });
  assert.equal(wrong.status, 401);
  const ok = await post('/internal/sweep', {}, { 'X-Sweep-Secret': 's'.repeat(32) });
  assert.equal(ok.status, 200);
});
