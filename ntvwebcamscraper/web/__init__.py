import asyncio
import logging
from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI

from ntvwebcamscraper.config import config
from ntvwebcamscraper.database import engine, upgrade_database
from ntvwebcamscraper.web.auth import verifier
from ntvwebcamscraper.web.routers import coverage, images
from ntvwebcamscraper.webcams import save_all_camera_images


async def run_schedule(stop: asyncio.Event) -> None:
    loop = asyncio.get_running_loop()
    interval = config.interval.total_seconds()
    next_run = loop.time() + interval
    while not stop.is_set():
        try:
            async with asyncio.timeout_at(next_run):
                await stop.wait()
        except TimeoutError:
            pass
        if stop.is_set():
            return
        try:
            await save_all_camera_images()
        except Exception:
            logging.getLogger(__name__).exception("Camera capture batch failed")

        # Skip missed slots without shifting the schedule by the batch duration.
        missed = max(0, (loop.time() - next_run) // interval)
        next_run += (1 + missed) * interval


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncGenerator[None]:
    try:
        if config.init_on_startup:
            await upgrade_database()

        stop = asyncio.Event()
        scraper = asyncio.create_task(run_schedule(stop))

        try:
            yield
        finally:
            stop.set()
            await scraper
    finally:
        coverage.overview_entry.cache_clear()
        await verifier.aclose()
        await engine.dispose()


app = FastAPI(title="NTV Webcam Archive API", lifespan=lifespan)
app.include_router(images.router)
app.include_router(coverage.router)

frontend_dist = Path(__file__).resolve().parents[2] / "frontend" / "dist"
if (frontend_dist / "index.html").is_file():
    app.frontend("/", directory=frontend_dist, fallback="index.html")
