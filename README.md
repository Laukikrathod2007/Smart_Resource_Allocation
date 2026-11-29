<div align="center">

<img src="docs/assets/logo.svg" alt="SmartResource logo" width="104" height="104" />

# SmartResource

### AI-powered resource allocation and volunteer dispatch for disaster response and NGOs

Turn scattered WhatsApp messages, web reports and voice calls into ranked, mapped, assigned tasks in seconds.

[![CI](https://github.com/Laukikrathod2007/Smart_Resource_Allocation/actions/workflows/ci.yml/badge.svg)](https://github.com/Laukikrathod2007/Smart_Resource_Allocation/actions/workflows/ci.yml)
![Node](https://img.shields.io/badge/node-22-339933?logo=node.js&logoColor=white)
![React](https://img.shields.io/badge/react-19-61DAFB?logo=react&logoColor=black)
![Firebase](https://img.shields.io/badge/firebase-auth%20%2B%20firestore-FFCA28?logo=firebase&logoColor=black)
![Gemini](https://img.shields.io/badge/AI-Gemini-4285F4?logo=google&logoColor=white)
![License](https://img.shields.io/badge/license-MIT-blue)
![Status](https://img.shields.io/badge/status-pre--production-orange)

[Features](#features) · [Screenshots](#screenshots) · [Architecture](#architecture) · [Quick start](#quick-start) · [Configuration](#configuration) · [Deployment](#deployment) · [Security](#security) · [Roadmap](#roadmap)

</div>

---

> **Not an emergency service.** SmartResource is a coordination tool for NGOs and volunteer networks. In an emergency, people must call their local emergency number (112 in India).

## Why SmartResource

During a flood, a quake or a food shortage, help requests arrive as unstructured WhatsApp messages in several languages. Coordinators read them one by one, guess which is most urgent, and phone volunteers manually. Time is lost and the most critical cases can be missed.

SmartResource automates that loop:

1. **Understand.** AI reads each report and extracts the need (food, water, medical, shelter, rescue), severity, people affected and location.
2. **Prioritise.** Every request gets a 1 to 100 priority score and appears on a live map.
3. **Match.** The best free volunteer is chosen by skill, distance and reliability.
4. **Dispatch.** The volunteer receives the offer on WhatsApp and replies `YES`, `NO` or `DONE` with a photo. If nobody answers in time, the offer moves to the next volunteer.
5. **Prove.** Completion photos are attached to the task for an audit trail.

## Features

| Area | What it does |
|---|---|
| **Multi-channel intake** | Web form, WhatsApp (Twilio webhook), external chatbot endpoint, and live voice. |
| **AI triage** | Gemini extracts category, severity, people count and location. A keyword heuristic is the fallback if the AI is down or over quota. |
| **Priority scoring** | 1 to 100 score from severity and number of people affected. |
| **Volunteer matching** | Ranks free volunteers by skill, distance and reliability. One open task per volunteer. |
| **WhatsApp dispatch loop** | Offer, accept or decline, timeout handover to the next volunteer, location follow-up, completion with photo proof. |
| **Live map** | Incidents, volunteers and risk zones on an interactive map with Google Maps place search. |
| **Field Intelligence** | Google Search and Maps grounding to find nearby facilities and summarise the local situation, saved as briefs. |
| **Voice Copilot** | Real-time voice assistant over WebSocket (Gemini Live) for hands-free reporting. |
| **Predictive Intelligence** | Risk-zone view to anticipate where demand will rise. |
| **Analytics and metrics** | Dispatch stats, acceptance rate, time to accept, request CSV export. |
| **Roles and access** | Admin, operator and viewer roles. Firebase Auth sign-in with email or Google. |
| **Multi-language** | Interface strings in `frontend/src/i18n.js`. |
| **Resilience** | AI circuit breaker, request timeouts, rate limits on public endpoints, offline report queue in the browser. |

## Screenshots

<table>
  <tr>
    <td align="center"><b>Landing</b><br/><img src="docs/screenshots/landing.png" width="420" alt="Landing page" /></td>
    <td align="center"><b>Sign in</b><br/><img src="docs/screenshots/auth.png" width="420" alt="Sign in" /></td>
  </tr>
  <tr>
    <td align="center"><b>Live map</b><br/><img src="docs/screenshots/map-view.png" width="420" alt="Live map view" /></td>
    <td align="center"><b>Field Intelligence</b><br/><img src="docs/screenshots/field-intelligence.png" width="420" alt="Field Intelligence" /></td>
  </tr>
  <tr>
    <td align="center" colspan="2"><b>Voice Copilot</b><br/><img src="docs/screenshots/voice-copilot.png" width="520" alt="Voice Copilot" /></td>
  </tr>
</table>

## Architecture

```mermaid
flowchart LR
  WA[WhatsApp user] -->|Twilio webhook, signed| API
  WEB[Coordinator browser] -->|Firebase ID token| API
  BOT[External chatbot] -->|shared secret| API
  VOICE[Voice Copilot] <-->|WebSocket| API

  subgraph Node["Node.js / Express server"]
    API[REST + WebSocket API] --> TRIAGE[AI triage]
    API --> SCORE[Priority scoring]
    API --> MATCH[Volunteer matching]
    API --> DISPATCH[WhatsApp dispatch loop]
    TRIAGE -->|1| GEM[Gemini]
    TRIAGE -->|fallback| HEUR[Keyword heuristic]
  end

  API --> FS[(Firestore)]
  DISPATCH -->|offers| TW[Twilio WhatsApp]
  WEB --- SPA[React 19 + Vite SPA served by the same server]
```

**Stack:** React 19, Vite, Tailwind CSS 4, Framer Motion, Leaflet, Three.js on the frontend. Node.js, Express, `ws`, Firebase Admin on the server. Firebase Auth and Firestore for identity and data. Gemini for AI. Twilio for WhatsApp.

### Repository layout

```
.
├── server.js                 Express app, routes, WebSocket upgrade
├── server/                   ai, dispatch, gemini (voice), logic, metrics, store, config
├── frontend/                 React SPA (Vite)
│   └── src/components/       Pages: Dashboard, Map, Incidents, Assignments, Analytics, ...
├── firestore.rules           Default-deny, schema-validated security rules
├── firestore.rules.test.ts   Rules tests
├── docs/                     Case study, pilot plan, demo transcript, assets
├── ARCHITECTURE.md  DECISIONS.md  SECURITY.md  RUNBOOK.md
└── PRODUCTION_READINESS.md   Open issues to fix before launch
```

## Quick start

**Requirements:** Node.js 22 or newer, npm, a Firebase project (Auth and Firestore enabled).

```bash
git clone https://github.com/Laukikrathod2007/Smart_Resource_Allocation.git
cd Smart_Resource_Allocation

npm install
cp .env.example .env        # Windows: copy .env.example .env
# fill in the values, see Configuration below

npm run dev                 # starts the API and frontend dev setup
```

Production build and run:

```bash
npm run build               # builds frontend into frontend/dist
npm start                   # NODE_ENV=production node server.js
```

Check it's alive: `curl http://localhost:3000/health`

## Configuration

Copy `.env.example` to `.env`. Never commit `.env`; it is git-ignored.

| Variable | Required | Purpose |
|---|---|---|
| `JWT_SECRET` | Yes in production | 32+ character random secret for signed sessions. |
| `PHONE_HASH_SECRET` | Yes in production | Key used to hash phone numbers. Separate from `JWT_SECRET`. |
| `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD` | First run | Creates the first admin. Password must be 10+ characters. |
| `CORS_ORIGINS` | Yes in production | Comma-separated list of allowed web origins. |
| `GEMINI_API_KEY` | Recommended | Enables AI triage, Field Intelligence and Voice Copilot. |
| `AI_PROVIDER`, `AI_MODEL`, `AI_TIMEOUT_SECONDS` | No | AI provider selection and timeout. |
| `VITE_GOOGLE_MAPS_API_KEY` | Recommended | Maps and place search. Restrict it by HTTP referrer. |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_WHATSAPP_FROM` | For WhatsApp | Sending and verifying WhatsApp messages. |
| `TWILIO_WEBHOOK_URL` | For WhatsApp | Public URL of `/whatsapp/webhook`, used to verify signatures. |
| `NOTIFY_MODE` | No | `log` (default, nothing is sent) or `twilio`. |
| `CHATBOT_WEBHOOK_SECRET` | If using the chatbot | Shared secret for `/chatbot/report`. |
| `OFFER_TIMEOUT_MINUTES`, `OFFER_SWEEP_SECONDS` | No | How long a volunteer has to answer, and how often expiry is checked. |
| `RATE_LIMIT_PER_MINUTE` | No | Per-IP limit on public endpoints. Default 20. |
| `SEED_DEMO_DATA` | No | Set to `false` in production to skip demo volunteers. |

## API overview

| Method and path | Access | Purpose |
|---|---|---|
| `GET /health` | Public | Liveness and AI provider status. |
| `POST /auth/firebase` | Public, rate limited | Exchange a Firebase ID token for a session. |
| `POST /report` | Operator | Create an incident from the web. |
| `POST /whatsapp/webhook` | Twilio signature | Incoming WhatsApp messages and replies. |
| `POST /chatbot/report` | Shared secret | Reports from an external chatbot. |
| `GET /incidents`, `/stats`, `/risk-zones` | Signed in | Live data for the dashboard and map. |
| `GET /volunteers`, `/tasks` | Operator | Volunteer and task data. |
| `POST /tasks`, `POST /tasks/:id/proof` | Operator | Assign a task and attach proof. |
| `POST /uploads`, `GET /uploads/:name` | Operator | Proof photo upload and fetch. |
| `GET /dispatch/stats`, `/metrics/summary`, `/metrics/requests.csv` | Operator | Dispatch and pilot metrics. |
| `POST /api/grounding/facilities`, `/situation` | Signed in | Field Intelligence lookups. |

## Deployment

The server and frontend ship as one Node process. The target host must run Node 22, allow WebSockets, and be able to reach Firebase and Google APIs.

> Deploy with the included `Dockerfile` or `render.yaml`. See [RUNBOOK.md](RUNBOOK.md). Production persists data to Firestore and photos to Cloud Storage and must run as a single instance. See [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md).

Recommended target: **Google Cloud Run** with Firebase Hosting or a CDN in front for static files. Run a single instance until the in-memory state listed in the readiness report is moved to a shared store.

## Security

- Firestore rules are default-deny with strict schema validation on every collection.
- Twilio webhooks are verified by signature. Chatbot endpoint needs a shared secret.
- Phone numbers are stored only as keyed hashes for reporters. Volunteer numbers are never returned by the API.
- Uploads are limited in size and served with `nosniff`.
- Rate limits protect login, webhook, chatbot and AI endpoints.
- No secrets are committed. `.env` is git-ignored.

Report vulnerabilities privately to the maintainer. See [SECURITY.md](SECURITY.md) and the open risks in [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md).

## Testing and quality

```bash
npm run lint          # Firestore rules lint and frontend ESLint
npm run build         # production frontend build
```

Unit tests exist for triage logic and Firestore validation in `frontend/src`. A Firestore rules test file is in `firestore.rules.test.ts`.

## Roadmap

- [ ] Update deploy files, CI and docs to the Node and Firebase stack
- [x] Persist application data in Firestore and photos in Cloud Storage (single instance)
- [ ] Shared rate limiting and scheduled offer expiry for multi-instance scaling
- [ ] Measure Gemini extraction accuracy on the labelled holdout set
- [ ] Pilot with a real NGO and publish results
- [ ] Retention policy and data deletion for personal data

## Contributing

1. Fork the repo and create a branch.
2. Run `npm run lint` and `npm run build` before opening a pull request.
3. Keep secrets out of commits.

## License

MIT. See [LICENSE](LICENSE).

<div align="center">
<sub>Built to get help to the right person faster.</sub>
</div>
