"""Conversions between API datetimes and stored capture timestamps.

SQLite drops the UTC offset, so stored ``captured_at`` values are naive
wall-clock times in the timezone the scraper captured them in, stored as
``YYYY-MM-DD HH:MM:SS.ffffff`` strings.
"""

from datetime import UTC, datetime
from zoneinfo import ZoneInfo

CAPTURE_TIMEZONE = ZoneInfo("America/St_Johns")


def now() -> datetime:
    return datetime.now(CAPTURE_TIMEZONE)


def from_storage(timestamp: datetime) -> datetime:
    """Attach the capture timezone to a naive stored timestamp."""
    if timestamp.tzinfo is None:
        return timestamp.replace(tzinfo=CAPTURE_TIMEZONE)
    return timestamp


def to_storage(timestamp: datetime) -> datetime:
    """Convert to naive capture-local wall time, for comparing with stored values.

    Naive input is assumed to already be in the capture timezone.
    """
    if timestamp.tzinfo is None:
        return timestamp
    return timestamp.astimezone(CAPTURE_TIMEZONE).replace(tzinfo=None)


def to_utc(timestamp: datetime) -> datetime:
    """Convert to an aware UTC datetime; naive input is capture-local."""
    return from_storage(timestamp).astimezone(UTC)
