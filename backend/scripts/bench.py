"""Measure POST /report latency in-process (heuristic AI path, temp SQLite DB).

This is the app's own overhead: validation, DB writes, matching. It excludes network
and any LLM call; with Gemini enabled add the provider's latency (bounded by AI_TIMEOUT_SECONDS).

Usage (from backend/): python scripts/bench.py [n_requests]
"""
import os
import statistics
import sys
import tempfile
import time
from pathlib import Path

n = int(sys.argv[1]) if len(sys.argv) > 1 else 200
tmp = Path(tempfile.mkdtemp()) / "bench.db"
os.environ.update({
    "DATABASE_URL": f"sqlite:///{tmp.as_posix()}",
    "JWT_SECRET": os.environ.get("JWT_SECRET") or "bench-" + "x" * 40,
    "BOOTSTRAP_ADMIN_EMAIL": "bench@local.test",
    "BOOTSTRAP_ADMIN_PASSWORD": "Bench-Pass-123",
    "SEED_DEMO_DATA": "true",
    "AI_PROVIDER": "",
    "GEMINI_API_KEY": "",
    "AI_API_KEY": "",
    "RATE_LIMIT_PER_MINUTE": "100000",
    "LOG_LEVEL": "WARNING",
})
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi.testclient import TestClient  # noqa: E402

import main  # noqa: E402

with TestClient(main.app) as c:
    token = c.post("/auth/login", json={"email": "bench@local.test", "password": "Bench-Pass-123"}).json()["access_token"]
    h = {"Authorization": f"Bearer {token}"}
    body = {"text": "urgent food needed for 20 people near ward 5", "latitude": 19.07, "longitude": 72.87}
    times = []
    for _ in range(n):
        t0 = time.perf_counter()
        r = c.post("/report", headers=h, json=body)
        times.append((time.perf_counter() - t0) * 1000)
        assert r.status_code == 200, r.text
    times.sort()
    print(f"POST /report x{n}: p50={statistics.median(times):.1f} ms  p95={times[int(n * 0.95) - 1]:.1f} ms  max={times[-1]:.1f} ms")
main.engine.dispose()
