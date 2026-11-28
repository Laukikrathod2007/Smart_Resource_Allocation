# Case study: Smart Resource Allocation

One-page summary for reviewers and interviewers. Every claim links to code, a test, or a
command you can run. Anything not yet measured is marked as such.

## The problem
NGO and community coordinators get help requests as scattered WhatsApp messages in mixed
languages ("Ward 7 mein 50 log ko khana chahiye"). They then phone volunteers one by one to find
someone free and nearby. Requests get lost, and nobody knows how long anything took.

## What I built
A WhatsApp-first coordination system:
1. A request arrives on WhatsApp, the web form or chat. It is turned into a category, an urgency and a people count, using Gemini first and a keyword fallback.
2. It gets a priority score, and the best free volunteer is chosen by skill, distance and reliability.
3. That volunteer gets the offer **on WhatsApp** and replies YES or NO. No reply within 15 minutes, or a NO, hands it to the next person. The volunteer replies DONE with a photo to close it.
4. Every step is timestamped. Coordinators see the queue, the map and real response-time numbers.

See it work in 10 seconds, with no accounts needed: `cd backend; python scripts/demo.py`, then read
[`docs/demo_transcript.md`](demo_transcript.md).

## Where it started and what I changed
It began as a hackathon prototype. My own audit found:
- the admin password was printed on the login page
- forged WhatsApp messages were accepted
- people counts were chosen with `random.randint`
- coordinates were random
- dashboard numbers were made up ("62% faster")
- the same volunteer could be double-booked
- there were no tests

I fixed each one and wrote it down: [README "Real failures"](../README.md), [DECISIONS.md](../DECISIONS.md).

## Skills shown, with evidence
| Skill | What I did | Evidence |
|---|---|---|
| Backend API design | FastAPI service with role-based access, validation at every input, and a clear module split | `backend/main.py`, `deps.py`, `schemas.py`; [ARCHITECTURE.md](../ARCHITECTURE.md) |
| Concurrency and data integrity | Stopped double-booking with a unique partial index instead of app-level locks, and retry on conflict | `models.Task.__table_args__`; `test_volunteer_never_double_booked` |
| Workflow and state machines | Offer, accept, decline, expire and done lifecycle, with handover and "never ask the same person twice" | `services/dispatch.py`; `tests/test_dispatch.py` (14 tests) |
| Third-party integration | Twilio webhooks with HMAC-SHA1 signature check; outbound messages via the REST API behind a safe default | `services/twilio_utils.py`, `services/notifier.py` |
| Application security | Fail-fast secrets, rate limiting, upload type checked from file content, SSRF guard on media, keyed hashing of phone numbers, threat table | [SECURITY.md](../SECURITY.md); 12+ security tests |
| Reliability engineering | LLM timeout, fallback, and a circuit breaker after a 429. Found during a real quota outage | `services/ai_service.py`; `test_quota_error_trips_breaker`; README case 7 |
| ML evaluation | Labelled dev and holdout sets with a baseline; **caught and documented my own data leakage** (0.92 claimed, 0.40 real) | [backend/eval/README.md](../backend/eval/README.md); `test_holdout_accuracy_floor` |
| Annotation methodology | Labelling guide, blind relabelling, Cohen's kappa agreement tool, and an import validator that refuses leaked text | `backend/eval/labels.py`, `LABELING_GUIDE.md`; `tests/test_labels.py` |
| Databases | SQLite and PostgreSQL support, an additive schema upgrade tested on real legacy data, and the whole suite run on both | `schema_upgrade.py`; CI `backend-postgres` job |
| Testing and CI | 78 pytest tests; GitHub Actions running SQLite, Postgres, the eval and the frontend lint and build | `backend/tests/`, `.github/workflows/ci.yml` |
| DevOps | Dockerfile running as non-root with a healthcheck; Compose with Postgres; Render blueprint | `backend/Dockerfile`, `docker-compose.yml`, `render.yaml` |
| Observability | Request IDs, per-request latency logs, a log-to-p95 script, and pilot metrics with no personal data | `main.request_log`, `scripts/latency_from_logs.py`, `services/metrics.py` |
| Frontend | React 19 dashboard: role-aware navigation, photo-proof upload dialog, volunteer WhatsApp management | `frontend/src/` |
| Product and data honesty | Removed invented metrics, renamed "predictive" to "hotspot", and designed a baseline-first pilot | README "Known limits", [PILOT.md](PILOT.md) |
| Writing for engineers | Runbook, decision log, security notes, case study | the `*.md` files at the repo root |

## Numbers I can stand behind today
| Claim | Value | How to check |
|---|---|---|
| Automated tests | 78 passing on SQLite and on PostgreSQL 16 | `pytest -q`; set `TEST_DATABASE_URL` for Postgres |
| Keyword fallback, held-out messages | 0.40 category accuracy vs 0.24 baseline (n=25) | `python eval/score.py --set holdout.jsonl` |
| Keyword fallback, tuned messages | 0.967 (n=60). This shows it fits what it saw, not that it generalises | `python eval/score.py` |
| Pipeline overhead | p95 16 ms per report (in-process, heuristic path) | `python scripts/bench.py` |
| End-to-end volunteer loop | Works through decline, timeout, accept and photo close | `python scripts/demo.py` |

## Not proven yet (and how it will be)
| Open question | Why it matters | Plan |
|---|---|---|
| Is Gemini accurate on new wording? | The fallback alone gets 0.40 | `eval/score.py --set holdout.jsonl --with-llm` once quota resets |
| Would someone else label these messages the same way? | One person wrote all the labels | Send `eval/send_to_labeller.zip` to a second person; `labels.py agree` |
| Does it work on a real phone? | Only simulated webhooks so far | Twilio sandbox test, see RUNBOOK |
| Does it help a real group? | No users yet | 2-week pilot with a baseline week: [PILOT.md](PILOT.md) |

## What I'd do next with more time
1. Run the pilot and replace the "Not proven" table with numbers.
2. Move scheduling and rate limiting to a shared store (Redis) so it can run more than one worker.
3. Add Alembic migrations before the next schema change that isn't purely additive.
