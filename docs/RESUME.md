# Resume and interview material

Only verified numbers. Swap the bracketed parts in once each item in "Not proven yet"
(CASE_STUDY.md) is done; until then use the versions as written.

## Title line
**Smart Resource Allocation**: WhatsApp-first volunteer coordination for NGOs · Python, FastAPI, PostgreSQL, React, Twilio, Gemini

## Bullets (pick 3 or 4)
- Built a FastAPI + React system that turns multilingual WhatsApp requests (English, Hindi, Hinglish, Marathi) into prioritised tasks. It offers each task to the best-matched volunteer over WhatsApp, with YES/NO/DONE replies, automatic handover after 15 minutes without a reply, and photo proof.
- Stopped volunteers being double-booked under concurrent requests by moving the guarantee into a PostgreSQL/SQLite unique partial index, with retry-on-conflict. Covered by tests on both databases.
- Wrote 78 automated tests and a GitHub Actions pipeline (SQLite, PostgreSQL, eval, frontend build). Hardened the app against forged webhooks, brute force, malicious uploads and SSRF, and documented the threat model.
- Designed a labelled evaluation with a held-out set and a baseline. Found and corrected data leakage in my own tuning (0.92 reported, 0.40 real), and built a blind-relabelling and Cohen's kappa workflow for independent labels.
- Added an LLM fallback and a circuit breaker after a real Gemini quota outage (HTTP 429), so requests keep working when the provider fails.

## After the pilot, add (only with real numbers)
- "Piloted with [group] for 2 weeks: median time from request to volunteer commitment fell from [X] to [Y] min (n=[N])."
- "Gemini extraction reached [Z] category accuracy on [N] independently labelled messages vs [W] for the keyword fallback."

## Interview stories (STAR, about 2 minutes each)
**1. The leak I caught in my own eval.**
- Situation: I tuned a keyword classifier and my held-out accuracy jumped from 0.28 to 0.92.
- Task: decide whether to trust it.
- Action: I checked which new keywords appear only in holdout messages. About 35 did, so I had been reading holdout errors while tuning. I removed them, wrote rules for when a holdout counts as "spent", and added a validator that refuses to import labelled data that overlaps existing sets.
- Result: an honest 0.40, and the conclusion that a keyword list is a fallback, not a classifier.

**2. Double-booking under concurrency.**
- Situation: auto-assignment read "free volunteers" and then inserted a task.
- Task: make sure two simultaneous requests can't book the same person.
- Action: I compared an app lock, `SELECT FOR UPDATE` (Postgres only) and a unique partial index on open tasks. I chose the index, so the database enforces the rule on both SQLite and Postgres, and the code catches the conflict and tries the next candidate.
- Result: a test fires 9 requests at 7 volunteers and asserts 7 unique assignments.

**3. Designing for a provider outage I actually hit.**
- Situation: while scoring Gemini, every call returned 429.
- Task: make sure users never see that failure.
- Action: the app already fell back to the heuristic, but each request still waited on a failing call. I added a circuit breaker that skips the provider for 60 s after a 429, a 5xx or a timeout. I also made the eval report provider errors instead of silently scoring 0.
- Result: one slow request per outage instead of all of them, covered by tests.

**4. Closing the loop with volunteers.**
- Situation: the system chose a volunteer but never told them.
- Task: let volunteers respond without installing anything.
- Action: I built a WhatsApp state machine (offered, accepted, done, declined, expired), with a background expiry sweep and "never ask twice". Sending is off by default so nothing costs money, and phone numbers are never returned by the API.
- Result: a scripted end-to-end demo and 14 tests. It is not yet tried on a real phone, and I say so.

## Questions to expect
- *Why not use an LLM for everything?* It costs money, has quota and latency, and can be down. The fallback keeps intake working, the eval shows its limits, and the circuit breaker keeps outages fast.
- *How would you scale it?* Move rate limiting and the offer sweep to Redis or one scheduler, add Alembic, put photos in object storage, and run multiple workers.
- *What's the weakest part?* There are no real users yet, and the extraction accuracy on new wording is unproven for Gemini. The pilot plan and the labelling kit are how I'd fix that.
