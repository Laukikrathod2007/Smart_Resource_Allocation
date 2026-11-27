@echo off
title SmartResource - Seed Demo Data
echo Adds the 7 demo volunteers if they are missing (safe to run more than once).
cd /d "%~dp0backend"
call venv\Scripts\activate
python -c "import main, database; main.models.Base.metadata.create_all(bind=database.engine); db=database.SessionLocal(); print('Added', main.seed_demo_volunteers(db), 'volunteers'); db.close()"
pause
