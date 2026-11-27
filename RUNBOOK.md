# Runbook

## Deploy (Render)
Easiest path: in the Render dashboard, go to New, then Blueprint, and pick this repo. `render.yaml` creates the Postgres database, the API (with `/health` as its health check) and the static frontend. It generates `JWT_SECRET` and prompts for the other secrets. After the first deploy, set `CORS_ORIGINS` on the API to the frontend URL, and `VITE_API_BASE_URL` on the frontend to the API URL. Then redeploy the frontend.

Manual setup instead. Backend web service, root `backend`:
- Build: `pip install -r requirements.txt`
- Start: `uvicorn main:app --host 0.0.0.0 --port $PORT --proxy-headers`
- Env: everything in `backend/.env.example`. Set `JWT_SECRET`, `BOOTSTRAP_ADMIN_*`, `CORS_ORIGINS=<frontend URL>`, `TWILIO_ALLOW_UNVERIFIED_ON_FAILURE=false`.
- Use a Render PostgreSQL `DATABASE_URL`. SQLite on Render is wiped on every deploy.

Frontend static site, root `frontend`: build `npm ci && npm run build`, publish `dist`, env `VITE_API_BASE_URL=<backend URL>`.

## Check health
`curl https://<backend>/health`
Expected: `{"status":"ok","database":"ok","ai_provider":"gemini","version":"1.1.0"}`
- HTTP 503 with `"database":"down"`: the DB is unreachable. Check `DATABASE_URL` and the Postgres instance status.
- `ai_provider` says `heuristic (gemini key missing)`: `GEMINI_API_KEY` is not set. The app still works, with lower accuracy (see README results).

## If errors rise
1. Render logs. Every request logs `rid=<id> method=... path=... status=... ms=...`. The same `rid` comes back in the `X-Request-ID` response header, so a user can quote it in a bug report. For p50, p95 and p99 per endpoint, save the logs to a file and run `python scripts/latency_from_logs.py app.log`. Every incident also logs `incident created id=... channel=... ai_source=... extract_ms=... assigned=...`.
2. Many `ai_source=heuristic` while a key is set means the LLM is failing. Look for `gemini extraction failed: <ErrorType>`.
3. `rejected whatsapp webhook: bad signature` means `TWILIO_WEBHOOK_URL` differs from the URL set in the Twilio console, or the auth token is wrong.
4. HTTP 429 on login: the rate limit was hit (`RATE_LIMIT_PER_MINUTE`). Expected under a brute-force attempt.

## If a dependency is down
| Dependency | System behaviour | Your action |
|---|---|---|
| Gemini / OpenAI | Each call times out after 6 s, then the keyword heuristic is used. After a 429, a 5xx or a timeout, the provider is skipped for 60 s (`AI_BREAKER_COOLDOWN_SECONDS`). Requests still succeed. | Logs say `gemini extraction failed (HTTP 429); skipping it for 60s`. A 429 means the quota is used up: check https://ai.dev/rate-limit or enable billing. |
| Database | `/health` returns 503; API calls return 500. | Restore the DB, then redeploy. |
| Twilio | No WhatsApp intake. The web form still works. | Check the Twilio console and webhook URL. |

## Rollback
Render dashboard, Deploys, pick the previous deploy, "Rollback". Or locally: `git revert <sha>` and push.
Schema changes are additive only, so older code runs on a newer DB (it ignores the extra columns).

## Data tasks
- Back up SQLite: copy `backend/smart_resource.db` while the server is stopped.
- Remove plaintext phone numbers left by versions before 1.1: `python scripts/pseudonymize_reporters.py smart_resource.db`. It backs up first and asks for confirmation.
- Check that the upgrade works on a DB without touching it: `python scripts/check_upgrade.py smart_resource.db`.
