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

## Volunteer WhatsApp loop
1. Volunteers page: click **Add WhatsApp** for a volunteer and enter `+91...`. The number is never shown again, and the API returns only `has_whatsapp`.
2. Messages: with `NOTIFY_MODE=log` (the default), offers are only logged (`notify volunteer=<id> mode=log`). To really send:
   - Set `NOTIFY_MODE=twilio`, plus `TWILIO_ACCOUNT_SID` and `TWILIO_WHATSAPP_FROM`.
   - In the sandbox, each volunteer must first send your join code to the sandbox number.
   - Twilio only delivers free-form text within 24 hours of the volunteer's last message. To message volunteers who haven't written recently, create an approved WhatsApp template.
3. The flow:
   - A volunteer with WhatsApp gets an offer and replies YES or NO.
   - NO, or no reply within `OFFER_TIMEOUT_MINUTES`, sends it to the next best volunteer. Nobody is asked twice for the same request.
   - When nobody is left, the request goes back to the coordinator queue.
   - After accepting, the volunteer replies DONE with a photo to close it.
   - A volunteer without WhatsApp is assigned directly, with the coordinator handling them as before.
4. Check it: `GET /dispatch/stats` shows offers by state, the acceptance rate and the median minutes to accept. To run the expiry check immediately, call `POST /tasks/expire-offers`.
5. Reporter location: if a report has no location, the reply asks for one. When the reporter shares a WhatsApp location, it's attached to their latest open request and a volunteer is contacted.

| Symptom | Likely cause |
|---|---|
| Logs show `twilio send failed: HTTP 63016` or 4xx | Outside the 24 h window, so a template is needed. Or the volunteer never joined the sandbox |
| Volunteer replies but nothing happens | Their number on the Volunteers page differs from the number they're messaging from |
| Offers never expire | `OFFER_SWEEP_SECONDS=0`, or the process sleeps (Render free tier). Call `POST /tasks/expire-offers` from a cron job |

## Data tasks
- Back up SQLite: copy `backend/smart_resource.db` while the server is stopped.
- Remove plaintext phone numbers left by versions before 1.1: `python scripts/pseudonymize_reporters.py smart_resource.db`. It backs up first and asks for confirmation.
- Check that the upgrade works on a DB without touching it: `python scripts/check_upgrade.py smart_resource.db`.
