# Smart Resource Allocation

NGO coordinators get community requests from WhatsApp, phone calls and field notes, and the requests are scattered and unstructured. This app turns each message into a structured need (category, urgency, people affected), ranks it, and assigns the nearest free volunteer with the right skill.

Status: working prototype. It has no production users yet. See [Known limits](#known-limits).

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
Extraction accuracy on 60 hand-labelled messages: 36 English, 14 Hinglish, 7 Hindi in Devanagari, 3 Romanized Marathi. Reproduce with `python eval/score.py` from `backend/`.

| System | Category accuracy | Urgent precision | Urgent recall | Urgent F1 | People-count accuracy | p95 latency |
|---|---|---|---|---|---|---|
| Baseline (always the most common category) | 0.267 | 0.0 | 0.0 | 0.0 | 0.400 | ~0 ms |
| Keyword heuristic (offline fallback) | **0.733** | 1.0 | 0.6 | 0.75 | **0.683** | 0.45 ms |
| Gemini | not measured. On 2026-11-27 all 60 calls returned HTTP 429 (quota exhausted). Re-run with `python eval/score.py --with-llm` | | | | | |

Caveat: I labelled the set myself while writing the heuristic, so the heuristic score is optimistic. A blind set labelled by someone else is the next step.

Pipeline overhead: `POST /report` measured over 200 in-process requests, on the heuristic path with SQLite, gives p50 11.6 ms and p95 16.0 ms (`python scripts/bench.py`). This excludes network time and LLM time. Each LLM call is capped at 6 s.

Cost per request: $0 on the heuristic path. The Gemini cost was not measured.

## What it does
- **Intake**: a Twilio WhatsApp webhook (signature-verified), a coordinator web form and in-app chat, and a server-to-server chatbot endpoint.
- **Extraction**: Gemini first, then an OpenAI-compatible API, then a keyword heuristic that handles English, Hinglish and Devanagari keywords. If the message doesn't say how many people are affected, the count is stored as unknown. Nothing is guessed.
- **Priority**: a 1-100 score from severity plus log(people). The formula is in `logic/scoring.py`.
- **Matching**: ranks free volunteers within 50 km by skill (50%), distance (35%) and reliability (15%). A database index guarantees a volunteer never has two open tasks.
- **Roles**: Admin creates accounts. Coordinators handle intake and assignment. Viewers see needs and hotspots but not volunteer locations.
- **Dashboards**: every number is counted from stored records (`GET /stats`).
- **Hotspots**: past needs grouped on a grid of about 5 km. This describes what happened. It does not forecast.

## Tests
`cd backend; .\venv\Scripts\python -m pytest -q` runs 47 tests:
- auth and roles, intake, matching and double-booking
- the Twilio signature check and rate limits
- AI outage, junk response and quota fallbacks, and the circuit breaker
- photo upload validation (type sniffing, size, path traversal)
- request IDs

The same suite passes on PostgreSQL 16 with `TEST_DATABASE_URL=postgresql+psycopg2://...`.

CI (`.github/workflows/ci.yml`) runs on every push. It runs the tests on SQLite and on a Postgres service container, the eval, and the frontend lint and build.

## Run with Docker (PostgreSQL)
`docker compose up --build`. The API comes up on `http://localhost:8000`, or set `API_PORT=8010` if 8000 is taken. Verified locally on 2026-11-27: `/health` ok, admin login ok, and a report was created and auto-assigned on Postgres.

## Known limits
- No real users or pilot yet. Every number above comes from test data.
- The eval set is small (60 messages) and self-labelled. Marathi has only 3 examples.
- Volunteers have no app. A coordinator records task proof on their behalf by uploading a photo with notes. Photos go on local disk, so on Render they need a persistent disk or object storage.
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

Heuristic misses from the eval run, still open: "kids have not eaten" was classified as shelter, "not breathing" as rescue, "hand pump broken" as general, and "landslide ... buried" as general. The heuristic has no concept of eating, breathing or burial. An LLM should handle these, which is still to be measured.

## Docs
[ARCHITECTURE.md](ARCHITECTURE.md) · [DECISIONS.md](DECISIONS.md) · [RUNBOOK.md](RUNBOOK.md) · [SECURITY.md](SECURITY.md)

## Deploy
See [RUNBOOK.md](RUNBOOK.md). Use PostgreSQL on Render, because its disk is wiped on every deploy.
