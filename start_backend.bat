@echo off
title SmartResource - Backend API
echo ================================================
echo   Starting Backend API on http://localhost:8000
echo ================================================
cd /d "%~dp0backend"
call venv\Scripts\activate
python -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload --proxy-headers --forwarded-allow-ips=*
pause
