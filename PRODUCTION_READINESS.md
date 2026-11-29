# Production readiness report

Audit date: 2026-11-29. Based on reading `server.js`, `server/*.js`, `firestore.rules`, CI and deploy files, plus running `npm install`, `npm run build`, `npm run lint` and `npm audit`.

Results of the checks that were run: build passes, lint passes, `npm audit --omit=dev` reports 4 high severity issues. No server tests were run because none exist.

Items marked **(not verified)** were inferred from code search and need a quick manual check.

## P0: fix before any real user touches it

| # | Problem | Evidence | Fix |
|---|---|---|---|
| 1 | **FIXED (write-behind to Firestore, photos to Cloud Storage; needs the Cloud Run service account to have Firestore and Storage access; flush runs every 2 s and on shutdown, so a hard crash can lose up to 2 s). All server data is lost on every restart.** Users, volunteers, incidents, tasks and uploads live in a JavaScript object in memory. | `server/store.js`: "In-memory data store (persists for lifetime of container)" | Persist to Firestore (or Postgres) through one data-access layer. Uploads go to Cloud Storage. |
| 2 | **FIXED. Known default admin login.** If `BOOTSTRAP_ADMIN_*` is unset, the server creates `coordinator@demo.local` with password `Demo-Pass-123`. That password is 13 characters and not the blocked `Admin@12345`, so the guard does not stop it. | `server/config.js` lines for `bootstrapAdmin*`; `server/store.js` `bootstrapStore()` | Remove the defaults. Create no admin unless both env vars are set. Fail startup in production if they are missing. |
| 3 | **FIXED. Secrets are silently regenerated.** A missing or short `JWT_SECRET` creates a random one at boot, so every login breaks on restart and across instances. `PHONE_HASH_SECRET` falls back to it, so reporter hashes change too. | `server/config.js` | In production, refuse to start unless `JWT_SECRET` and `PHONE_HASH_SECRET` are set and at least 32 characters. |
| 4 | **FIXED. Deploy files do not match the app.** `render.yaml`, `docker-compose.yml`, `RUNBOOK.md`, `ARCHITECTURE.md`, `.env.example` all describe the old Python/FastAPI/PostgreSQL stack. A deploy from them fails. There is no Dockerfile. | Repo root | Add a Node 22 `Dockerfile` and `.dockerignore`. Rewrite the deploy config and docs for Node and Firebase. |
| 5 | **FIXED. CI tests the wrong app.** `.github/workflows/ci.yml` runs pytest, `scripts/demo.py` and `eval/score.py` in `backend/`, which no longer exists. The frontend job caches `frontend/package-lock.json` **(not verified that this file exists; the root uses `bun.lock`)**. CI is red on every push. | `.github/workflows/ci.yml` | Replace with jobs for `npm ci`, lint, build, Firestore rules tests and server tests. |
| 6 | **PARTLY FIXED (server.js now uses ROOT_ADMIN_EMAIL; firestore.rules still has the email). Hardcoded admin email.** `firestore.rules` grants top-level admin to `jamesckear226@gmail.com`. | `firestore.rules`, `isAdminEmail()` | Confirm this is your intended account. Better: use custom claims or only the `admins` collection, and remove the email from source. |
| 7 | **Two parallel data models.** The server uses its own in-memory store and its own JWT login. The frontend also talks to Firestore directly under the security rules. The two do not share data. **(not verified how much of the UI uses each path)** | `server/store.js` vs `frontend/src/lib/firebase.js` and `firestore.rules` | Choose one source of truth. Recommended: Firestore, with the server using Firebase Admin for dispatch logic. |

## P1: fix before launch

| # | Problem | Evidence | Fix |
|---|---|---|---|
| 8 | 4 high severity dependency vulnerabilities in the `firebase` and `@firebase/firestore` chain. | `npm audit --omit=dev` | Run `npm audit`, upgrade `firebase`, rebuild and retest. Add Dependabot. |
| 9 | PARTLY FIXED (trust proxy set; limiter still per process). Rate limiter and AI circuit breaker are per process, and `trust proxy` is not set. Behind a load balancer every client appears to share one IP, or the client IP can be spoofed. **(not verified: no `trust proxy` found by search)** | `server.js` `rateBuckets`; `server/ai.js` `openUntil` | Set `app.set('trust proxy', 1)`. Move limits to Redis or Firestore before running more than one instance. |
| 10 | FIXED (helmet on; CSP opt-in via CSP_ENABLED). No security headers. No CSP, HSTS, `X-Frame-Options` or `Referrer-Policy` found. | Search of `server.js` | Add `helmet` and a CSP that allows Maps, Firebase and Gemini. |
| 11 | `setInterval` offer-expiry job runs in every instance. With more than one, offers can expire or be re-sent twice. WebSocket voice sessions also need sticky routing. | `server.js` line ~829; `server/gemini.js` | Run one instance for now. Later move expiry to Cloud Scheduler calling a protected endpoint. |
| 12 | FIXED. No graceful shutdown. No `SIGTERM` handler found, so deploys cut live requests and WebSockets. **(not verified)** | `server.js` | Close the HTTP server and WebSockets on `SIGTERM`. |
| 13 | PARTLY FIXED (4 persistence tests; no auth/webhook/upload tests yet). No server tests at all. `SECURITY.md` cites `backend/tests/test_api.py`, which no longer exists, so its "each control has a test" claim is false. | Repo | Add tests for auth, role checks, webhook signature, upload validation, matching and double-booking. Fix or rewrite `SECURITY.md`. |
| 14 | Frontend bundle is one 1.9 MB file (541 KB gzip). Three.js, Leaflet and Framer Motion all load on first visit. | `npm run build` output | Split by route with `React.lazy`, and load the 3D and map code only where used. |
| 15 | Firebase web `apiKey` is committed. This is normal, but only safe with protections on. | `firebase-applet-config.json` | Restrict the key by referrer and API in Google Cloud. Turn on App Check. Fill `recaptchaSiteKey`. |
| 16 | FIXED. `.env.example` has every variable empty and lists old Python and Vite variables. No guidance on which are required. | `.env.example` | Regenerate from the variables the server reads, with comments and safe placeholders. |

## P2: quality and polish

| # | Problem | Fix |
|---|---|---|
| 17 | About 13 MB of images and a WhatsApp `.mp4` committed under `public/` and `frontend/public/`, and the same logo exists in both. | Keep one copy. Compress or host the video elsewhere. |
| 18 | `docs/CASE_STUDY.md`, `docs/PILOT.md`, `docs/RESUME.md`, `docs/demo_transcript.md` and `DECISIONS.md` describe the old backend and its accuracy numbers. | Update or archive them. Do not publish accuracy claims for the new stack until they are measured. |
| 19 | The eval data in `backend/eval/` has no runnable scorer now. | Port `score` to Node, or move the data to `eval/` with a script. |
| 20 | `LICENSE` names "HackIndia" as the copyright holder. | Put the correct owner. |
| 21 | No structured logging, error reporting, uptime check or alerting. | JSON logs with request IDs, Sentry or Cloud Error Reporting, and an uptime check on `/health`. |
| 22 | No backup, retention or deletion policy for personal data in reports. | Scheduled Firestore export, a retention rule, and a delete endpoint. |
| 23 | `/health` exposes the AI provider and version. Low risk, but no readiness vs liveness split. | Return minimal data publicly, and add a readiness check for dependencies. |
| 24 | Accessibility and mobile checks are not documented. | Run Lighthouse and a keyboard pass on the main flows. |

## Suggested order

1. P0 items 2 and 3 (small, high risk). Item 6 (decision).
2. P0 item 1 and 7 (the data layer). This is the biggest piece of work.
3. P0 items 4 and 5 (Dockerfile, deploy config, CI), so every later change is tested.
4. P1 items 8 to 13.
5. Deploy to a staging Cloud Run service with one instance, then run a small pilot.
6. P1 items 14 to 16, then P2.
