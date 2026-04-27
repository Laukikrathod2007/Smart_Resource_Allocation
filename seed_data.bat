@echo off
title SmartResource - Seed Demo Data
echo ================================================
echo   Seeding demo volunteers into database...
echo ================================================
cd /d "%~dp0backend"
call venv\Scripts\activate
python -c "
from database import SessionLocal, engine
import models
models.Base.metadata.create_all(bind=engine)
db = SessionLocal()
count = db.query(models.Volunteer).count()
if count == 0:
    volunteers = [
        models.Volunteer(name='Rahul Sharma', skills='medical, food', latitude=19.0760, longitude=72.8777, reliability_score=0.9),
        models.Volunteer(name='Priya Patel', skills='water, construction', latitude=19.0830, longitude=72.8810, reliability_score=0.85),
        models.Volunteer(name='Anita Desai', skills='food, distribution, shelter', latitude=19.0700, longitude=72.8700, reliability_score=0.95),
        models.Volunteer(name='Vijay Kumar', skills='medical, shelter', latitude=19.0620, longitude=72.8850, reliability_score=0.88),
        models.Volunteer(name='Sunita Rao', skills='water, food', latitude=19.0900, longitude=72.8650, reliability_score=0.92),
    ]
    db.add_all(volunteers)
    db.commit()
    print('Seed data added: 5 volunteers')
else:
    print(f'Database already has {count} volunteer(s). Skipping seed.')
db.close()
"
echo.
echo Done! You can now start the backend and frontend.
pause
