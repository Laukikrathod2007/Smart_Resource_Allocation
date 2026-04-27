@echo off
title SmartResource - Frontend Dashboard
echo ================================================
echo   Starting Frontend on http://localhost:5173
echo ================================================
cd /d "%~dp0frontend"
npm run dev
pause
