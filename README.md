# Smart Resource Allocation

[![CI](https://github.com/Laukikrathod2007/Smart_Resource_Allocation/actions/workflows/ci.yml/badge.svg)](https://github.com/Laukikrathod2007/Smart_Resource_Allocation/actions/workflows/ci.yml)

NGO coordinators get help requests as scattered WhatsApp messages in mixed languages, and then phone volunteers one by one. This app:
1. turns each message into a structured need (category, urgency, people affected) and ranks it
2. offers it **over WhatsApp** to the best-matched free volunteer
3. lets that volunteer reply YES, NO, or DONE with a photo
4. moves the offer to the next volunteer when nobody answers

**See it work in 10 seconds, no accounts needed:** `cd backend; python scripts/demo.py`, then open [docs/demo_transcript.md](docs/demo_transcript.md).

Status: working, tested prototype. It has no real users yet, and the [pilot plan](docs/PILOT.md) is how that will be measured. For reviewers: [case study and skills](docs/CASE_STUDY.md) · [known limits](#known-limits)

> This is a volunteer coordination tool, not an emergency service. Urgent WhatsApp reports are told to call 112.

## Quick start (Windows, Python 3.11, Node 22)
```powershell
cd backend; python -m venv venv; .\venv\Scripts\pip install -r requirements-dev.txt
copy .env.example .env      # then set JWT_SECRET, BOOTSTRAP_ADMIN_EMAIL, BOOTSTRAP_ADMIN_PASSWORD
.\venv\Scripts\python -m uvicorn main:app --port 8000
cd ..\frontend; copy .env.example .env; npm ci
npm run dev                 # open http://localhost:5173 and sign in with the bootstrap admin
```
Check it's running: `curl http://localhost:8000/health`. API docs are at `http://localhost:8000/docs`.

## Results
There are two hand-labelled sets. The **dev** set has 60 messages (36 English, 14 Hinglish, 7 Hindi, 3 Marathi) and is used for tuning. The **holdout** set has 25 messages (15 English, 6 Hinglish, 3 Hindi, 1 Marathi) and is not used for choosing keywords. Reproduce with `python eval/score.py --set holdout.jsonl` from `backend/`. The rules are in [backend/eval/README.md](backend/eval/README.md).

| System | Set | Category accuracy | Urgent precision | Urgent recall | Urgent F1 | People-count accuracy |
|---|---|---|---|---|---|---|
| Baseline (always the most common category) | holdout | 0.24 | 0.0 | 0.0 | 0.0 | 0.28 |
| Keyword heuristic v1 | holdout | 0.28 | 1.0 | 0.5 | 0.67 | 0.56 |
| **Keyword heuristic v2 (current)** | **holdout** | **0.40** | 1.0 | 0.5 | 0.67 | 0.56 |
| Keyword heuristic v2 | dev (tuned on) | 0.967 | 1.0 | 0.74 | 0.85 | 0.68 |
| Gemini | both | not measured. On 2026-11-27 all calls returned HTTP 429 (quota exhausted). Run `--with-llm` | | | | |

Independent labels: a guide, a blind relabelling sheet, an import validator and an agreement tool (Cohen's kappa) are ready in [backend/eval/](backend/eval/README.md). They are waiting for a second labeller, and the results aren't in yet.

What the numbers mean: the heuristic reaches 0.97 on messages it was tuned on and 0.40 on new wording. A keyword list doesn't generalise, so it's a fallback for outages, not the main extractor. The main claim depends on a Gemini score on the holdout, which hasn't been run yet. One person wrote and labelled both sets.

Heuristic latency is p95 under 0.5 ms per message.

Pipeline overhead: `POST /report` measured over 200 in-process requests, on the heuristic path with SQLite, gives p50 11.6 ms and p95 16.0 ms (`python scripts/bench.py`). This excludes network time and LLM time. Each LLM call is capped at 6 s.

Cost per request: $0 on the heuristic path. The Gemini cost was not measured.

## What it does
- **Volunteer loop over WhatsApp**:
  - The best-matched volunteer gets the request on WhatsApp and replies YES or NO.
  - NO, or no reply within 15 minutes, passes it to the next best volunteer. Nobody is asked twice.
  - The volunteer closes the task by replying DONE with a photo.
  - `GET /dispatch/stats` reports acceptance rate and median time to accept, counted from task records.
  - Messages are only logged unless `NOTIFY_MODE=twilio`.
- **Location follow-up**: if a WhatsApp report has no location, the reporter is asked to share one. Their shared location is attached to the open request, which is then dispatched.
- **Intake**: a Twilio WhatsApp webhook (signature-verified), a coordinator web form and in-app chat, and a server-to-server chatbot endpoint.
- **Extraction**: Gemini first, then an OpenAI-compatible API, then a keyword heuristic that handles English, Hinglish and Devanagari keywords. If the message doesn't say how many people are affected, the count is stored as unknown. Nothing is guessed.
- **Priority**: a 1-100 score from severity plus log(people). The formula is in `logic/scoring.py`.
- **Matching**: ranks free volunteers within 50 km by skill (50%), distance (35%) and reliability (15%). A database index guarantees a volunteer never has two open tasks.
- **Roles**: Admin creates accounts. Coordinators handle intake and assignment. Viewers see needs and hotspots but not volunteer locations.
- **Dashboards**: every number is counted from stored records (`GET /stats`).
- **Hotspots**: past needs grouped on a grid of about 5 km. This describes what happened. It does not forecast.

## Tests
`cd backend; .\venv\Scripts\python -m pytest -q` runs 78 tests. They pass on SQLite and on PostgreSQL 16. They cover:
- the WhatsApp volunteer loop: YES, NO, timeout, DONE with photo, nobody asked twice, and location sent after the report
- the labelling tools and the eval accuracy floors
- auth and roles, intake, matching and double-booking
- the Twilio signature check and rate limits
- AI outage, junk response and quota fallbacks, and the circuit breaker
- photo upload validation (type sniffing, size, path traversal)
- request IDs

To run on PostgreSQL, set `TEST_DATABASE_URL=postgresql+psycopg2://...`.

CI (`.github/workflows/ci.yml`) runs on every push. It runs the tests on SQLite and on a Postgres service container, the eval, and the frontend lint and build.

## Run with Docker (PostgreSQL)
`docker compose up --build`. The API comes up on `http://localhost:8000`, or set `API_PORT=8010` if 8000 is taken. Verified locally on 2026-11-27: `/health` ok, admin login ok, and a report was created and auto-assigned on Postgres.

## Known limits
- No real users or pilot yet. Every number above comes from test data.
- The eval set is small (60 messages) and self-labelled. Marathi has only 3 examples.
- The WhatsApp volunteer loop has only been tested against simulated Twilio webhooks. It has never been tried with a real phone. Real sending also needs a Twilio account, and an approved template for volunteers outside WhatsApp's 24-hour window.
- Volunteers without WhatsApp still depend on a coordinator, who uploads the proof photo for them.
- Photos go on local disk, so on Render they need a persistent disk or object storage.
- On the Render free tier the service sleeps, which stops the offer-expiry check. Call `POST /tasks/expire-offers` from a cron job there.
- Reports without a location fall back to a default map centre, are marked approximate, and are not auto-assigned.
- The rate limiter and polling are single-process. There are no websockets.
- SQLite by default for local use. PostgreSQL is tested in CI and in Docker.
- There are no migrations framework, only additive column upgrades (see `DECISIONS.md`).

## Real failures found and fixed
Case 1: "food needed near ward 5". Expected an unknown people count, got 5. Cause: the regex took any number. Fix: a number must be followed by a people word. Test: `test_ward_number_is_not_people`.

Case 2: a message with no count. Expected the same output every time, got a random 10 to 50. Cause: `random.randint` in the fallback. Fix: store the count as unknown. Test: `test_no_count_is_deterministic`.

Case 3: nine reports arrive with seven free volunteers. Expected seven unique assignments. Risk: a read-then-write race could double-book. Fix: a unique partial index plus retrying the next candidate. Test: `test_volunteer_never_double_booked`.

Case 4: the startup seed and `/seed` both inserted volunteers. Expected 7, the local DB had 12, with 5 duplicate names. Fix: idempotent seeding. Test: `test_seed_is_idempotent`.

Case 5: 17 of 30 local incidents shared one hardcoded phone number, and 3 more had a malformed 13-digit number that the validator accepted. Fix: the frontend no longer sends a phone number, numbers are validated as 8 to 15 digits, and they're stored as hashes. Test: `test_phone_is_not_stored_in_plaintext`.

Case 6: Gemini down or returning prose. Expected the request to still succeed. Fix: catch the error, time out after 6 s, and fall back to the heuristic. Tests: `test_ai_provider_down_falls_back`, `test_ai_returns_junk_falls_back`.

Case 7: on 2026-11-27, during the Gemini eval run, every call came back `429 RESOURCE_EXHAUSTED` and the free-tier quota was used up. In the app, requests still succeeded through the heuristic. The eval showed a misleading 0.0. Fix: the eval now counts provider errors and warns when a score isn't a real measurement. A circuit breaker also skips Gemini for 60 s after a 429, a 5xx or a timeout, so only the first request in a quota outage pays for the failed call. Tests: `test_quota_error_trips_breaker`, `test_bad_json_does_not_trip_breaker`.

Case 8, eval leakage: after tuning the heuristic, holdout accuracy jumped from 0.28 to 0.92. A check showed about 35 of the new keywords appear only in holdout messages, which means they were picked by looking at holdout errors. Fix: those words were removed. The honest holdout score is 0.40. The check is in `backend/eval/README.md`, along with a rule that a holdout is spent once you've read its misses.

Still open on the holdout: "fainted", "unconscious", "nothing to eat", "swept away", "rabies" and "saans" (breath) all fall to `general`. The heuristic only knows the words it was given, and closing that gap is the LLM's job.

## Docs
[ARCHITECTURE.md](ARCHITECTURE.md) · [DECISIONS.md](DECISIONS.md) · [RUNBOOK.md](RUNBOOK.md) · [SECURITY.md](SECURITY.md)

## Deploy
See [RUNBOOK.md](RUNBOOK.md). Use PostgreSQL on Render, because its disk is wiped on every deploy.
