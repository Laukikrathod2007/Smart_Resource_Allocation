"""Additive schema upgrade for databases created by older versions.

The project has no Alembic yet (see DECISIONS.md). This only ADDS missing columns
and indexes; it never drops or rewrites data. Safe to run on every start.
"""
import logging

from sqlalchemy import inspect, text
from sqlalchemy.engine import Engine

log = logging.getLogger("smartresource.schema")

# TRUE/FALSE literals work on both SQLite (3.23+) and PostgreSQL; 0/1 fail on PostgreSQL.
NEW_INCIDENT_COLUMNS = {
    "location_approx": "BOOLEAN DEFAULT FALSE",
    "people_known": "BOOLEAN DEFAULT TRUE",
    "channel": "VARCHAR DEFAULT 'web'",
    "ai_source": "VARCHAR",
}

OPEN_TASK_INDEXES = {
    "uq_task_open_volunteer": "volunteer_id",
    "uq_task_open_incident": "incident_id",
}


def upgrade(engine: Engine) -> list[str]:
    applied = []
    inspector = inspect(engine)
    if "incidents" not in inspector.get_table_names():
        return applied
    existing_cols = {c["name"] for c in inspector.get_columns("incidents")}
    existing_idx = {i["name"] for i in inspector.get_indexes("tasks")}
    with engine.begin() as conn:
        for name, ddl in NEW_INCIDENT_COLUMNS.items():
            if name not in existing_cols:
                conn.execute(text(f"ALTER TABLE incidents ADD COLUMN {name} {ddl}"))
                applied.append(f"incidents.{name}")
        for name, column in OPEN_TASK_INDEXES.items():
            if name not in existing_idx:
                conn.execute(text(
                    f"CREATE UNIQUE INDEX IF NOT EXISTS {name} ON tasks ({column}) WHERE completed_at IS NULL"
                ))
                applied.append(f"index {name}")
    if applied:
        log.info("schema upgrade applied: %s", ", ".join(applied))
    return applied
