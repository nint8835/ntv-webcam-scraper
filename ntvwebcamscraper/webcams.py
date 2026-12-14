import asyncio
from datetime import datetime
from functools import lru_cache
from pathlib import Path
from warnings import warn
from zoneinfo import ZoneInfo

import ffmpeg
import httpx
from asyncstdlib.functools import cache as async_cache
from pydantic import BaseModel

from .config import config
from .models import Image

WEBCAMS_URL = "https://ntvplus.ca/webcams?_data=routes%2F%24"
FRAME_TIMEOUT_SECONDS = 30
IMAGE_CODECS = {"jpg": "mjpeg", "jpeg": "mjpeg", "tif": "tiff", "webp": "libwebp"}

# The site no longer exposes the slugs used by existing archives and config. Keep
# mapping its feed titles back to those stable identifiers.
CAMERA_SLUGS = {
    "St. John's - Harbour": "stjohns-sky",
    "St. John's - Admiral's Green": "admiralsgreen",
    "St. John's - Downtown": "downtown",
    "St. John's - George Street": "georgestreet",
    "St. John's - Quidi Vidi Lake": "quidividilake",
    "Corner Brook": "cornerbrook",
    "Grand Falls-Windsor": "gfw-highstreet",
    "Port de Grave": "portdegrave",
    "Portugal Cove-St. Philips": "stphilips-bellisland",
    "St. John's - Logy Bay Road": "logybayroad",
}

HTTP_HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36"
}
session = httpx.Client(headers=HTTP_HEADERS)


class Camera(BaseModel):
    name: str
    slug: str
    feed_url: str

    def __hash__(self) -> int:
        return hash(self.slug)


@async_cache
async def list_cameras() -> list[Camera]:
    """Fetch the camera list and cache successful results for the process."""
    async with httpx.AsyncClient(headers=HTTP_HEADERS) as client:
        response = await client.get(WEBCAMS_URL)
    response.raise_for_status()

    entries = response.json()["serverLoadedFeeds"][0]["feed"]["entry"]
    cameras: list[Camera] = []

    for entry in entries:
        title = entry["title"]
        slug = CAMERA_SLUGS.get(title)
        if slug is None:
            warn(
                f"Webcam feed {title!r} has no legacy slug and will be skipped",
                stacklevel=2,
            )
            continue

        cameras.append(
            Camera(
                name=title,
                slug=slug,
                feed_url=entry["link"]["href"],
            )
        )

    return cameras


@lru_cache
def get_stream_hls_url(feed_url: str) -> str:
    response = session.get(feed_url)
    response.raise_for_status()
    return response.json()["entry"][0]["content"]["src"]


def _write_frame(output_path: Path, frame: bytes) -> None:
    try:
        file = output_path.open("xb")
    except FileNotFoundError:
        output_path.parent.mkdir(parents=True, exist_ok=True)
        file = output_path.open("xb")

    try:
        with file:
            file.write(frame)
    except OSError:
        output_path.unlink(missing_ok=True)
        raise


async def save_stream_frame(hls_url: str, output_path: Path) -> None:
    extension = output_path.suffix[1:].lower()
    codec = IMAGE_CODECS.get(extension, extension)
    command = (
        ffmpeg.input(hls_url)
        .output("pipe:1", format="image2pipe", vcodec=codec, vframes=1)
        .global_args("-abort_on", "empty_output")
        .compile()
    )
    process = await asyncio.create_subprocess_exec(
        *command,
        stdin=asyncio.subprocess.DEVNULL,
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.PIPE,
    )
    try:
        async with asyncio.timeout(FRAME_TIMEOUT_SECONDS):
            frame, stderr = await process.communicate()
    except TimeoutError as e:
        raise TimeoutError(f"ffmpeg timed out after {FRAME_TIMEOUT_SECONDS}s") from e
    finally:
        if process.returncode is None:
            process.kill()
            await process.communicate()
    if process.returncode:
        raise RuntimeError(f"ffmpeg error: {stderr.decode(errors='replace')}")
    if not frame:
        raise RuntimeError("ffmpeg produced no image")
    await asyncio.to_thread(_write_frame, output_path, frame)


def _prepare_capture(camera: Camera) -> tuple[str, datetime, Path]:
    stream_hls_url = get_stream_hls_url(camera.feed_url)
    timestamp = datetime.now(tz=ZoneInfo("America/St_Johns"))
    filename = timestamp.strftime(
        config.output_file_name_format + "." + config.output_file_format
    )
    relative_path = (
        Path(camera.slug)
        / str(timestamp.year)
        / f"{timestamp.month:02d}"
        / f"{timestamp.day:02d}"
        / filename
    )
    return stream_hls_url, timestamp, relative_path


async def save_camera_image(camera: Camera) -> None:
    print("Saving image for", camera.name)
    stream_hls_url, timestamp, relative_path = await asyncio.to_thread(
        _prepare_capture, camera
    )
    await save_stream_frame(stream_hls_url, config.output_path / relative_path)
    await Image.add(camera.slug, timestamp, relative_path)

    print("Saved image for", camera.name)


async def save_all_camera_images() -> None:
    for camera in await list_cameras():
        if (
            config.target_cameras is not None
            and camera.slug not in config.target_cameras
        ) or camera.slug in config.excluded_cameras:
            continue

        try:
            await save_camera_image(camera)
        # Keep processing the remaining cameras if one feed, filesystem write,
        # or database operation fails unexpectedly.
        except Exception as e:  # noqa: BLE001
            print(f"Error saving image for {camera.name}: {e}")
