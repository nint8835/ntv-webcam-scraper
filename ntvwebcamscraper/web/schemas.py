from typing import Annotated

from fastapi import Query
from pydantic import AfterValidator, BaseModel

type CameraFilter = Annotated[
    list[str] | None,
    Query(description="Only include these cameras. Repeat to pass several."),
    AfterValidator(lambda cameras: sorted(set(cameras)) if cameras else None),
]


class ErrorResponse(BaseModel):
    detail: str
