import base64
import binascii
import hashlib
from datetime import UTC, datetime
from email.utils import format_datetime, parsedate_to_datetime
from typing import Annotated

from fastapi import (
    APIRouter,
    Depends,
    Header,
    HTTPException,
    Path,
    Query,
    Request,
    Response,
    status,
)
from fastapi.responses import FileResponse
from pydantic import BaseModel
from sqlalchemy import and_, func, or_, select
from sqlalchemy.orm import aliased

from ntvwebcamscraper.config import config
from ntvwebcamscraper.models import Image
from ntvwebcamscraper.web.auth import AUTH_RESPONSES, ErrorResponse, require_auth
from ntvwebcamscraper.web.dependencies import DatabaseSession
from ntvwebcamscraper.web.timestamps import from_storage, to_storage

SQLITE_INT_MAX = (1 << 63) - 1

router = APIRouter(
    prefix="/api/images",
    tags=["images"],
    dependencies=[Depends(require_auth)],
    responses=AUTH_RESPONSES,
)


class ImageSummary(BaseModel):
    id: int
    camera: str
    captured_at: datetime
    url: str


class ImageList(BaseModel):
    images: list[ImageSummary]
    # Pass back as `cursor` to fetch the next page; null on the last page.
    next_cursor: str | None


class LatestImages(BaseModel):
    images: list[ImageSummary]


type CameraFilter = Annotated[
    list[str] | None,
    Query(description="Only include these cameras. Repeat to pass several."),
]


def _summary(request: Request, image: Image) -> ImageSummary:
    return ImageSummary(
        id=image.id,
        camera=image.camera,
        captured_at=from_storage(image.captured_at),
        url=request.app.url_path_for("get_image", image_id=image.id),
    )


def _encode_cursor(image: Image) -> str:
    raw = f"{image.captured_at.isoformat()}|{image.id}"
    return base64.urlsafe_b64encode(raw.encode()).decode()


def _decode_cursor(cursor: str) -> tuple[datetime, int]:
    try:
        timestamp, raw_id = (
            base64.urlsafe_b64decode(cursor.encode()).decode().split("|")
        )
        image_id = int(raw_id)
        if not 0 <= image_id <= SQLITE_INT_MAX:
            raise ValueError("Image ID out of range")
        return datetime.fromisoformat(timestamp), image_id
    except (binascii.Error, UnicodeDecodeError, ValueError) as e:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT, "Invalid cursor"
        ) from e


@router.get(
    "",
    responses={422: {"model": ErrorResponse, "description": "Invalid cursor"}},
)
async def list_images(
    request: Request,
    db: DatabaseSession,
    start: datetime,
    end: datetime,
    camera: CameraFilter = None,
    limit: Annotated[int, Query(ge=1, le=1000)] = 100,
    cursor: str | None = None,
) -> ImageList:
    """List images captured in [start, end), oldest first.

    Pass a coverage bucket's `start` and `end` to list the images it counted.
    Naive datetimes are interpreted in the capture timezone.
    """
    q = select(Image).where(
        Image.captured_at >= to_storage(start),
        Image.captured_at < to_storage(end),
    )
    if camera:
        q = q.where(Image.camera.in_(camera))
    if cursor is not None:
        after_ts, after_id = _decode_cursor(cursor)
        q = q.where(
            or_(
                Image.captured_at > after_ts,
                and_(Image.captured_at == after_ts, Image.id > after_id),
            )
        )

    rows = list(
        (
            await db.scalars(q.order_by(Image.captured_at, Image.id).limit(limit + 1))
        ).all()
    )
    page = rows[:limit]
    return ImageList(
        images=[_summary(request, image) for image in page],
        next_cursor=_encode_cursor(page[-1]) if len(rows) > limit else None,
    )


# Registered before /{image_id}, which would otherwise match "latest".
@router.get("/latest")
async def get_latest_images(
    request: Request,
    db: DatabaseSession,
    camera: CameraFilter = None,
) -> LatestImages:
    """Return the most recent image from each camera, ordered by camera.

    Cameras that have stopped capturing still appear with their last image;
    check `captured_at` if freshness matters.
    """
    # Walk the distinct cameras with one index seek each (a loose index scan;
    # SQLite won't do this itself), then seek each camera's newest image. A
    # GROUP BY / max() would scan every row on each call.
    walk = aliased(Image)
    cameras = select(func.min(walk.camera).label("camera")).cte(
        "cameras", recursive=True
    )
    following = aliased(Image)
    cameras = cameras.union_all(
        select(
            select(func.min(following.camera))
            .where(following.camera > cameras.c.camera)
            .scalar_subquery()
        ).where(cameras.c.camera.is_not(None))
    )
    newest = aliased(Image)
    newest_id = (
        select(newest.id)
        .where(newest.camera == cameras.c.camera)
        .order_by(newest.captured_at.desc())
        .limit(1)
        .scalar_subquery()
    )
    ids = select(newest_id).where(cameras.c.camera.is_not(None))
    if camera:
        ids = ids.where(cameras.c.camera.in_(camera))

    images = await db.scalars(
        select(Image).where(Image.id.in_(ids)).order_by(Image.camera)
    )
    return LatestImages(images=[_summary(request, image) for image in images])


def _strip_weak(tag: str) -> str:
    return tag.removeprefix("W/")


def _is_not_modified(
    etag: str,
    last_modified: datetime,
    if_none_match: str | None,
    if_modified_since: str | None,
) -> bool:
    """Evaluate GET preconditions per RFC 9110 section 13.2.2."""
    # If-None-Match takes precedence; If-Modified-Since is ignored when present.
    if if_none_match is not None:
        tags = [tag.strip() for tag in if_none_match.split(",")]
        return "*" in tags or _strip_weak(etag) in {_strip_weak(t) for t in tags}

    if if_modified_since is not None:
        try:
            since = parsedate_to_datetime(if_modified_since)
        except TypeError, ValueError:
            # An invalid date means the header must be ignored.
            return False
        if since.tzinfo is None:
            since = since.replace(tzinfo=UTC)
        # Last-Modified only has whole-second precision.
        return last_modified.replace(microsecond=0) <= since

    return False


@router.get(
    "/{image_id}",
    response_class=FileResponse,
    responses={
        200: {
            "description": "The image file",
            "content": {"image/*": {"schema": {"type": "string", "format": "binary"}}},
        },
        304: {"description": "The image has not changed since the cached copy"},
        404: {"model": ErrorResponse, "description": "Image not found"},
    },
)
async def get_image(
    image_id: Annotated[int, Path(ge=0, le=SQLITE_INT_MAX)],
    db: DatabaseSession,
    if_none_match: Annotated[str | None, Header()] = None,
    if_modified_since: Annotated[str | None, Header()] = None,
) -> Response:
    """Return the file for a captured image."""
    image = await db.get(Image, image_id)
    if image is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Image not found")

    root = config.output_path.resolve()
    path = (root / image.path).resolve()
    # Never serve anything outside the output directory, whatever the DB says.
    if not path.is_relative_to(root) or not path.is_file():
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Image not found")

    captured_at = from_storage(image.captured_at)
    # Derive caching headers from the DB record rather than the file's mtime,
    # which may not reflect when the image was captured.
    etag_base = f"{image.id}-{captured_at.isoformat()}"
    etag_hash = hashlib.md5(etag_base.encode(), usedforsecurity=False).hexdigest()
    etag = f'"{etag_hash}"'
    headers = {
        "last-modified": format_datetime(captured_at.astimezone(UTC), usegmt=True),
        "etag": etag,
    }

    if _is_not_modified(etag, captured_at, if_none_match, if_modified_since):
        return Response(status_code=status.HTTP_304_NOT_MODIFIED, headers=headers)

    return FileResponse(path, headers=headers)
