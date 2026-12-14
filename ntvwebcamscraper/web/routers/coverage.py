"""Public, aggregate-only capture coverage.

Coverage is a tree you narrow down one level at a time:

    /api/coverage                       per-camera totals, and counts per year
    /api/coverage/{year}                per month (or ?resolution=day)
    /api/coverage/{year}/{month}        per day (or ?resolution=hour)
    /api/coverage/{year}/{month}/{day}  per hour (or ?resolution=minute)
    /api/coverage/{year}/{month}/{day}/{hour}   per minute

Every bucket has a `href` to the next level down. These endpoints only expose
counts; listing the images in a bucket's [start, end) range is the
authenticated ``GET /api/images``.

Periods are calendar periods in the capture timezone. Buckets are grouped on
prefixes of the stored local wall-clock timestamp, so a bucket always matches
what its label says, even across DST changes.
"""

import asyncio
import time
from dataclasses import dataclass, field
from datetime import UTC, date, datetime, timedelta
from enum import StrEnum
from functools import lru_cache
from math import ceil
from typing import Annotated, Literal, NamedTuple
from urllib.parse import urlencode

from fastapi import APIRouter, HTTPException, Path, Request, Response, status
from pydantic import BaseModel
from sqlalchemy import String, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from ntvwebcamscraper.config import config
from ntvwebcamscraper.models import Image
from ntvwebcamscraper.web.dependencies import DatabaseSession
from ntvwebcamscraper.web.schemas import CameraFilter, ErrorResponse
from ntvwebcamscraper.web.timestamps import from_storage, now, to_utc

router = APIRouter(prefix="/api/coverage", tags=["coverage"])

# Cache periods that are entirely in the past for longer than ones still filling.
PAST_MAX_AGE = 3600
CURRENT_MAX_AGE = 60


class Resolution(StrEnum):
    YEAR = "year"
    MONTH = "month"
    DAY = "day"
    HOUR = "hour"
    MINUTE = "minute"


class _BucketSpec(NamedTuple):
    key_format: str
    prefix_length: int
    route: str | None
    params: tuple[str, ...] = ()


# Each grouping key is a prefix of a stored timestamp such as "2026-11-28 14:26:25.490677".
_SPECS = {
    Resolution.YEAR: _BucketSpec("%Y", 4, "get_year_coverage", ("year",)),
    Resolution.MONTH: _BucketSpec("%Y-%m", 7, "get_month_coverage", ("year", "month")),
    Resolution.DAY: _BucketSpec(
        "%Y-%m-%d", 10, "get_day_coverage", ("year", "month", "day")
    ),
    Resolution.HOUR: _BucketSpec(
        "%Y-%m-%d %H", 13, "get_hour_coverage", ("year", "month", "day", "hour")
    ),
    Resolution.MINUTE: _BucketSpec("%Y-%m-%d %H:%M", 16, None),
}


class Bucket(BaseModel):
    start: datetime
    end: datetime
    # How many images one camera would have if it never missed a capture.
    # Excludes time after now.
    expected_count: float
    # Images per camera; cameras with no images in the bucket are omitted.
    counts: dict[str, int]
    # Coverage for this bucket at the next level down, if there is one.
    href: str | None


class CoverageResponse(BaseModel):
    start: datetime
    end: datetime
    resolution: Resolution
    interval_seconds: float
    expected_count: float
    counts: dict[str, int]
    buckets: list[Bucket]


class CameraSummary(BaseModel):
    camera: str
    image_count: int
    first_captured_at: datetime
    last_captured_at: datetime


class OverviewResponse(BaseModel):
    interval_seconds: float
    cameras: list[CameraSummary]
    years: list[Bucket]


@dataclass
class _OverviewEntry:
    lock: asyncio.Lock = field(default_factory=asyncio.Lock)
    value: OverviewResponse | None = None
    expires_at: float = 0


@lru_cache(maxsize=64)
def overview_entry(camera: tuple[str, ...]) -> _OverviewEntry:
    """Share one refresh lock and cached overview per camera filter."""
    return _OverviewEntry()


type Year = Annotated[int, Path(ge=1, le=9998)]
type Month = Annotated[int, Path(ge=1, le=12)]
type Day = Annotated[int, Path(ge=1, le=31)]
type Hour = Annotated[int, Path(ge=0, le=23)]


def _advance(timestamp: datetime, resolution: Resolution) -> datetime:
    """Step a naive local bucket start forward by one bucket."""
    match resolution:
        case Resolution.YEAR:
            return timestamp.replace(year=timestamp.year + 1)
        case Resolution.MONTH if timestamp.month == 12:
            return timestamp.replace(year=timestamp.year + 1, month=1)
        case Resolution.MONTH:
            return timestamp.replace(month=timestamp.month + 1)
        case Resolution.DAY:
            return timestamp + timedelta(days=1)
        case Resolution.HOUR:
            return timestamp + timedelta(hours=1)
        case Resolution.MINUTE:
            return timestamp + timedelta(minutes=1)


def _href(
    request: Request,
    spec: _BucketSpec,
    start: datetime,
    camera: list[str] | None,
) -> str | None:
    if spec.route is None:
        return None
    params = {name: getattr(start, name) for name in spec.params}
    path = request.app.url_path_for(spec.route, **params)
    if camera:
        path += "?" + urlencode({"camera": camera}, doseq=True)
    return path


async def _buckets(
    db: AsyncSession,
    request: Request,
    start: datetime,
    end: datetime,
    resolution: Resolution,
    camera: list[str] | None,
) -> list[Bucket]:
    """Count images per camera in every bucket of [start, end).

    `start` and `end` are naive local times aligned to `resolution`.
    """
    spec = _SPECS[resolution]
    key = func.substr(Image.captured_at, 1, spec.prefix_length, type_=String)
    q = (
        select(key.label("key"), Image.camera, func.count())
        .where(Image.captured_at >= start, Image.captured_at < end)
        .group_by(key, Image.camera)
    )
    if camera:
        q = q.where(Image.camera.in_(camera))
    counts: dict[str, dict[str, int]] = {}
    for bucket_key, camera_name, count in await db.execute(q):
        counts.setdefault(bucket_key, {})[camera_name] = count

    interval = config.interval.total_seconds()
    current = now().astimezone(UTC)
    buckets = []
    bucket_start = start
    while bucket_start < end:
        bucket_end = _advance(bucket_start, resolution)
        # Measured in real (UTC) time, so DST days are 23 or 25 hours long. The
        # one inaccuracy is minute buckets in the repeated fall-back hour, which
        # hold two minutes of captures but expect one.
        elapsed = min(to_utc(bucket_end), current) - to_utc(bucket_start)
        buckets.append(
            Bucket(
                start=from_storage(bucket_start),
                end=from_storage(bucket_end),
                expected_count=round(max(elapsed.total_seconds(), 0) / interval, 2),
                counts=counts.get(bucket_start.strftime(spec.key_format), {}),
                href=_href(request, spec, bucket_start, camera),
            )
        )
        bucket_start = bucket_end
    return buckets


def _set_cache_headers(response: Response, end: datetime) -> None:
    max_age = PAST_MAX_AGE if to_utc(end) <= now() else CURRENT_MAX_AGE
    response.headers["cache-control"] = f"public, max-age={max_age}"


async def _period(
    db: AsyncSession,
    request: Request,
    response: Response,
    start: datetime,
    period: Resolution,
    resolution: Resolution,
    camera: list[str] | None,
) -> CoverageResponse:
    end = _advance(start, period)
    buckets = await _buckets(db, request, start, end, resolution, camera)
    totals: dict[str, int] = {}
    for bucket in buckets:
        for camera_name, count in bucket.counts.items():
            totals[camera_name] = totals.get(camera_name, 0) + count
    _set_cache_headers(response, end)
    return CoverageResponse(
        start=from_storage(start),
        end=from_storage(end),
        resolution=resolution,
        interval_seconds=config.interval.total_seconds(),
        expected_count=round(sum(b.expected_count for b in buckets), 2),
        counts=dict(sorted(totals.items())),
        buckets=buckets,
    )


@router.get("")
async def get_coverage_overview(
    db: DatabaseSession,
    request: Request,
    response: Response,
    camera: CameraFilter = None,
) -> OverviewResponse:
    """Per-camera totals and capture range, plus image counts per year."""
    entry = overview_entry(tuple(camera or ()))
    async with entry.lock:
        if entry.value is None or time.monotonic() >= entry.expires_at:
            entry.value = await _load_overview(db, request, camera)
            entry.expires_at = time.monotonic() + CURRENT_MAX_AGE
        max_age = max(0, ceil(entry.expires_at - time.monotonic()))
        response.headers["cache-control"] = f"public, max-age={max_age}"
        return entry.value


async def _load_overview(
    db: AsyncSession, request: Request, camera: list[str] | None
) -> OverviewResponse:
    q = (
        select(
            Image.camera,
            func.count(),
            func.min(Image.captured_at),
            func.max(Image.captured_at),
        )
        .group_by(Image.camera)
        .order_by(Image.camera)
    )
    if camera:
        q = q.where(Image.camera.in_(camera))
    cameras = [
        CameraSummary(
            camera=camera_name,
            image_count=count,
            first_captured_at=from_storage(first),
            last_captured_at=from_storage(last),
        )
        for camera_name, count, first, last in await db.execute(q)
    ]

    years: list[Bucket] = []
    if cameras:
        first_year = min(c.first_captured_at.year for c in cameras)
        last_year = max(c.last_captured_at.year for c in cameras)
        years = await _buckets(
            db,
            request,
            datetime(first_year, 1, 1),
            datetime(last_year + 1, 1, 1),
            Resolution.YEAR,
            camera,
        )

    return OverviewResponse(
        interval_seconds=config.interval.total_seconds(),
        cameras=cameras,
        years=years,
    )


@router.get("/{year}")
async def get_year_coverage(
    db: DatabaseSession,
    request: Request,
    response: Response,
    year: Year,
    resolution: Literal["month", "day"] = "month",
    camera: CameraFilter = None,
) -> CoverageResponse:
    """Image counts for a year, per month or per day (calendar view)."""
    return await _period(
        db,
        request,
        response,
        datetime(year, 1, 1),
        Resolution.YEAR,
        Resolution(resolution),
        camera,
    )


@router.get("/{year}/{month}")
async def get_month_coverage(
    db: DatabaseSession,
    request: Request,
    response: Response,
    year: Year,
    month: Month,
    resolution: Literal["day", "hour"] = "day",
    camera: CameraFilter = None,
) -> CoverageResponse:
    """Image counts for a month, per day or per hour (day x hour heatmap)."""
    return await _period(
        db,
        request,
        response,
        datetime(year, month, 1),
        Resolution.MONTH,
        Resolution(resolution),
        camera,
    )


def _date(year: int, month: int, day: int) -> datetime:
    try:
        return datetime.combine(date(year, month, day), datetime.min.time())
    except ValueError as e:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No such date") from e


_NO_SUCH_DATE = {404: {"model": ErrorResponse, "description": "No such date"}}


@router.get("/{year}/{month}/{day}", responses=_NO_SUCH_DATE)
async def get_day_coverage(
    db: DatabaseSession,
    request: Request,
    response: Response,
    year: Year,
    month: Month,
    day: Day,
    resolution: Literal["hour", "minute"] = "hour",
    camera: CameraFilter = None,
) -> CoverageResponse:
    """Image counts for a day, per hour or per minute (timeline view)."""
    return await _period(
        db,
        request,
        response,
        _date(year, month, day),
        Resolution.DAY,
        Resolution(resolution),
        camera,
    )


@router.get("/{year}/{month}/{day}/{hour}", responses=_NO_SUCH_DATE)
async def get_hour_coverage(
    db: DatabaseSession,
    request: Request,
    response: Response,
    year: Year,
    month: Month,
    day: Day,
    hour: Hour,
    camera: CameraFilter = None,
) -> CoverageResponse:
    """Image counts for an hour, per minute."""
    return await _period(
        db,
        request,
        response,
        _date(year, month, day).replace(hour=hour),
        Resolution.HOUR,
        Resolution.MINUTE,
        camera,
    )
