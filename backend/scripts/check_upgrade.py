"""Prove the additive schema upgrade works on an existing database without touching it.

Copies the given SQLite file to a temp location, starts the app against the copy,
and prints health plus the new columns and indexes. The original file is never opened for writing.

Usage (from backend/): python scripts/check_upgrade.py smart_resource.db
"""
import os
import shutil
import sqlite3
import sys
import tempfile
from pathlib import Path

src = Path(sys.argv[1] if len(sys.argv) > 1 else "smart_resource.db").resolve()
tmp = Path(tempfile.mkdtemp()) / "upgrade_check.db"
shutil.copy(src, tmp)
os.environ["DATABASE_URL"] = f"sqlite:///{tmp.as_posix()}"
os.environ["SEED_DEMO_DATA"] = "false"
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi.testclient import TestClient  # noqa: E402

import main  # noqa: E402

with TestClient(main.app) as client:
    print("health:", client.get("/health").json())

con = sqlite3.connect(tmp)
cols = [r[1] for r in con.execute("pragma table_info(incidents)")]
idx = [r[0] for r in con.execute("select name from sqlite_master where type='index' and name like 'uq_%'")]
print("new columns present:", [c for c in ("location_approx", "people_known", "channel", "ai_source") if c in cols])
print("open-task indexes:", idx)
print("incident rows preserved:", con.execute("select count(*) from incidents").fetchone()[0])
con.close()
main.engine.dispose()
shutil.rmtree(tmp.parent, ignore_errors=True)
