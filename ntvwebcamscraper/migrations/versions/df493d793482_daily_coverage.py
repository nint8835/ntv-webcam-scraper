"""Maintain daily coverage in the same transaction as each image change."""

from alembic import op

revision = "df493d793482"
down_revision = "261407fc5a0b"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Start a SQLite write transaction before DDL, even in legacy transaction
    # mode, so an interrupted backfill can be retried safely.
    op.execute("UPDATE images SET id = id WHERE 0")
    op.execute("""
        CREATE TABLE daily_coverage (
            day DATE NOT NULL,
            camera VARCHAR NOT NULL,
            image_count INTEGER NOT NULL,
            first_captured_at DATETIME NOT NULL,
            last_captured_at DATETIME NOT NULL,
            PRIMARY KEY (day, camera)
        ) WITHOUT ROWID
    """)
    op.execute("""
        INSERT INTO daily_coverage
        SELECT substr(captured_at, 1, 10), camera, count(*),
               min(captured_at), max(captured_at)
        FROM images GROUP BY 1, 2
    """)

    # AFTER INSERT also covers bulk imports and skips ignored duplicates.
    op.execute("""
        CREATE TRIGGER coverage_after_insert AFTER INSERT ON images
        BEGIN
            INSERT INTO daily_coverage
            VALUES (substr(NEW.captured_at, 1, 10), NEW.camera, 1,
                    NEW.captured_at, NEW.captured_at)
            ON CONFLICT(day, camera) DO UPDATE SET
                image_count = image_count + 1,
                first_captured_at = min(first_captured_at, NEW.captured_at),
                last_captured_at = max(last_captured_at, NEW.captured_at);
        END
    """)
    op.execute(f"""
        CREATE TRIGGER coverage_after_delete AFTER DELETE ON images
        BEGIN
            {_rebuild("OLD")}
        END
    """)
    op.execute(f"""
        CREATE TRIGGER coverage_after_update AFTER UPDATE OF camera, captured_at ON images
        BEGIN
            {_rebuild("OLD")}
            {_rebuild("NEW")}
        END
    """)


def _rebuild(row: str) -> str:
    # A correction can change either bound. Recount only the affected
    # camera-day using the (camera, captured_at) index.
    day = f"substr({row}.captured_at, 1, 10)"
    return f"""
        DELETE FROM daily_coverage WHERE day = {day} AND camera = {row}.camera;
        INSERT INTO daily_coverage
        SELECT {day}, camera, count(*), min(captured_at), max(captured_at)
        FROM images
        WHERE camera = {row}.camera
          AND captured_at >= {day} AND captured_at < date({day}, '+1 day')
        GROUP BY camera;
    """


def downgrade() -> None:
    for event in ("insert", "update", "delete"):
        op.execute(f"DROP TRIGGER coverage_after_{event}")
    op.drop_table("daily_coverage")
