from typing import Annotated

from fastapi import Query
from pydantic import BaseModel

type CameraFilter = Annotated[
    list[str] | None,
    Query(description="Only include these cameras. Repeat to pass several."),
]


class ErrorResponse(BaseModel):
    detail: str
