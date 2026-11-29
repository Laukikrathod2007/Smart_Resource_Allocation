# Runbook

## Deploy
The app is one Node 22 process serving the API, WebSockets and the built frontend. Run **one instance only** until in-memory state is moved to a shared store (see `PRODUCTION_READINESS.md`).

**Docker (any host, including Cloud Run):**
```bash
docker build -t smartresource .
docker run -p 3000:3000 --env-file .env smartresource
```
**Cloud Run:** `gcloud run deploy smartresource --source . --max-instances 1 --session-affinity --set-env-vars NODE_ENV=production` then set the secrets from `.env.example` in Secret Manager.

**Render:** New, Blueprint, pick this repo (`render.yaml`). Use a paid plan, because the free tier sleeps and breaks offer timeouts.

## Required in production
The server refuses to start without these:
- `JWT_SECRET`, 32+ characters
- `PHONE_HASH_SECRET`, 32+ characters

Also set `CORS_ORIGINS`, `ROOT_ADMIN_EMAIL` (the Firebase account that becomes admin), `GEMINI_API_KEY`, and the `TWILIO_*` values for WhatsApp. Full list: `.env.example`.

## Check health
`curl https://<host>/health` returns `{"status":"ok", ...}`.

## If something breaks
| Symptom | Check |
|---|---|
| Container exits at start with `FATAL` | A required secret is missing or shorter than 32 characters. |
| Everyone is logged out after a deploy | `JWT_SECRET` changed, or the data store was reset (it is in memory today). |
| `ai_provider` shows `heuristic` | `GEMINI_API_KEY` is not set. The app still works with lower accuracy. |
| WhatsApp webhook rejected | `TWILIO_WEBHOOK_URL` differs from the URL in the Twilio console, or the auth token is wrong. |
| All users share one rate limit | `TRUST_PROXY_HOPS` does not match the number of proxies in front of the app. |
| Map is blank | `VITE_GOOGLE_MAPS_API_KEY` missing or its referrer restriction excludes your domain. |

## Rollback
Redeploy the previous image or revision (Cloud Run: Revisions, route traffic. Render: Deploys, Rollback).

## Data
In production the app loads users, volunteers, incidents and tasks from Firestore (collections prefixed `srv_`) at start, saves changes every 2 seconds, and saves again on shutdown. Proof photos go to Cloud Storage under `uploads/`. The service account running the app needs Cloud Datastore User and Storage Object Admin on the bucket. A hard crash can lose up to 2 seconds of changes. Run one instance only: two would overwrite each other. The `srv_` collections are closed to browsers by `firestore.rules` and only the server (Admin SDK) can use them.

If the server exits at start with `could not load data from Firestore`, fix credentials or permissions. It refuses to start empty so it cannot overwrite real data.
