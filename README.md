# Smart Resource Allocation

Smart Resource Allocation is an AI-assisted NGO coordination platform for converting community requests into structured support actions. It combines WhatsApp and web intake, role-based access control, volunteer assignment, predictive risk visibility, and impact-focused dashboards in a single workflow.

## Highlights
- Community need intake from web forms, chatbot, and WhatsApp
- AI-assisted extraction of category, urgency, and people affected
- Role-based access for `admin`, `operator`, and `viewer`
- Volunteer matching with active task tracking and proof submission
- Predictive risk-zone panels and low-connectivity support
- NGO/social-impact themed UI with impact metrics and analytics

## Tech Stack
- **Frontend**: React, Vite, Tailwind CSS, Axios, React Leaflet
- **Backend**: FastAPI, SQLAlchemy, Pydantic
- **Auth**: JWT-based authentication with RBAC
- **Database**: SQLite for local demo, PostgreSQL-ready for production
- **AI**: Gemini with heuristic fallback parsing
- **Messaging**: Twilio WhatsApp Sandbox webhook

## Demo Access
Default bootstrap admin:
- Email: `admin@smartresource.local`
- Password: `Admin@12345`

UI role label mapping:
- `admin` -> `Admin`
- `operator` -> `Coordinator`
- `viewer` -> `Viewer`

## Local Development

### Backend setup
```powershell
cd C:\Users\LAUKIK\Desktop\SmartResource\backend
python -m venv venv
.\venv\Scripts\activate
python -m pip install -r requirements.txt
```

Create `backend\.env` with your local secrets and API keys.

Run backend:
```powershell
cd C:\Users\LAUKIK\Desktop\SmartResource
.\start_backend.bat
```

Backend URLs:
- API: `http://localhost:8000`
- Docs: `http://localhost:8000/docs`

### Frontend setup
```powershell
cd C:\Users\LAUKIK\Desktop\SmartResource\frontend
npm install
```

Create `frontend\.env` with your local frontend config.

Run frontend:
```powershell
cd C:\Users\LAUKIK\Desktop\SmartResource
.\start_frontend.bat
```

Frontend runs on the Vite URL printed in the terminal, typically `http://localhost:5173` or the next available port.

### Seed demo data
The project is designed to keep demo/sample data.

Seed volunteers from the bootstrap admin account:
```powershell
python -c "import requests; t=requests.post('http://localhost:8000/auth/login',json={'email':'admin@smartresource.local','password':'Admin@12345'}).json()['access_token']; print(requests.post('http://localhost:8000/seed',headers={'Authorization':'Bearer '+t}).text)"
```

## Required Environment Variables

### Backend
Typical backend values:
```env
DATABASE_URL=sqlite:///./smart_resource.db
JWT_SECRET=your_jwt_secret
AI_PROVIDER=gemini
GEMINI_API_KEY=your_gemini_api_key
GEMINI_API_URL=https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent
TWILIO_AUTH_TOKEN=your_twilio_auth_token
TWILIO_ENFORCE_SIGNATURE=true
TWILIO_ALLOW_UNVERIFIED_ON_FAILURE=true
TWILIO_WEBHOOK_URL=https://your-public-url/whatsapp/webhook
CHATBOT_WEBHOOK_SECRET=your_chatbot_secret
BOOTSTRAP_ADMIN_EMAIL=admin@smartresource.local
BOOTSTRAP_ADMIN_PASSWORD=Admin@12345
BOOTSTRAP_ADMIN_NAME=Platform Admin
```

### Frontend
```env
VITE_API_BASE_URL=http://127.0.0.1:8000
VITE_CHATBOT_WEBHOOK_SECRET=your_chatbot_secret
```

## WhatsApp / Twilio Local Pipeline

### 1. Start the backend locally
```powershell
cd C:\Users\LAUKIK\Desktop\SmartResource
.\start_backend.bat
```

### 2. Open a public tunnel
```powershell
cloudflared tunnel --url http://localhost:8000 --protocol http2 --edge-ip-version 4
```

Copy the generated public URL such as:
`https://example.trycloudflare.com`

### 3. Update backend env
Set:
```env
TWILIO_WEBHOOK_URL=https://example.trycloudflare.com/whatsapp/webhook
```

Restart the backend.

### 4. Configure Twilio WhatsApp Sandbox
In Twilio Console -> Messaging -> Try it out -> WhatsApp Sandbox:
- Incoming webhook URL: `https://example.trycloudflare.com/whatsapp/webhook`
- Method: `POST`

### 5. Test from WhatsApp
Send a message like:
`food support required near ward 5 for 20 people`

Expected behavior:
- Twilio receives the message
- backend logs the request
- dashboard updates
- sender receives a confirmation reply

## Render Deployment

### Backend service
Create or update a Render **Web Service** with:
- **Root Directory**: `backend`
- **Build Command**:
  ```bash
  pip install -r requirements.txt
  ```
- **Start Command**:
  ```bash
  uvicorn main:app --host 0.0.0.0 --port $PORT --proxy-headers --forwarded-allow-ips=*
  ```

Recommended backend Render env vars:
```env
DATABASE_URL=sqlite:///./smart_resource.db
JWT_SECRET=your_jwt_secret
AI_PROVIDER=gemini
GEMINI_API_KEY=your_gemini_api_key
GEMINI_API_URL=https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent
TWILIO_AUTH_TOKEN=your_twilio_auth_token
TWILIO_ENFORCE_SIGNATURE=true
TWILIO_ALLOW_UNVERIFIED_ON_FAILURE=false
CHATBOT_WEBHOOK_SECRET=your_chatbot_secret
BOOTSTRAP_ADMIN_EMAIL=admin@smartresource.local
BOOTSTRAP_ADMIN_PASSWORD=Admin@12345
BOOTSTRAP_ADMIN_NAME=Platform Admin
TWILIO_WEBHOOK_URL=https://your-backend-service.onrender.com/whatsapp/webhook
```

### Frontend service
Create or update a Render **Static Site** with:
- **Root Directory**: `frontend`
- **Build Command**:
  ```bash
  npm install && npm run build
  ```
- **Publish Directory**: `dist`

Frontend Render env vars:
```env
VITE_API_BASE_URL=https://your-backend-service.onrender.com
VITE_CHATBOT_WEBHOOK_SECRET=your_chatbot_secret
```

### Deployment order
1. Deploy backend first
2. Copy the backend Render URL
3. Update frontend `VITE_API_BASE_URL`
4. Deploy frontend
5. Update Twilio webhook URL if using WhatsApp
6. Test login, dashboard, reports, and chatbot

## Git / Security Notes
- Never commit `backend/.env`, `frontend/.env`, tokens, or API keys
- `.gitignore` excludes `venv`, `node_modules`, local databases, and local build output
- Use PostgreSQL on Render for a more production-safe setup if persistence matters

## Project Positioning
This version is tailored as a Google Solution Challenge / social-impact demo:
- NGO-oriented wording and workflows
- impact analytics and dashboard storytelling
- real WhatsApp intake pipeline
- production-safe minimal RBAC
- demo-ready admin bootstrapping and sample volunteers

