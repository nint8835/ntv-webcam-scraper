from datetime import timedelta
from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Config(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="ntvwebcamscraper_", env_file=".env")

    output_path: Path = Path("images")
    output_file_name_format: str = "%Y-%m-%d %H-%M-%S"
    output_file_format: str = "jpg"
    interval: timedelta = Field(default=timedelta(minutes=5), gt=timedelta(0))
    db_filename: str = "images.db"
    init_on_startup: bool = True
    host: str = "127.0.0.1"
    port: int = Field(default=8000, ge=1, le=65535)

    target_cameras: list[str] | None = None
    excluded_cameras: list[str] = []

    oidc_subjects: dict[str, list[str]] = {}
    oidc_audience: str = "ntv-webcam-scraper"
    oidc_jwks_cache_ttl: timedelta = Field(default=timedelta(hours=1), gt=timedelta(0))

    @property
    def db_path(self) -> Path:
        return self.output_path / self.db_filename

    @property
    def async_db_uri(self) -> str:
        return f"sqlite+aiosqlite:///{self.db_path}"

    @property
    def sync_db_uri(self) -> str:
        return f"sqlite:///{self.db_path}"


config = Config()

__all__ = ["config"]
