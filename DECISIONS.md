# Decisions

## 2026-11-27: Fail fast on unsafe secrets
Context: `JWT_SECRET` defaulted to `"change-this-in-production"` and the admin password `Admin@12345` was printed on the login page and prefilled in the form.
Options: A) keep defaults and warn, B) refuse to start without real values, C) generate a random secret at startup.
Decision: B. `config.py` raises if `JWT_SECRET` is missing, a placeholder or under 32 characters. The bootstrap admin is created only when both email and password are set, and the old default password is rejected.
Consequence: first run needs a filled-in `.env`. C was rejected because a random secret logs everyone out on every restart.

## 2026-11-27: Never invent data
Context: the fallback parser returned `random.randint(10, 50)` for people affected, the regex read "ward 5" as 5 people, and the frontend sent random coordinates and one hardcoded phone number for every report. Dashboards showed "62% faster response", "300+ volunteers", and "2.4 hrs" with no data behind them.
Options: A) keep placeholders labelled "demo", B) store "unknown" explicitly and show only counted numbers.
Decision: B. `people_known` and `location_approx` columns record when a value was not stated. Priority uses a neutral value for unknown counts. Reports without a location are not auto-assigned. All dashboard numbers come from `GET /stats` or the incidents list.
Consequence: the dashboard looks emptier on fresh data. That is accurate.

## 2026-11-27: Database guarantees one open task per volunteer
Context: auto-assignment read "free volunteers" then inserted a task. Two concurrent reports could book the same person.
Options: A) application lock, B) `SELECT ... FOR UPDATE` (Postgres only), C) unique partial index on open tasks.
Decision: C. `uq_task_open_volunteer` and `uq_task_open_incident` (`WHERE completed_at IS NULL`). On conflict the pipeline tries the next candidate. Works on SQLite and Postgres.
Consequence: a reassign must close the old task first. Proven by `test_volunteer_never_double_booked`.

## 2026-11-27: Additive schema upgrade instead of Alembic (for now)
Context: new columns were needed on an existing SQLite file; there were no migrations.
Options: A) Alembic, B) drop and recreate, C) small idempotent "add missing columns/indexes" step on startup.
Decision: C (`schema_upgrade.py`). It never drops or rewrites data. Verified on a copy of the real DB with `scripts/check_upgrade.py`: 30 rows preserved.
Consequence: no downgrade path. Revisit with Alembic before any column rename or type change, or before moving to Postgres.

## 2026-11-27: Pseudonymize phone numbers
Context: reporter phone numbers were stored in plaintext; one looks like a real person's number.
Options: A) encrypt (reversible), B) keyed HMAC-SHA256 hash, C) don't store.
Decision: B. Same sender maps to the same reporter (needed for reliability scores) without keeping the number. Key is `PHONE_HASH_SECRET`, defaulting to `JWT_SECRET`.
Consequence: the app can't message a reporter back except as an immediate Twilio reply. Rotating the key splits reporter history.

## 2026-11-27: Restrict who sees volunteer locations
Context: any viewer could read every volunteer's name and coordinates, and anyone could self-register as a viewer.
Decision: `/volunteers` and `/tasks` are coordinator/admin only. Self-registration is off by default (`ALLOW_SELF_REGISTRATION=false`).
Consequence: viewers see needs and hotspots but not people.

## 2026-11-27: Chatbot secret stays on the server
Context: `VITE_CHATBOT_WEBHOOK_SECRET` was bundled into public JavaScript, so it protected nothing.
Decision: the in-app chat uses the signed-in coordinator's token and `/report`. `/chatbot/report` is server-to-server only and disabled when the secret is unset. The unused `WhatsAppSimulator.jsx` that also carried the secret was deleted.
Consequence: the chat popup requires login.

## 2026-11-27: In-memory rate limiting
Context: login, register, chatbot and webhook endpoints had no limits; spam could also run up AI cost.
Options: A) slowapi/Redis, B) a 40-line in-process limiter.
Decision: B (`ratelimit.py`), fixed window per IP, default 20/min.
Consequence: counts are per process. Move to Redis before running more than one worker.

## 2026-11-27: Priority formula
Context: old formula `severity x people x reporter_reliability` used reporter reliability as "vulnerability" and saturated at 100 for most inputs.
Decision: `severity x 6 (0-60) + 10 x log10(people) (0-40)`, divided by `1 + existing_help`. Log scale so 1000 people does not drown out severity.
Consequence: weights are a judgement call, not learned. Revisit when real outcome data exists.

## 2026-11-27: Rename "Predictive Intelligence" to "Hotspot Analysis"
Context: the feature counts past incidents on a 0.05 degree grid. It predicts nothing.
Decision: rename in UI and docs; describe the formula on the page.
