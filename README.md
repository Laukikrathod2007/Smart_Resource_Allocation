# Smart Resource Allocation

AI-powered incident intake and volunteer assignment console. Supports Web + WhatsApp intake, role-based access, live map, assignments, predictive risk-zones, and offline queue sync.

## Tech Stack
- **Frontend**: React + Vite + Tailwind
- **Backend**: FastAPI + SQLAlchemy + SQLite (local) / PostgreSQL-ready
- **Auth**: JWT + RBAC (`admin`, `operator`, `viewer`)
- **WhatsApp**: Twilio Sandbox webhook (via Cloudflare Tunnel)
- **AI**: Gemini extraction (with heuristic fallback)

## Prerequisites
- Node.js (LTS)
- Python 3.10+ (recommended 3.11)
- Twilio account (WhatsApp Sandbox enabled)
- `cloudflared` installed (for tunnel)

## Local Setup

### 1) Backend
```powershell
cd C:\Users\LAUKIK\Desktop\SmartResource\backend
python -m venv venv
.\venv\Scripts\activate
python -m pip install -r requirements.txt
```

Create `backend\.env` from `backend\.env.example` (DO NOT commit `.env`).

Start backend:
```powershell
cd C:\Users\LAUKIK\Desktop\SmartResource
.\start_backend.bat
```

Backend runs at `http://localhost:8000`  
Docs at `http://localhost:8000/docs`

### 2) Frontend
```powershell
cd C:\Users\LAUKIK\Desktop\SmartResource\frontend
npm install
```

Create `frontend\.env` from `frontend\.env.example` (DO NOT commit `.env`).

Start frontend:
```powershell
cd C:\Users\LAUKIK\Desktop\SmartResource
.\start_frontend.bat
```

Frontend runs at the printed Vite URL (e.g. `http://localhost:5175`).

### 3) Seed sample/demo data (keep dummy data)
Login as admin and seed:
```powershell
python -c "import requests; t=requests.post('http://localhost:8000/auth/login',json={'email':'admin@smartresource.local','password':'Admin@12345'}).json()['access_token']; print(requests.post('http://localhost:8000/seed',headers={'Authorization':'Bearer '+t}).text)"
```

Default bootstrap admin:
- Email: `admin@smartresource.local`
- Password: `Admin@12345`

## WhatsApp (Twilio Sandbox) Pipeline

### 1) Start Cloudflare Tunnel (keep running)
```powershell
cloudflared tunnel --url http://localhost:8000 --protocol http2 --edge-ip-version 4
```

Copy the generated public URL:
`https://<your-subdomain>.trycloudflare.com`

### 2) Update backend env
In `backend\.env` set:
```env
TWILIO_WEBHOOK_URL=https://<your-subdomain>.trycloudflare.com/whatsapp/webhook
TWILIO_ENFORCE_SIGNATURE=true
TWILIO_ALLOW_UNVERIFIED_ON_FAILURE=true
```

Restart backend after changing `.env`.

### 3) Configure Twilio Sandbox webhook
Twilio Console → Messaging → Try it out → WhatsApp Sandbox:

- **When a message comes in**
  - URL: `https://<your-subdomain>.trycloudflare.com/whatsapp/webhook`
  - Method: `POST`
  - Save

Then from your phone WhatsApp:
- Join sandbox with the join code shown by Twilio
- Send an incident message (e.g. `medical emergency near ward 5 for 20 people`)

Expected: Twilio replies with:
`Incident logged successfully. ID #..., type ..., severity ..., AI source ...`
and the incident appears in the dashboard.

## Security / Secrets
- Never commit: `backend/.env`, `frontend/.env`, tokens, API keys.
- `.gitignore` is configured to exclude secrets, `venv`, `node_modules`, and databases.

## Production Notes (optional)
- Replace SQLite with PostgreSQL via `DATABASE_URL`.
- Use a permanent domain (not quick tunnels) for stable Twilio webhooks.

