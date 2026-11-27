"""One-off cleanup of a database created by versions before 1.1.

1. Resets the bootstrap admin's password to BOOTSTRAP_ADMIN_PASSWORD from .env
   (the old default `Admin@12345` was public).
2. Merges duplicate demo volunteers (same name): tasks move to the lowest id.
   If both copies had an open task, the newer open task is closed so the
   one-open-task-per-volunteer rule holds.
3. Replaces plaintext reporter phone numbers with keyed hashes, merging collisions.

It CHANGES DATA. A timestamped backup is written first. Pass --yes to skip the prompt.
Usage (from backend/): python scripts/cleanup_local_db.py smart_resource.db [--yes]
"""
import shutil
import sqlite3
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from config import settings  # noqa: E402
from security import hash_password, pseudonymize_phone  # noqa: E402
from services.twilio_utils import normalize_phone  # noqa: E402

args = [a for a in sys.argv[1:] if not a.startswith("--")]
db_path = Path(args[0] if args else "smart_resource.db").resolve()
if "--yes" not in sys.argv and input(f"Back up and clean {db_path.name}? [y/N] ").strip().lower() != "y":
    sys.exit("Aborted, nothing changed.")

backup = db_path.with_name(f"{db_path.name}.bak-{time.strftime('%Y%m%d-%H%M%S')}")
shutil.copy(db_path, backup)
print(f"backup: {backup.name}")

PLAIN = "phone_number not like 'h:%' and phone_number not like 'user:%' and phone_number != 'anonymous'"
con = sqlite3.connect(db_path)
with con:
    # 1. admin password
    if settings.bootstrap_admin_email and settings.bootstrap_admin_password:
        n = con.execute("update users set password_hash = ? where email = ?",
                        (hash_password(settings.bootstrap_admin_password), settings.bootstrap_admin_email)).rowcount
        print(f"admin password reset: {n} row(s)")
    else:
        print("admin password: skipped (BOOTSTRAP_ADMIN_EMAIL/PASSWORD not set)")

    # 2. duplicate volunteers
    merged = closed = 0
    for name, keep in con.execute("select name, min(id) from volunteers group by name having count(*) > 1").fetchall():
        for (dup,) in con.execute("select id from volunteers where name = ? and id != ?", (name, keep)).fetchall():
            con.execute("update tasks set volunteer_id = ? where volunteer_id = ?", (keep, dup))
            con.execute("delete from volunteers where id = ?", (dup,))
            merged += 1
        open_tasks = con.execute("select id, incident_id from tasks where volunteer_id = ? and completed_at is null "
                                 "order by assigned_at, id", (keep,)).fetchall()
        for task_id, incident_id in open_tasks[1:]:
            con.execute("update tasks set completed_at = datetime('now'), completion_proof_url = "
                        "'closed by cleanup: duplicate volunteer merge' where id = ?", (task_id,))
            con.execute("update incidents set status = 'REPORTED' where id = ? and status in ('ASSIGNED','IN_PROGRESS')",
                        (incident_id,))
            closed += 1
    print(f"duplicate volunteers merged: {merged}; extra open tasks closed and needs reopened: {closed}")

    # 3. phone numbers
    hashed = 0
    for reporter_id, phone in con.execute(f"select id, phone_number from reporters where {PLAIN}").fetchall():
        key = pseudonymize_phone(normalize_phone(phone))
        existing = con.execute("select id from reporters where phone_number = ?", (key,)).fetchone()
        if existing:
            con.execute("update incidents set reporter_id = ? where reporter_id = ?", (existing[0], reporter_id))
            con.execute("delete from reporters where id = ?", (reporter_id,))
        else:
            con.execute("update reporters set phone_number = ? where id = ?", (key, reporter_id))
        hashed += 1
    print(f"phone numbers pseudonymized: {hashed}")

print("after:", {
    "volunteers": con.execute("select count(*) from volunteers").fetchone()[0],
    "duplicate_names": con.execute("select count(*) from (select name from volunteers group by name having count(*)>1)").fetchone()[0],
    "plaintext_phones": con.execute(f"select count(*) from reporters where {PLAIN}").fetchone()[0],
    "volunteers_with_2plus_open_tasks": con.execute(
        "select count(*) from (select volunteer_id from tasks where completed_at is null group by volunteer_id having count(*)>1)").fetchone()[0],
})
con.close()
