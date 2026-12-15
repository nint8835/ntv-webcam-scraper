from collections.abc import Callable
from datetime import date, datetime
from pathlib import Path
from typing import ClassVar

from sqlalchemy import DateTime, Index, Integer, Select, UniqueConstraint, select
from sqlalchemy.dialects.sqlite import insert
from sqlalchemy.orm import Mapped, mapped_column

from .config import config
from .database import Base, async_session


class Image(Base):
    __tablename__ = "images"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    camera: Mapped[str]
    captured_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    year: Mapped[int]
    month: Mapped[int]
    day: Mapped[int]
    hour: Mapped[int]
    minute: Mapped[int]
    second: Mapped[int]
    weekday: Mapped[int]
    path: Mapped[str]

    __table_args__ = (
        UniqueConstraint("camera", "captured_at"),
        Index("ix_images_captured_at_camera", "captured_at", "camera"),
    )

    @classmethod
    async def add(cls, camera: str, timestamp: datetime, path: Path) -> None:
        stmt = (
            insert(cls)
            .values(
                camera=camera,
                captured_at=timestamp,
                year=timestamp.year,
                month=timestamp.month,
                day=timestamp.day,
                hour=timestamp.hour,
                minute=timestamp.minute,
                second=timestamp.second,
                weekday=timestamp.weekday(),
                path=path.as_posix(),
            )
            .on_conflict_do_nothing()
        )
        async with async_session.begin() as db:
            await db.execute(stmt)

    @classmethod
    async def list_frames(
        cls,
        camera: str,
        earliest_ts: datetime | None = None,
        latest_ts: datetime | None = None,
        *,
        frame_selector: Callable[[Select], Select] | None = None,
    ) -> list[tuple[datetime, Path]]:
        q = (
            select(cls.captured_at, cls.path)
            .where(cls.camera == camera)
            .order_by(cls.captured_at)
        )
        if earliest_ts is not None:
            q = q.where(cls.captured_at >= earliest_ts)
        if latest_ts is not None:
            q = q.where(cls.captured_at <= latest_ts)
        if frame_selector is not None:
            q = frame_selector(q)
        async with async_session() as db:
            rows = (await db.execute(q)).all()
        return [(ts, (config.output_path / path).absolute()) for ts, path in rows]


class DailyCoverage(Base):
    """Local calendar days maintained by SQLite triggers on images."""

    __tablename__ = "daily_coverage"
    __table_args__: ClassVar = {"sqlite_with_rowid": False}

    day: Mapped[date] = mapped_column(primary_key=True)
    camera: Mapped[str] = mapped_column(primary_key=True)
    image_count: Mapped[int]
    first_captured_at: Mapped[datetime]
    last_captured_at: Mapped[datetime]
