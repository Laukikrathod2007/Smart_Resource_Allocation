"""Additive schema upgrade for databases created by older versions.

The project has no Alembic yet (see DECISIONS.md). This only ADDS missing columns
and indexes; it never drops or rewrites data. Safe to run on every start.
"""
import logging

from sqlalchemy import inspect, text
from sqlalchemy.engine import Engine

log = logging.getLogger("smartresource.schema")

# TRUE/FALSE literals work on both SQLite (3.23+) and PostgreSQL; 0/1 fail on PostgreSQL.
NEW_COLUMNS = {
    "incidents": {
        "location_approx": "BOOLEAN DEFAULT FALSE",
        "people_known": "BOOLEAN DEFAULT TRUE",
        "channel": "VARCHAR DEFAULT 'web'",
        "ai_source": "VARCHAR",
    },
    # Tasks created before the WhatsApp loop were coordinator-managed, so they count as accepted.
    "tasks": {
        "state": "VARCHAR DEFAULT 'accepted'",
        "accepted_at": "TIMESTAMP",
    },
    "volunteers": {
        "whatsapp": "VARCHAR",
        "phone_hash": "VARCHAR",
    },
}

# (index name, table, column, partial WHERE clause or None)
UNIQUE_INDEXES = [
    ("uq_task_open_volunteer", "tasks", "volunteer_id", "completed_at IS NULL"),
    ("uq_task_open_incident", "tasks", "incident_id", "completed_at IS NULL"),
    ("ix_volunteers_phone_hash", "volunteers", "phone_hash", None),
]


def upgrade(engine: Engine) -> list[str]:
    applied = []
    inspector = inspect(engine)
    tables = set(inspector.get_table_names())
    with engine.begin() as conn:
        for table, columns in NEW_COLUMNS.items():
            if table not in tables:
                continue
            existing = {c["name"] for c in inspector.get_columns(table)}
            for name, ddl in columns.items():
                if name not in existing:
                    conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {name} {ddl}"))
                    applied.append(f"{table}.{name}")
        for name, table, column, where in UNIQUE_INDEXES:
            if table not in tables:
                continue
            if name in {i["name"] for i in inspect(conn).get_indexes(table)}:
                continue
            clause = f" WHERE {where}" if where else ""
            conn.execute(text(f"CREATE UNIQUE INDEX IF NOT EXISTS {name} ON {table} ({column}){clause}"))
            applied.append(f"index {name}")
    if applied:
        log.info("schema upgrade applied: %s", ", ".join(applied))
    return applied
