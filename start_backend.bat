@echo off
title SmartResource - Backend API
echo Starting Backend API on http://localhost:8000  (health: /health, docs: /docs)
cd /d "%~dp0backend"
call venv\Scripts\activate
rem --reload is for local development only. Behind a real proxy, set --forwarded-allow-ips to the proxy IP.
python -m uvicorn main:app --host 127.0.0.1 --port 8000 --reload
pause
