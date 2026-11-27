# Architecture

```mermaid
flowchart LR
  WA[WhatsApp user] -->|Twilio webhook, HMAC-SHA1 signed| WH[/POST /whatsapp/webhook/]
  CO[Coordinator browser] -->|JWT| RP[/POST /report/]
  BOT[External chatbot server] -->|X-Chatbot-Secret| CB[/POST /chatbot/report/]
  WH --> P[pipeline.create_incident]
  RP --> P
  CB --> P
  P --> AI{ai_service}
  AI -->|1| G[Gemini]
  AI -->|2| O[OpenAI-compatible]
  AI -->|3 fallback| H[Keyword heuristic]
  P --> S[scoring.calculate_priority]
  P --> M[matching.find_best_volunteers]
  P --> DB[(SQLite / PostgreSQL)]
  CO -->|poll every 10 s| R[/GET incidents, stats, risk-zones, volunteers, tasks/]
  R --> DB
```

## Data flow for one report
1. Request arrives on one of three intake endpoints. Each has its own auth: Twilio signature, JWT with coordinator role, or shared server secret. Public ones are rate limited per IP.
2. `pipeline.create_incident` looks up or creates a reporter by a keyed hash of the phone number (or `user:<id>` for web reports). The raw number is never stored.
3. `ai_service.extract_incident_data` tries Gemini, then an OpenAI-compatible API, then the keyword heuristic. Each LLM call times out after `AI_TIMEOUT_SECONDS` (default 6). The output is clamped to valid ranges. A missing people count is stored as unknown, not guessed.
4. `scoring.calculate_priority` gives a 1-100 score from severity and log of people affected.
5. If the report has real coordinates, `matching` ranks free volunteers within 50 km (skill 50%, distance 35%, reliability 15%) and inserts a task. A unique partial index guarantees one open task per volunteer; on conflict the next candidate is tried.
6. WhatsApp senders get a TwiML reply with the request number and whether a volunteer was assigned.

## Modules (backend/)
| File | Role |
|---|---|
| `main.py` | Routes and startup |
| `config.py` | Reads env once; refuses unsafe secrets |
| `deps.py` | Auth and role checks |
| `ratelimit.py` | Per-IP fixed-window limiter |
| `services/pipeline.py` | Report to incident to assignment |
| `services/ai_service.py` | Extraction with fallbacks |
| `services/twilio_utils.py` | Signature check, phone normalisation, TwiML |
| `logic/scoring.py`, `logic/matching.py` | Priority and volunteer ranking |
| `schema_upgrade.py` | Adds missing columns and indexes; never drops |
| `eval/` | Labelled messages and scoring script |

## Frontend (frontend/)
React 19 + Vite single-page app. `App.jsx` holds state and API calls; pages under `src/components/`. Polls every 10 s. Offline reports queue in `localStorage` and replay on reconnect.
