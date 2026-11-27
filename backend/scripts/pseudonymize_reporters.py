"""One-off: replace plaintext reporter phone numbers with keyed hashes.

Older versions stored raw numbers in reporters.phone_number. This rewrites them in place
using the same hash the app now uses, merging rows that collide.

It CHANGES DATA. It makes a backup first (<db>.bak-<timestamp>) and asks for confirmation.

Usage (from backend/): python scripts/pseudonymize_reporters.py smart_resource.db
"""
import shutil
import sqlite3
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from security import pseudonymize_phone  # noqa: E402
from services.twilio_utils import normalize_phone  # noqa: E402

db_path = Path(sys.argv[1] if len(sys.argv) > 1 else "smart_resource.db").resolve()
con = sqlite3.connect(db_path)
rows = con.execute(
    "select id, phone_number from reporters where phone_number not like 'h:%' "
    "and phone_number not like 'user:%' and phone_number != 'anonymous'"
).fetchall()
print(f"{len(rows)} reporter rows hold a plaintext number.")
if not rows:
    sys.exit(0)
if input(f"Back up {db_path.name} and rewrite them? [y/N] ").strip().lower() != "y":
    sys.exit("Aborted, nothing changed.")

backup = db_path.with_name(f"{db_path.name}.bak-{time.strftime('%Y%m%d-%H%M%S')}")
con.close()
shutil.copy(db_path, backup)
print(f"Backup written: {backup}")

con = sqlite3.connect(db_path)
with con:
    for reporter_id, phone in rows:
        key = pseudonymize_phone(normalize_phone(phone))
        existing = con.execute("select id from reporters where phone_number = ?", (key,)).fetchone()
        if existing:
            con.execute("update incidents set reporter_id = ? where reporter_id = ?", (existing[0], reporter_id))
            con.execute("delete from reporters where id = ?", (reporter_id,))
        else:
            con.execute("update reporters set phone_number = ? where id = ?", (key, reporter_id))
left = con.execute(
    "select count(*) from reporters where phone_number not like 'h:%' "
    "and phone_number not like 'user:%' and phone_number != 'anonymous'"
).fetchone()[0]
print(f"Done. Plaintext numbers remaining: {left}")
